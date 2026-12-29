"""Train the job-field classifier and export it for the browser.

Usage
  python training/train_model.py                       # bundled synthetic corpus
  python training/train_model.py --csv path/Resume.csv # your own real corpus

A real corpus needs a label column (Category) and a text column (Resume_str,
Resume or Text). Duplicates are removed BEFORE splitting: public resume datasets
repeat many rows, and a copy in both train and test inflates accuracy.

Outputs
  site/data/model.json          vocabulary, IDF weights and coefficients
  training/evaluation.md        metrics to quote in the presentation
  tests/fixtures/parity.json    predictions used to verify the JavaScript port
"""
import argparse
import json
import re
import warnings
from pathlib import Path

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline
from sklearn.svm import LinearSVC

from text_features import tokenize

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "training" / "data"
SEED = 42

# scikit-learn 1.10 renames C to alpha; C still works on every version we allow.
warnings.filterwarnings("ignore", message="'C' was deprecated", category=FutureWarning)


def load(path):
    """Read a labelled CSV, normalise its column names and drop duplicate texts."""
    frame = pd.read_csv(path)
    text_column = next((c for c in ("Resume_str", "Resume", "Text") if c in frame), None)
    if text_column is None or "Category" not in frame:
        raise SystemExit(f"{path}: needs a Category column and a Resume_str, Resume or Text column")
    frame = frame[["Category", text_column]].dropna()
    frame.columns = ["label", "text"]
    # Kaggle labels look like "PUBLIC-RELATIONS"; make them readable on the page.
    frame["label"] = frame.label.map(lambda s: s.replace("-", " ").title() if s.isupper() and len(s) > 3 else s)
    key = frame.text.map(lambda t: re.sub(r"\W+", " ", t.lower()).strip())
    unique = frame[~key.duplicated()].reset_index(drop=True)
    print(f"{Path(path).name}: {len(frame)} rows, {len(unique)} after removing duplicates")
    return unique


def pipeline(classifier):
    """TF-IDF over unigrams and bigrams, followed by a linear classifier."""
    vectorizer = TfidfVectorizer(tokenizer=tokenize, token_pattern=None, lowercase=False,
                                 ngram_range=(1, 2), min_df=2, max_features=5000, sublinear_tf=True)
    return make_pipeline(vectorizer, classifier)


CANDIDATES = {
    "Multinomial Naive Bayes": lambda: MultinomialNB(alpha=0.1),
    "Linear SVM": lambda: LinearSVC(class_weight="balanced", random_state=SEED),
    "Logistic Regression (shipped)": lambda: LogisticRegression(C=10, max_iter=2000, class_weight="balanced"),
}


def export(model, corpus_name, size):
    """Save the fitted pipeline as plain JSON that JavaScript can evaluate."""
    vectorizer, classifier = model.steps[0][1], model.steps[1][1]
    if len(classifier.classes_) < 3:
        raise SystemExit("At least three categories are required")
    terms = vectorizer.get_feature_names_out().tolist()
    payload = {
        "corpus": corpus_name,
        "trainingSize": size,
        "classes": classifier.classes_.tolist(),
        "terms": terms,
        "idf": [round(v, 5) for v in vectorizer.idf_.tolist()],
        "coef": [[round(v, 5) for v in row] for row in classifier.coef_.tolist()],
        "intercept": [round(v, 6) for v in classifier.intercept_.tolist()],
    }
    path = ROOT / "site" / "data" / "model.json"
    path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {path} ({path.stat().st_size // 1024} KB, {len(terms)} terms)")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--csv", help="labelled resume CSV to use instead of the synthetic corpus")
    args = parser.parse_args()

    tests = {}
    if args.csv:
        full = load(args.csv)
        counts = full.label.value_counts()
        full = full[full.label.isin(counts[counts >= 10].index)]  # too few rows to split and evaluate
        train, test = train_test_split(full, test_size=0.2, stratify=full.label, random_state=SEED)
        tests["Held-out 20%"] = test
        corpus_name = Path(args.csv).name
    else:
        train = pd.concat([load(DATA / "synthetic_train.csv"), load(DATA / "augmented_100.csv")], ignore_index=True)
        heldout = load(DATA / "synthetic_heldout.csv")
        tests["Synthetic, unseen wording"] = heldout
        tests["Handwritten"] = load(DATA / "handwritten_test.csv")
        full = pd.concat([train, heldout])  # the handwritten set is never trained on
        corpus_name = "synthetic corpus"

    # 1. Compare algorithms, all fitted on the training split only.
    report = ["# Model evaluation", "", f"Generated by `training/train_model.py`. Corpus: {corpus_name}, "
              f"{len(train)} training resumes, {full.label.nunique()} fields.", "",
              "Each cell is accuracy / macro F1.", "",
              "| Model | 5-fold CV accuracy | " + " | ".join(f"{n} (n={len(t)})" for n, t in tests.items()) + " |",
              "|---|---|" + "---|" * len(tests)]
    for name, build in CANDIDATES.items():
        cv = cross_val_score(pipeline(build()), train.text, train.label, cv=5).mean()
        fitted = pipeline(build()).fit(train.text, train.label)
        cells = []
        for test in tests.values():
            predicted = fitted.predict(test.text)
            cells.append(f"{accuracy_score(test.label, predicted):.3f} / "
                         f"{f1_score(test.label, predicted, average='macro', zero_division=0):.3f}")
        report.append(f"| {name} | {cv:.3f} | " + " | ".join(cells) + " |")

    # 2. Per-class detail for the shipped algorithm.
    shipped = CANDIDATES["Logistic Regression (shipped)"]
    fitted = pipeline(shipped()).fit(train.text, train.label)
    for name, test in tests.items():
        report += ["", f"## Logistic Regression per field: {name}", "", "```",
                   classification_report(test.label, fitted.predict(test.text), zero_division=0).rstrip(), "```"]

    # 3. Refit on all training data and export.
    final = pipeline(shipped()).fit(full.text, full.label)
    if "Handwritten" in tests:
        hand = tests["Handwritten"]
        accuracy = accuracy_score(hand.label, final.predict(hand.text))
        report += ["", f"The exported model is refitted on all synthetic files ({len(full)} resumes); "
                   f"its handwritten accuracy is **{accuracy:.3f}**."]
    text = "\n".join(report) + "\n"
    (ROOT / "training" / "evaluation.md").write_text(text, encoding="utf-8")
    print(text)
    export(final, corpus_name, len(full))

    # 4. Fixture for the Python/JavaScript parity test (bundled texts only).
    sample = pd.read_csv(DATA / "handwritten_test.csv").Resume.tolist()
    fixture = [{"text": t, "tokens": tokenize(t), "probabilities": [round(p, 6) for p in row]}
               for t, row in zip(sample, final.predict_proba(sample).tolist())]
    (ROOT / "tests" / "fixtures" / "parity.json").write_text(json.dumps(fixture, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
