/**
 * Two-part summary:
 *  1. a profile sentence filled in from extracted facts;
 *  2. key sentences copied from the resume, chosen by TextRank.
 * Nothing is invented: every statement comes from the resume or a stated rule.
 */
import { cosine, textRank, tfidf, tokenize } from './nlp.js';

/**
 * Pick the most central sentences while avoiding near-duplicates
 * (maximal marginal relevance), then restore their original order.
 */
export function keySentences(units, idf, count = 3) {
  const candidates = [...new Set(units)].filter((unit) => {
    const words = unit.split(/\s+/).length;
    return words >= 6 && words <= 45 && !/@|https?:/.test(unit);
  }).slice(0, 150);
  if (candidates.length <= count) return candidates;

  const vectors = candidates.map((unit) => tfidf(tokenize(unit), idf));
  const ranks = textRank(vectors);
  const best = Math.max(...ranks);
  // A measurable result is more useful to an employer than a generic duty.
  const relevance = ranks.map((rank, i) => rank / best + (/\d/.test(candidates[i]) ? 0.25 : 0));
  const chosen = [];
  while (chosen.length < count) {
    let pick = -1;
    let pickScore = -Infinity;
    for (let i = 0; i < candidates.length; i += 1) {
      if (chosen.includes(i)) continue;
      const overlap = Math.max(0, ...chosen.map((j) => cosine(vectors[i], vectors[j])));
      const score = 0.7 * relevance[i] - 0.3 * overlap;
      if (score > pickScore) [pick, pickScore] = [i, score];
    }
    chosen.push(pick);
  }
  return chosen.sort((a, b) => a - b).map((i) => candidates[i]);
}

export function profileSentence({ contact, years, degree, field, skills, declared }) {
  const who = contact.name ?? 'This candidate';
  const background = field ? `has a background in ${field}` : 'has a mixed or unclear professional field';
  const experience = years >= 1 ? ` with about ${years} ${years === 1 ? 'year' : 'years'} of work experience`
    : years > 0 ? ' with less than a year of work experience' : '';
  // Skills the candidate lists in the skills section rank above words met in passing.
  const weight = (skill) => skill.count + (declared.has(skill.name) ? 2 : 0);
  const technical = skills.filter((skill) => skill.group !== 'Soft Skills')
    .sort((a, b) => weight(b) - weight(a)).slice(0, 5).map((skill) => skill.name);
  return [
    `${who} ${background}${experience}.`,
    degree && `Highest qualification found: ${degree}.`,
    technical.length && `Most prominent skills: ${technical.join(', ')}.`,
  ].filter(Boolean).join(' ');
}
