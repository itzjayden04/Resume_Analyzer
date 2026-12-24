import assert from 'node:assert/strict';
import test from 'node:test';
import { toUnits } from '../site/js/nlp.js';
import { findContact, findDegree, findYears, splitSections } from '../site/js/sections.js';
import { createAnalyzer, read } from './helpers.js';

const analyzer = createAnalyzer();
const sample = read('site/samples/software-engineer.txt');
const job = read('site/samples/job-description.txt');
const names = (text) => analyzer.matcher.find(text).map((skill) => skill.name);

test('skills: ambiguous names need the right context', () => {
  assert.deepEqual(names('Skills: Python, R, C, C++ and Go.'), ['Python', 'R', 'C', 'C++', 'Go']);
  assert.deepEqual(names('Worked in R&D. Go to J. R. Tan, Vitamin C and react to change'), ['React']);
  assert.deepEqual(names('JavaScript'), ['JavaScript']);
  assert.deepEqual(names('SQL Server; problem-solving'), ['SQL Server', 'Problem solving']);
  assert.deepEqual(names('github.com/someone'), []);
});

test('skills: positions point at the matched text', () => {
  for (const { start, end, name } of analyzer.matcher.find('Used Docker daily')) {
    assert.equal('Used Docker daily'.slice(start, end), name);
  }
});

test('years: merges overlaps and handles open ranges', () => {
  const years = (text) => findYears({ experience: [text] }, text, new Date(2025, 11, 15));
  assert.equal(years('2019 - 2021'), 2);
  assert.equal(years('Jan 2020 - Dec 2021\nJan 2021 - Dec 2022'), 3);
  assert.equal(years('01/2025 to present'), 1);
  assert.equal(findYears({}, 'Over 5+ years of experience'), 5);
  assert.equal(findYears({ education: ['2015 - 2018'] }, '2015 - 2018'), 0);
});

test('contact: a year range is not a phone number', () => {
  assert.equal(findContact('2015 - 2018 2019-2021', []).phone, null);
  assert.equal(findContact('', ['CURRICULUM VITAE', 'SITI AMINAH BINTI ALI']).name, 'Siti Aminah Binti Ali');
});

test('name: a city or credential is not mistaken for the name', () => {
  const name = (...lines) => findContact(lines.join('\n'), lines).name;
  assert.equal(name('Kuala Lumpur', 'Mei Example', 'mei.x@example.com'), 'Mei Example');
  assert.equal(name('Kuala Lumpur, Malaysia', 'Ravi Example, CPA'), 'Ravi Example');
});

test('degree: job titles are not degrees', () => {
  assert.equal(findDegree({}, 'Certified Scrum Master, MS Office'), null);
  assert.equal(findDegree({}, 'Diploma in IT\nMaster of Science'), "Master's degree");
});

test('sections: headings with inline content', () => {
  const sections = splitSections('Jo\nSKILLS: Java, SQL\nWORK EXPERIENCE\nDev');
  assert.deepEqual(sections, { header: ['Jo'], skills: ['Java, SQL'], experience: ['Dev'] });
});

test('units: wrapped bullets are joined', () => {
  assert.deepEqual(toUnits(['• Built a system for', 'payments and billing', '• Led a team']).map((u) => u.text),
    ['Built a system for payments and billing', 'Led a team']);
});

test('rating: stays in range, adds up and ranks sensibly', () => {
  const strong = analyzer.analyze(sample);
  const weak = analyzer.analyze('I am hard working. I am looking for a job. My hobby is reading and I like football.');
  for (const report of [strong, weak]) {
    assert.ok(report.score >= 0 && report.score <= 100);
    assert.equal(report.quality.parts.reduce((sum, part) => sum + part.points, 0), report.quality.score);
  }
  assert.ok(strong.score > weak.score + 40);
  assert.equal(weak.field, null, 'too little evidence to name a field');
});

test('job match: a relevant job scores far above an unrelated one', () => {
  const relevant = analyzer.analyze(sample, job).match;
  const unrelated = analyzer.analyze(sample, 'Staff nurse. Patient care, wound care, triage and medication administration in a hospital ward.').match;
  assert.ok(relevant.score > unrelated.score + 40);
  assert.deepEqual(relevant.missing, ['Kafka', 'Terraform']);
});

test('summary: key sentences are copied from the resume', () => {
  const { highlights } = analyzer.analyze(sample).summary;
  assert.equal(highlights.length, 3);
  for (const sentence of highlights) assert.ok(sample.includes(sentence));
});
