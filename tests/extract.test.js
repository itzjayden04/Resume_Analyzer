/** Every supported format must yield the same facts from the same resume. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { extractText } from '../site/js/extract.js';
import { createAnalyzer } from './helpers.js';

globalThis.DOMMatrix ??= class {}; // pdf.js expects this browser class to exist, though text extraction never uses it

const analyzer = createAnalyzer();
const load = (path) => Uint8Array.from(readFileSync(new URL(path, import.meta.url))).buffer;
const encode = (text) => new TextEncoder().encode(text).buffer;

for (const type of ['pdf', 'docx', 'doc', 'odt', 'rtf']) {
  test(`reads ${type}`, async () => {
    const report = analyzer.analyze(await extractText(`resume.${type}`, load(`fixtures/sample.${type}`)));
    assert.equal(report.contact.name, 'Alex Example');
    assert.equal(report.contact.email, 'alex@example.com');
    assert.equal(report.contact.phone, '+60 12-345 6789');
    assert.equal(report.degree, "Bachelor's degree");
    // Retraining on another corpus changes the field names, so check only the bundled ones.
    if (analyzer.classifier.model.classes.includes('Software Engineering')) assert.equal(report.field, 'Software Engineering');
    assert.ok(report.years >= 7);
    assert.equal(report.skills.length, 30);
    // The .doc format stores list bullets as formatting, not text.
    if (type !== 'doc') assert.match(report.text, /[•●\uf0b7]\s*Built REST APIs/, 'keeps bullets');
  });
}

test('reads HTML without its scripts and styles', async () => {
  const text = await extractText('cv.html', encode('<html><style>p{color:red}</style><body><h1>Sam Example</h1><script>alert(1)</script><ul><li>Python &amp; SQL work for retail and banking clients</li></ul></body></html>'));
  assert.equal(text, 'Sam Example\n\n• Python & SQL work for retail and banking clients');
});

test('explains unusable files', async () => {
  await assert.rejects(extractText('photo.png', encode('x')), /isn't supported/);
  await assert.rejects(extractText('cv.txt', encode('')), /empty/);
  await assert.rejects(extractText('cv.txt', encode('hello')), /almost no text/);
  await assert.rejects(extractText('cv.txt', new ArrayBuffer(11 * 1024 * 1024)), /10 MB/);
  await assert.rejects(extractText('cv.docx', encode('not really a word file')), /couldn't be read/);
});
