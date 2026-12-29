"""Write a SYNTHETIC labelled resume corpus from domains.py.

Usage:  python dataset/generator/generate_corpus.py

Produces two files whose bullet points, titles and skills do not overlap, so
evaluating on the second measures generalisation to unseen wording rather than
memorised phrases:

  dataset/train.csv                built from about 70% of each vocabulary list
  dataset/test_unseen_wording.csv  built from the remaining 30%

No real person's data is used.
"""
import csv
import random
from pathlib import Path

from domains import DOMAINS, SHARED_DUTIES, SHARED_SKILLS, SUMMARIES

DATA = Path(__file__).resolve().parent.parent  # the dataset folder
SEED = 42
NOISE = 0.12  # chance that a bullet or skill is borrowed from another field


def split(items, rng, train_share=0.7):
    """Shuffle a vocabulary list and cut it into two disjoint parts."""
    items = items[:]
    rng.shuffle(items)
    cut = round(len(items) * train_share)
    return items[:cut], items[cut:]


def pick(rng, field, vocab, kind, count):
    """Draw `count` items, sometimes from another field, as real careers overlap."""
    out = []
    for _ in range(count):
        source = rng.choice([f for f in vocab if f != field]) if rng.random() < NOISE else field
        out.append(rng.choice(vocab[source][kind]))
    return list(dict.fromkeys(out))  # drop duplicates, keep order


def write_resume(rng, field, vocab, show_degree):
    """Compose one plain-text resume for `field`.

    show_degree is False for the held-out set: degree names are too few to split,
    and repeating them in both files would leak the answer.
    """
    degree = "Degree in " + rng.choice(DOMAINS[field]["degrees"]) if show_degree else "Bachelor degree"
    title = rng.choice(vocab[field]["titles"])
    lines = [rng.choice(SUMMARIES).format(t=title.lower(), y=rng.randint(1, 15)), "Experience"]
    for _ in range(rng.randint(1, 3)):
        start = rng.randint(2008, 2022)
        # Half of the jobs omit the title, so the model cannot rely on it alone.
        heading = rng.choice(vocab[field]["titles"]) if rng.random() < 0.5 else "Company"
        lines.append(f"{heading} {start} - {start + rng.randint(1, 4)}")
        duties = pick(rng, field, vocab, "duties", rng.randint(2, 4)) + rng.sample(SHARED_DUTIES, rng.randint(0, 2))
        lines += ["- " + d for d in duties]
    lines += ["Education", degree, "Skills"]
    skills = pick(rng, field, vocab, "skills", rng.randint(3, 8)) + rng.sample(SHARED_SKILLS, rng.randint(1, 4))
    rng.shuffle(skills)
    lines.append(", ".join(skills))
    return "\n".join(lines)


def write_csv(path, rng, vocab, per_field, show_degree):
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["Category", "Resume"])
        for field in vocab:
            for _ in range(per_field):
                writer.writerow([field, write_resume(rng, field, vocab, show_degree)])
    print("wrote", path)


def split_vocabulary(rng):
    """Return (training, held-out) vocabularies with no shared titles, skills or duties."""
    train, heldout = {}, {}
    for field, lists in DOMAINS.items():
        train[field], heldout[field] = {}, {}
        for kind in ("titles", "skills", "duties"):
            train[field][kind], heldout[field][kind] = split(lists[kind], rng)
    return train, heldout


def main():
    rng = random.Random(SEED)
    train, heldout = split_vocabulary(rng)
    DATA.mkdir(exist_ok=True)
    write_csv(DATA / "train.csv", rng, train, per_field=120, show_degree=True)
    write_csv(DATA / "test_unseen_wording.csv", rng, heldout, per_field=30, show_degree=False)


if __name__ == "__main__":
    main()
