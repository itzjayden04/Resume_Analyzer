/**
 * The rating. Every point comes from a visible rule, so a score can be explained
 * to a candidate. Name, gender, age, photo, nationality and school are never used.
 */
import { cosine, tfidf, tokenize } from './nlp.js';

/** Share of the overall rating given to job match when a job description is supplied. */
export const MATCH_WEIGHT = 0.6;

const ACTION_VERBS = new Set(`achieved administered advised analysed analyzed architected assessed assisted audited automated
built calculated coached collaborated collected completed conducted configured coordinated created cut delivered deployed
designed developed directed documented drafted drove edited educated engineered enhanced established evaluated executed
expanded facilitated filed forecast generated grew handled hired identified implemented improved increased initiated
inspected installed integrated introduced investigated launched led maintained managed marketed mentored migrated monitored
negotiated optimised optimized organised organized oversaw performed planned prepared presented processed produced programmed
provided raised ran reconciled redesigned reduced refactored represented researched resolved reviewed saved scheduled secured
served shipped sold solved spearheaded streamlined strengthened supervised supported taught tested trained transformed
translated upgraded won wrote`.split(/\s+/));
const CLICHES = /\b(?:hard[- ]?working|team player|go-getter|think outside the box|results?[- ]driven|self[- ]starter|detail[- ]oriented|synergy|fast learner|quick learner|best of breed|highly motivated)\b/gi;

const clamp = (value, max = 1) => Math.max(0, Math.min(max, value));

export function band(score) {
  if (score >= 80) return 'Excellent';
  if (score >= 65) return 'Strong';
  if (score >= 50) return 'Fair';
  return 'Needs work';
}

/**
 * Resume quality out of 100.
 * @param {object} facts gathered by analyzer.js
 * @returns {{score: number, parts: {label, points, max, detail}[], advice: string[]}}
 */
export function scoreQuality({ text, sections, contact, degree, years, skills, evidencedSkills, units }) {
  const has = (name) => (sections[name] || []).some((line) => line.trim());
  const advice = [];
  const need = (condition, message) => { if (!condition) advice.push(message); };

  // Contact, 10 points
  const contactPoints = (contact.email ? 5 : 0) + (contact.phone ? 3 : 0) + (contact.link ? 2 : 0);
  need(contact.email, 'Add an email address.');
  need(contact.phone, 'Add a phone number.');
  need(contact.link, 'Add a LinkedIn, GitHub or portfolio link.');

  // Structure, 20 points
  const work = has('experience') || has('projects');
  const structurePoints = (work ? 7 : 0) + (has('education') ? 5 : 0) + (has('skills') ? 5 : 0) + (has('summary') ? 3 : 0);
  need(work, 'Add a clearly titled "Experience" or "Projects" section.');
  need(has('education'), 'Add an "Education" section.');
  need(has('skills'), 'Add a "Skills" section so skills are easy to find.');
  need(has('summary'), 'Open with a two or three line "Summary" section.');

  // Skills, 25 points: breadth, plus proof that skills were used in work or projects
  const evidenced = skills.length ? evidencedSkills / skills.length : 0;
  const skillPoints = 17 * clamp(skills.length / 12) + 8 * clamp(evidenced / 0.5);
  need(skills.length >= 12, `Only ${skills.length} recognised skills were found; name the specific tools and methods used.`);
  need(evidenced >= 0.5, 'Mention listed skills inside job or project bullets to show they were used.');

  // Experience and impact, 30 points
  const numbered = units.filter((u) => /\d/.test(u.replace(/\b(?:19|20)\d\d\b/g, ''))).length;
  const active = units.filter((u) => ACTION_VERBS.has(u.toLowerCase().match(/[a-z]+/)?.[0])).length;
  const numberShare = units.length ? numbered / units.length : 0;
  const activeShare = units.length ? active / units.length : 0;
  // Projects give graduates some credit for experience they cannot have yet.
  const yearPoints = Math.max(12 * clamp(years / 5), has('projects') ? 5 : 0);
  const impactPoints = yearPoints + 10 * clamp(numberShare / 0.3) + 8 * clamp(activeShare / 0.5);
  need(numberShare >= 0.3, 'Quantify results, for example "cut processing time by 30%" or "served 200 customers a day".');
  need(activeShare >= 0.5, 'Start more bullets with an action verb such as "Built", "Led" or "Reduced".');

  // Writing, 15 points
  const words = (text.match(/\S+/g) || []).length;
  const lengthShare = words < 300 ? words / 300 : words > 1100 ? 1100 / words : 1;
  const averageWords = units.length ? units.reduce((sum, u) => sum + u.split(/\s+/).length, 0) / units.length : 0;
  const concise = averageWords === 0 ? 0 : averageWords <= 28 ? 1 : 28 / averageWords;
  const slips = (text.match(/\b(?:I|me|my)\b/g) || []).length + (text.match(CLICHES) || []).length;
  const writingPoints = 6 * lengthShare + 4 * concise + 5 * clamp(1 - Math.max(0, slips - 1) / 6);
  need(words >= 300, `The resume is short (${words} words); 300 to 1,100 words is typical.`);
  need(words <= 1100, `The resume is long (${words} words); try to stay under 1,100.`);
  need(concise === 1, 'Shorten long bullets to one or two lines.');
  need(slips <= 3, 'Cut first-person wording ("I", "my") and stock phrases such as "team player".');

  const percent = (share) => `${Math.round(share * 100)}%`;
  const parts = [
    { label: 'Contact details', points: contactPoints, max: 10, detail: [contact.email && 'email', contact.phone && 'phone', contact.link && 'profile link'].filter(Boolean).join(', ') || 'none found' },
    { label: 'Structure', points: structurePoints, max: 20, detail: ['summary', 'experience', 'projects', 'education', 'skills'].filter(has).join(', ') || 'no standard headings found' },
    { label: 'Skills', points: skillPoints, max: 25, detail: `${skills.length} found, ${evidencedSkills} shown in work or projects` },
    { label: 'Experience and impact', points: impactPoints, max: 30, detail: `${years} years${degree ? `, ${degree}` : ''}; ${percent(numberShare)} of bullets have numbers, ${percent(activeShare)} start with an action verb` },
    { label: 'Writing', points: writingPoints, max: 15, detail: `${words} words, ${Math.round(averageWords)} per bullet` },
  ].map((part) => ({ ...part, points: Math.round(part.points) }));
  return { score: parts.reduce((sum, part) => sum + part.points, 0), parts, advice };
}

/**
 * Fit between resume and job description, out of 100.
 * 65% is the share of the job's skills found in the resume; 35% is TF-IDF cosine
 * similarity, which also rewards shared wording outside the skill dictionary.
 */
export function scoreMatch({ text, skills, jobText, jobSkills, classifier }) {
  const vector = (source) => tfidf(tokenize(source), classifier.idfOrRare);
  const similarity = cosine(vector(text), vector(jobText));
  // Two different documents rarely exceed 0.30, so that already counts as full marks.
  const wording = clamp(similarity / 0.30);
  const owned = new Set(skills.map((skill) => skill.name));
  const matched = jobSkills.filter((skill) => owned.has(skill.name)).map((skill) => skill.name);
  const missing = jobSkills.filter((skill) => !owned.has(skill.name)).map((skill) => skill.name);
  const coverage = jobSkills.length ? matched.length / jobSkills.length : null;
  const score = coverage === null ? wording : 0.65 * coverage + 0.35 * wording;
  return { score: Math.round(100 * score), similarity, coverage, matched, missing };
}
