/**
 * Page logic: file selection, running the pipeline and drawing the report.
 * Resume text is always inserted as text nodes, never as HTML, so a malicious
 * file cannot run code in the page.
 */
import { ResumeAnalyzer } from './analyzer.js';
import { ACCEPTED, ResumeFileError, extractText } from './extract.js';
import { MATCH_WEIGHT, band } from './scorer.js';

const $ = (id) => document.getElementById(id);
let selected = null; // {name, read: () => Promise<ArrayBuffer>}
let engine = null; // promise of a ResumeAnalyzer

$('file').accept = ACCEPTED.map((extension) => `.${extension}`).join(',');

/** Load the model and dictionary once; allow a retry after a network failure. */
function loadEngine() {
  const json = async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
  };
  engine ??= Promise.all([json('data/model.json'), json('data/skills.json')])
    .then(([model, skills]) => new ResumeAnalyzer(model, skills))
    .catch((error) => {
      engine = null;
      console.error(error);
      throw new ResumeFileError("The analysis model couldn't be loaded. Check your connection and try again.");
    });
  return engine;
}

function select(file) {
  selected = file;
  $('file-name').textContent = file ? file.name : 'Choose a file or drop it here';
  $('drop').classList.toggle('ready', Boolean(file));
  $('analyze').disabled = !file;
  $('error').textContent = '';
}

async function run() {
  if (!selected) return;
  $('error').textContent = '';
  $('status').textContent = 'Analyzing…';
  $('analyze').disabled = true;
  $('sample').disabled = true;
  $('report').hidden = true;
  try {
    const [analyzer, buffer] = await Promise.all([loadEngine(), selected.read()]);
    const text = await extractText(selected.name, buffer);
    render(analyzer.analyze(text, $('job').value), selected.name);
    $('status').textContent = 'Report ready.';
    $('report').hidden = false;
    $('report').focus({ preventScroll: true });
    $('report').scrollIntoView();
  } catch (error) {
    $('status').textContent = '';
    if (!(error instanceof ResumeFileError)) console.error(error);
    $('error').textContent = error instanceof ResumeFileError ? error.message : "The resume couldn't be analyzed. Try another file.";
  } finally {
    $('analyze').disabled = false;
    $('sample').disabled = false;
  }
}

/* ---------- Drawing ---------- */

function element(tag, content = '', className = '') {
  const node = document.createElement(tag);
  node.append(...[content].flat());
  if (className) node.className = className;
  return node;
}

function fillList(id, items, emptyText) {
  $(id).replaceChildren(...(items.length ? items.map((item) => element('li', item)) : [element('li', emptyText, 'none')]));
}

/** A labelled bar: heading, value, share from 0 to 1, optional detail. */
function barRow(label, value, share, detail) {
  const fill = element('i');
  fill.style.width = `${Math.round(share * 100)}%`;
  const body = element('dd', element('div', fill, 'bar'));
  if (detail) body.append(detail);
  return [element('dt', [label, element('span', value)]), body];
}

function render(report, fileName) {
  const { quality, match, contact } = report;
  $('report-title').textContent = contact.name ?? fileName;
  $('contact').textContent = [contact.email, contact.phone, contact.link].filter(Boolean).join('  |  ');

  $('score').textContent = report.score;
  $('band').textContent = report.band;
  const share = Math.round(MATCH_WEIGHT * 100);
  $('score-note').textContent = match
    ? `${share}% job match (${match.score}) and ${100 - share}% resume quality (${quality.score}).`
    : 'Resume quality only. Paste a job description to include job match.';
  $('parts').replaceChildren(...quality.parts.flatMap((part) => barRow(part.label, `${part.points} / ${part.max}`, part.points / part.max, part.detail)));

  $('profile').textContent = report.summary.profile;
  $('key-points').replaceChildren(...report.summary.highlights.map((sentence) => element('li', sentence)));

  $('match').hidden = !match;
  if (match) {
    const total = match.matched.length + match.missing.length;
    $('match-text').textContent = `${match.score} / 100, ${band(match.score).toLowerCase()}. ${total
      ? `The resume shows ${match.matched.length} of the ${total} skills named in the job description.`
      : 'No known skills were named in the job description, so this compares wording only.'}`;
    fillList('matched', match.matched, 'None');
    fillList('missing', match.missing, 'None');
  }

  $('fields').replaceChildren(...report.predictions.slice(0, 3).flatMap(({ field, probability }) => barRow(field, `${Math.round(probability * 100)}%`, probability)));
  $('evidence').textContent = report.field
    ? `Words that most influenced ${report.field}: ${report.predictions[0].evidence.join(', ')}.`
    : 'The model is not confident about this resume, so no field is stated in the summary.';

  const groups = new Map();
  for (const skill of report.skills) groups.set(skill.group, [...(groups.get(skill.group) ?? []), skill]);
  $('skills').replaceChildren(...(groups.size
    ? [...groups].sort((a, b) => b[1].length - a[1].length).flatMap(([group, skills]) => {
      const list = element('ul', skills.map((skill) => element('li', skill.name)), 'chips');
      return [element('dt', group), element('dd', list)];
    })
    : [element('dt', 'No known skills were found.')]));

  let position = 0;
  const pieces = [];
  for (const { start, end, name } of report.highlights) {
    const mark = element('mark', report.text.slice(start, end));
    mark.title = name;
    pieces.push(report.text.slice(position, start), mark);
    position = end;
  }
  $('paper').replaceChildren(...pieces, report.text.slice(position));

  fillList('advice', quality.advice, 'Nothing major: this resume meets every check.');
}

/* ---------- Events ---------- */

const fromFile = (file) => ({ name: file.name, read: () => file.arrayBuffer() });

$('file').addEventListener('change', () => {
  const [file] = $('file').files;
  if (file) select(fromFile(file)); // cancelling the dialog keeps the current file
});
for (const type of ['dragenter', 'dragover', 'dragleave', 'drop']) {
  $('drop').addEventListener(type, (event) => {
    event.preventDefault();
    $('drop').classList.toggle('over', type === 'dragenter' || type === 'dragover');
  });
}
$('drop').addEventListener('drop', ({ dataTransfer }) => {
  if (dataTransfer.files.length > 1) {
    select(null);
    $('error').textContent = 'Drop one resume at a time.';
  } else if (dataTransfer.files.length === 1) select(fromFile(dataTransfer.files[0]));
});
$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  run();
});
$('sample').addEventListener('click', async () => {
  try {
    const [resume, job] = await Promise.all(['software-engineer.txt', 'job-description.txt'].map(async (name) => {
      const response = await fetch(`samples/${name}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    }));
    $('file').value = '';
    $('job').value = new TextDecoder().decode(job);
    select({ name: 'software-engineer.txt', read: async () => resume });
    await run();
  } catch (error) {
    console.error(error);
    $('error').textContent = "The sample couldn't be loaded. Check your connection and try again.";
  }
});
$('print').addEventListener('click', () => window.print());
