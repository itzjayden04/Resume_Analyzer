# Resume Analyzer

A university NLP project. Upload one resume and get a **rating out of 100**, a **summary** and its **skills highlighted** in the text. Paste a job description as well and it also scores how well the candidate fits the job.

Everything runs in the browser: the site has no server, needs no API key, and **the resume never leaves the user's device**.

![Report for the sample resume](docs/screenshot.png)

## Contents

1. [Run it locally](#1-run-it-locally)
2. [Deploy to Netlify](#2-deploy-to-netlify)
3. [Use it](#3-use-it)
4. [How it works](#4-how-it-works)
5. [The rating](#5-the-rating)
6. [The trained model](#6-the-trained-model)
7. [Project files](#7-project-files)
8. [Tests](#8-tests)
9. [Strengths and weaknesses](#9-strengths-and-weaknesses)
10. [Notes for the presentation](#10-notes-for-the-presentation)
11. [Troubleshooting](#11-troubleshooting)
12. [Credits](#12-credits)

## 1. Run it locally

### Quickest: double-click one file

Open **`offline/ResumeAnalyzer.html`** in Chrome, Edge, Firefox or Safari. It contains the whole website and needs no installation, server or internet.

### From the source code

**You need:** Python 3.9 or later and a current version of Chrome, Edge, Firefox or Safari. There is nothing to install.

```bash
python serve.py
```

Open <http://localhost:8000>. On macOS or Linux the command may be `python3`.

Double-clicking `site/index.html` does not work, because browsers block JavaScript modules on `file://` pages.

| Task | Also needs |
|---|---|
| Run or host the site | nothing |
| Retrain the model | Python 3.10+ and `pip install -r training/requirements.txt` |
| Run the tests | Node.js 20.16+ (no `npm install`) |
| Rebuild the offline file | Node.js and internet: `npx --yes --package=esbuild@0.28.2 -- node offline/build.mjs`. Do this after any change in `site`. |

## 2. Deploy to Netlify

**Drag and drop:** sign in, open <https://app.netlify.com/drop>, and drop the **`site`** folder on the page. Drop only `site`, not the whole project.

**From GitHub:** choose *Add new site > Import an existing project* and pick this repository. `netlify.toml` already tells Netlify to publish `site`; leave the build command empty.

Netlify hosts static files and does not run Python servers such as Flask. That is why the model is trained in Python but runs in JavaScript.

## 3. Use it

1. Choose or drop **one** resume, up to 10 MB.
2. Optionally paste a job description.
3. Select **Analyze resume**. **Try a sample** fills in both for a quick demo.

| Format | Notes |
|---|---|
| PDF | Must contain real text. Scanned images are rejected with an explanation (no OCR). |
| DOCX | Includes text in page headers and text boxes |
| DOC | Word 97-2003 |
| ODT, RTF, TXT, MD, HTML | |

Password-protected files are not supported. The analysis is designed for English resumes.

## 4. How it works

```
file ─> extract.js ─> plain text
                        ├─> sections.js    sections, name, contact, degree, years
                        ├─> skills.js      skills and their positions
                        ├─> classifier.js  job field (our trained model)
                        ├─> scorer.js      quality and job match
                        └─> summarizer.js  profile sentence and key sentences
                                 └─> app.js draws the report
```

| NLP technique | Used for | Where |
|---|---|---|
| Text normalisation, tokenising, stop-word removal, stemming | Preparing text | `nlp.js` |
| Rules and regular expressions | Sections, contact details, degree, years of experience | `sections.js` |
| Dictionary (gazetteer) matching with aliases | Skill extraction and highlighting | `skills.js` |
| TF-IDF on single words and word pairs | Turning text into numbers | `nlp.js` |
| Logistic regression, trained by us | Predicting the job field | `classifier.js` |
| Cosine similarity | Comparing resume with job description | `scorer.js` |
| TextRank (graph ranking) with redundancy control (MMR) | Choosing key sentences | `summarizer.js` |

**TF-IDF.** A term counts more if it is frequent in this resume and rare across resumes: `(1 + ln tf) × idf`, scaled so that long resumes gain no advantage.

**Skill matching.** `skills.json` maps written forms to one skill, so "ReactJS" and "React.js" both count as React. Short names need context: "R" counts in "Python, R, SQL" but not in "R&D".

**Years of experience.** Date ranges in the experience section are merged, so two jobs held at once are not counted twice.

**Summary.** The first part is a template filled with extracted facts. The bullets are sentences copied from the resume: TextRank links sentences that share important words and picks the most central ones, with a small bonus for sentences containing numbers. It is *extractive*, so it cannot invent claims about a candidate.

## 5. The rating

**Resume quality (100 points)**

| Part | Points | How they are earned |
|---|---|---|
| Contact details | 10 | Email 5, phone 3, LinkedIn/GitHub/portfolio link 2 |
| Structure | 20 | Experience or projects 7, education 5, skills 5, summary 3 |
| Skills | 25 | 17 for breadth (full at 12 skills), 8 for skills shown in work or projects (full at half) |
| Experience and impact | 30 | 12 for years (full at 5; a projects section earns at least 5), 10 for bullets with numbers (full at 30%), 8 for bullets starting with an action verb (full at 50%) |
| Writing | 15 | Length 6 (300 to 1,100 words), concise bullets 4, few first-person words or clichés 5 |

**Job match (100 points):** 65% is the share of the job's skills found in the resume, and 35% is TF-IDF cosine similarity. A similarity of 0.30 or more earns full marks. We chose that ceiling by comparing six short resumes with four job adverts: relevant pairs scored 0.09 to 0.41 and unrelated pairs 0.03 or less.

**Overall rating:** resume quality alone, or 60% job match + 40% quality when a job description is given.

**Bands:** 80+ Excellent, 65+ Strong, 50+ Fair, otherwise Needs work.

The weights are our own design decisions, **not learned from data**, because we have no resumes labelled with expert scores. They are all in `site/js/scorer.js`. Name, gender, age, nationality and university are never used.

## 6. The trained model

The model predicts one of 12 job fields. The prediction appears in the report with the words that influenced it. It does **not** affect the rating.

### Data

| File in `training/data` | Resumes | Purpose |
|---|---|---|
| `synthetic_train.csv` | 1,440 | Training |
| `augmented_100.csv` | 100 | Training: full resumes varied by text augmentation |
| `synthetic_heldout.csv` | 360 | Testing with bullets, titles and skills absent from training |
| `handwritten_test.csv` | 24 | Testing on free-form text; never trained on |

> **These resumes are not real.** `generate_corpus.py` writes the synthetic ones from the word lists in `domains.py`, and the 24 test resumes were also written for this project (with AI assistance). This avoids privacy and licence problems, but real-world accuracy is unknown until the model is tested on real resumes. Say so in the presentation.

**The 100 augmented resumes.** `augment_resumes.py` composes a full resume for each entry (8 or 9 per field) and varies it with three *easy data augmentation* operations: synonym replacement, random swap of bullets and random deletion of bullets. The CSV holds the text before (`Original`) and after (`Resume`), so the effect can be shown. The same resumes are in `training/data/resumes_100` as Word files that can be uploaded to the site. They use only the training vocabulary, so the held-out test stays fair.

### Results

Accuracy / macro F1, after training on the two training files only:

| Model | 5-fold CV accuracy | Unseen wording (360) | Handwritten (24) |
|---|---|---|---|
| Multinomial Naive Bayes | 1.000 | 0.839 / 0.831 | 0.708 / 0.700 |
| Linear SVM | 1.000 | 0.872 / 0.867 | 0.750 / 0.733 |
| **Logistic Regression (used)** | 1.000 | 0.861 / 0.857 | 0.750 / 0.733 |

The exported model is refitted on all 1,900 synthetic resumes and gets 22 of the 24 handwritten resumes right (0.917). With 24 examples, one resume changes accuracy by about 4 points, so treat that figure as rough.

- **The 100% cross-validation score is misleading.** Its folds share phrases, so it rewards memorising. The other two columns are the honest ones.
- **We found and removed a data leak.** Degree names first appeared in both synthetic files, giving about 100% on "unseen" text. Removing them from the test file lowered it to 85%.
- **Augmentation helped only slightly.** Adding the 100 resumes moved logistic regression from 85.3% to 86.1% on unseen wording and changed nothing on the handwritten set, so the gain may be chance.
- **Why logistic regression** when SVM is level or slightly ahead: it gives probabilities, so the site can show its confidence and stay silent when unsure.

Per-field results are in [`training/evaluation.md`](training/evaluation.md).

### Retrain

```bash
pip install -r training/requirements.txt
```

```bash
python training/train_model.py
```

To change the synthetic data, edit `training/domains.py` and run `python training/generate_corpus.py` and `python training/augment_resumes.py` first.

### Train on real resumes (recommended)

1. Download a labelled corpus, for example the [Kaggle Resume Dataset](https://www.kaggle.com/datasets/snehaanbhawal/resume-dataset). Check its licence.
2. Save it as `training/data/kaggle.local.csv` (Git ignores `*.local.csv`). It needs a `Category` column and a `Resume_str`, `Resume` or `Text` column.
3. Train:

```bash
python training/train_model.py --csv training/data/kaggle.local.csv
```

This removes duplicates, holds out 20% for testing, and replaces `site/data/model.json` and `training/evaluation.md`. A real corpus replaces the bundled files, including the 100 augmented resumes. The site picks up the new fields with no code change. Then update the results above, run the tests and redeploy.

## 7. Project files

```
site/                    the website: upload this folder to Netlify
  index.html, styles.css page and design
  js/                    app, extract, sections, skills, nlp, classifier,
                         scorer, summarizer, analyzer (joins the steps)
  data/model.json        trained model, exported from Python
  data/skills.json       skill dictionary: add skills here
  samples/               fictional resume and job description
  vendor/                third-party file readers
  _headers               security headers for Netlify
training/                model development (Python)
  domains.py             word lists for each field
  generate_corpus.py     writes the synthetic corpus
  augment_resumes.py     writes the 100 augmented resumes
  data/                  the datasets
  text_features.py       tokeniser, identical to the one in nlp.js
  train_model.py         compares, evaluates and exports models
offline/                 one-file version of the site, and its build script
tests/                   automated tests
serve.py                 local web server
netlify.toml             Netlify settings
```

**Add a skill:** add `"Name|alias|alias"` to a group in `skills.json`. Start a form with `=` to match capitals exactly, or `!` for a very short name that must sit in a list.

## 8. Tests

```bash
npm test
```

The tests check that each file format gives the same facts, that the JavaScript model matches scikit-learn's probabilities, and that scoring, dates, skills and summaries behave as described.

## 9. Strengths and weaknesses

**Strengths**
- Private: no upload, server or database.
- Explainable: each point, skill and prediction can be traced.
- Free to host, and works without internet when run locally.

**Weaknesses**
- The model is trained on synthetic text.
- Skills outside the dictionary are missed, and a word such as "Logistics" in a company name counts as a skill.
- The rating measures how a resume is written and presented, not whether its claims are true.
- English only, no OCR, and complex multi-column PDFs may be read in the wrong order.
- Unusual section headings may not be recognised, which lowers the structure score.

**Responsible use:** treat it as a reading aid. A person should make the hiring decision, since automated screening can disadvantage candidates who write differently.

**Possible next steps:** train on real resumes, learn score weights from recruiter ratings, use sentence embeddings for job match, add OCR and Malay or Chinese support.

## 10. Notes for the presentation

| Required content | Material |
|---|---|
| Introduction / background | Recruiters read many resumes; the top of this README |
| Data collection and model development | Section 6: three test levels, the leak, the model comparison |
| Techniques | Section 4 |
| Conclusion, strengths, weaknesses | Section 9. Self-reflection should be each member's own. |
| Demonstration | Below |

**Demo (about 3 minutes)**
1. Select **Try a sample**; explain the rating, the breakdown and the missing skills (Kafka, Terraform).
2. Clear the job description and analyze again: the rating changes to quality only.
3. Upload a PDF or Word resume, using a fictional one or one you have permission to show.
4. Upload an image to show the error message.

Keep `offline/ResumeAnalyzer.html` ready in case the internet fails.

**Likely questions**
- *Why not ChatGPT?* It would need a paid key and send personal data to a third party, and its scores are harder to explain or reproduce.
- *Is the rating machine learning?* No. The field prediction is; the rating is a fixed rubric (section 5).
- *How do you know the browser gives the same result as Python?* `tests/parity.test.js` compares them.

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| Blank or unresponsive page | Run `python serve.py`; don't open `site/index.html` directly. Or open `offline/ResumeAnalyzer.html`. |
| `python` not found | Use `python3`, or `py` on Windows |
| Port 8000 is in use | `python serve.py 8080`, then open port 8080 |
| "No text was found in this PDF" | The PDF is a scan; export it from Word instead |
| Netlify shows "Page not found" | You dropped the whole project; drop only `site` |

## 12. Credits

- [PDF.js](https://mozilla.github.io/pdf.js/) 5.4.149 and [SheetJS CFB](https://github.com/SheetJS/js-cfb) 1.2.2, both Apache 2.0; licences are in `site/vendor`
- [scikit-learn](https://scikit-learn.org/) and pandas, for training
- R. Mihalcea and P. Tarau, "TextRank: Bringing Order into Text", EMNLP 2004
- J. Wei and K. Zou, "EDA: Easy Data Augmentation Techniques for Boosting Performance on Text Classification Tasks", EMNLP-IJCNLP 2019
- J. Carbonell and J. Goldstein, "The Use of MMR, Diversity-Based Reranking", SIGIR 1998
