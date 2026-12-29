"""Create 100 full SYNTHETIC resumes with text augmentation.

Usage:  python dataset/generator/augment_resumes.py

A base resume is composed for each job field, then varied with three "easy data
augmentation" operations (Wei & Zou, 2019):
  1. synonym replacement  - "Prepared" may become "Produced"
  2. random swap          - bullets within a job change order
  3. random deletion      - some bullets are dropped

Outputs
  dataset/train_augmented_100.csv   File, Category, Original, Resume (augmented)
  dataset/resumes_100/*.docx        the augmented resumes, ready to upload

Only the TRAINING vocabulary is used, so the held-out test stays fair.
Names, employers and contact details are invented.
"""
import csv
import random
import re
import shutil

import docx

from domains import DOMAINS, SHARED_DUTIES, SHARED_SKILLS
from generate_corpus import DATA, SEED, split_vocabulary

COUNT = 100
SYNONYM_CHANCE = 0.5
DELETE_CHANCE = 0.15

SYNONYMS = {
    "prepared": ["produced", "compiled"], "developed": ["built", "created"], "built": ["developed", "created"],
    "managed": ["oversaw", "handled"], "handled": ["managed", "processed"], "conducted": ["performed", "carried out"],
    "improved": ["enhanced", "strengthened"], "designed": ["created", "planned"], "reduced": ["lowered", "cut"],
    "monitored": ["tracked", "supervised"], "maintained": ["kept up", "looked after"], "organised": ["coordinated", "arranged"],
    "assisted": ["supported", "helped"], "reviewed": ["checked", "examined"], "created": ["produced", "designed"],
    "customers": ["clients"], "clients": ["customers"], "staff": ["employees"], "employees": ["staff"],
    "weekly": ["regular"], "large": ["sizeable"], "company": ["organisation"],
}
GIVEN = ["Aisyah", "Wei Ling", "Arjun", "Daniel", "Nurul", "Kai Xin", "Priya", "Hafiz", "Mei Yee", "Farah", "Jason", "Kavitha", "Syafiq", "Grace", "Zul"]
FAMILY = ["Rahman", "Tan", "Nair", "Lim", "Ismail", "Wong", "Kumar", "Lee", "Hassan", "Chong", "Pillai", "Yusof"]
CITIES = ["Melaka", "Kuala Lumpur", "Johor Bahru", "Penang", "Ipoh", "Kuching"]
EMPLOYERS = ["Alpha Demo Sdn Bhd", "Northwind Sample Group", "Example Holdings", "Bluebird Demo Services", "Sample Works Bhd", "Fictional Partners"]
SCALE = ["across {n} sites", "with a team of {n}", "over {n} months", "for {n} stakeholders"]


def compose(rng, field, vocab, name, number):
    """Build a base resume as a dict. Optional parts vary so that ratings vary too."""
    title = rng.choice(vocab["titles"])
    skills = rng.sample(vocab["skills"], min(len(vocab["skills"]), rng.randint(5, 11))) + rng.sample(SHARED_SKILLS, rng.randint(1, 4))
    duties = rng.sample(vocab["duties"], len(vocab["duties"]))
    jobs, end = [], "Present"
    year = 2026
    for employer in rng.sample(EMPLOYERS, rng.randint(1, 3)):
        start = year - rng.randint(1, 4)
        bullets = [duties.pop() for _ in range(3) if duties] + rng.sample(SHARED_DUTIES, 1)
        # Some bullets state a scale, as good resumes do.
        bullets = [f"{b} {rng.choice(SCALE).format(n=rng.randint(3, 24))}" if rng.random() < 0.35 else b for b in bullets]
        jobs.append({"title": rng.choice(vocab["titles"]), "employer": employer, "dates": f"{start} - {end}", "bullets": bullets})
        year, end = start, str(start)
    mailbox = name.lower().replace(" ", ".")
    return {
        "name": name,
        "contact": f"{rng.choice(CITIES)} | {mailbox}@example.com | +60 10-000 {number:04d}"
                   + (f" | linkedin.com/in/example-{number:03d}" if rng.random() < 0.5 else ""),
        "summary": f"{title} with {2026 - year} years of experience, skilled in {skills[0]} and {skills[1]}." if rng.random() < 0.7 else "",
        "jobs": jobs,
        "education": [f"{rng.choice(['Bachelor', 'Bachelor', 'Diploma', 'Master'])} of {rng.choice(DOMAINS[field]['degrees'])}, Example University",
                      f"{year - 4} - {year}"],
        "skills": ", ".join(skills),
    }


def replace_synonyms(rng, sentence):
    """Swap known words for a synonym, preserving a leading capital."""
    def swap(match):
        word = match.group()
        options = SYNONYMS.get(word.lower())
        if not options or rng.random() > SYNONYM_CHANCE:
            return word
        new = rng.choice(options)
        return new[0].upper() + new[1:] if word[0].isupper() else new
    return re.sub(r"[A-Za-z]+", swap, sentence)


def augment(rng, resume):
    """Return a varied copy; facts such as dates and skills are unchanged."""
    jobs = []
    for job in resume["jobs"]:
        kept = [b for b in job["bullets"] if rng.random() > DELETE_CHANCE] or job["bullets"][:1]
        rng.shuffle(kept)
        jobs.append({**job, "bullets": [replace_synonyms(rng, b) for b in kept]})
    return {**resume, "jobs": jobs}


def lines(resume):
    """Yield (style, text) pairs used for both the CSV text and the Word file."""
    yield "Title", resume["name"]
    yield "Normal", resume["contact"]
    if resume["summary"]:
        yield "Heading 1", "Summary"
        yield "Normal", resume["summary"]
    yield "Heading 1", "Experience"
    for job in resume["jobs"]:
        yield "Heading 2", f"{job['title']}, {job['employer']}"
        yield "Normal", job["dates"]
        for bullet in job["bullets"]:
            yield "List Bullet", bullet
    yield "Heading 1", "Education"
    for line in resume["education"]:
        yield "Normal", line
    yield "Heading 1", "Skills"
    yield "Normal", resume["skills"]


def as_text(resume):
    return "\n".join(("- " if style == "List Bullet" else "") + text for style, text in lines(resume))


def save_docx(resume, path):
    document = docx.Document()
    for style, text in lines(resume):
        document.add_paragraph(text, style=style)
    document.sections[0].footer.paragraphs[0].text = "Synthetic resume generated for coursework. Not a real person."
    document.core_properties.author = "Synthetic dataset"
    document.save(path)


def main():
    train_vocab, _ = split_vocabulary(random.Random(SEED))  # same split as generate_corpus.py
    rng = random.Random(SEED + 1)
    names = rng.sample([f"{given} {family}" for given in GIVEN for family in FAMILY], COUNT)
    folder = DATA / "resumes_100"
    if folder.exists():
        shutil.rmtree(folder)  # generated files only
    folder.mkdir(parents=True)

    fields = list(DOMAINS)
    with open(DATA / "train_augmented_100.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["File", "Category", "Original", "Resume"])
        for i in range(COUNT):
            field = fields[i % len(fields)]
            original = compose(rng, field, train_vocab[field], names[i], i + 1)
            varied = augment(rng, original)
            while varied == original:  # chance can leave a resume untouched
                varied = augment(rng, original)
            slug = re.sub(r"[^a-z]+", "-", field.lower()).strip("-")
            file_name = f"{i + 1:03d}_{slug}.docx"
            save_docx(varied, folder / file_name)
            writer.writerow([file_name, field, as_text(original), as_text(varied)])
    print(f"wrote {COUNT} resumes to {folder}")


if __name__ == "__main__":
    main()
