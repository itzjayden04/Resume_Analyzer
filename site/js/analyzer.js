/**
 * The pipeline: text in, report out. It has no dependency on the page, so the
 * same code runs in the browser and in the Node tests.
 */
import { FieldClassifier } from './classifier.js';
import { toUnits } from './nlp.js';
import { MATCH_WEIGHT, band, scoreMatch, scoreQuality } from './scorer.js';
import { findContact, findDegree, findYears, splitSections } from './sections.js';
import { SkillMatcher } from './skills.js';
import { keySentences, profileSentence } from './summarizer.js';

export class ResumeAnalyzer {
  constructor(model, skillDictionary) {
    this.classifier = new FieldClassifier(model);
    this.matcher = new SkillMatcher(skillDictionary);
  }

  /**
   * @param {string} text plain text from extract.js
   * @param {string} [jobText] optional job description
   */
  analyze(text, jobText = '') {
    // 1. Structure and facts
    const sections = splitSections(text);
    const contact = findContact(text, sections.header);
    const degree = findDegree(sections, text);
    const years = findYears(sections, text);

    // 2. Skills
    const highlights = this.matcher.find(text);
    const skills = SkillMatcher.summarise(highlights);
    const workLines = [...(sections.experience || []), ...(sections.projects || [])];
    const evidencedSkills = SkillMatcher.summarise(this.matcher.find(workLines.join('\n'))).length;
    const declared = new Set(this.matcher.find((sections.skills || []).join('\n')).map((skill) => skill.name));

    // 3. Job field, from the trained model
    const predictions = this.classifier.predict(text);
    const confident = this.classifier.knownTerms(text) >= 10 && predictions[0].probability >= 0.3;
    const field = confident ? predictions[0].field : null;

    // 4. Rating. Bullets are judged alone when present, so job titles don't count as sentences.
    const body = Object.entries(sections).filter(([name]) => ['experience', 'projects', 'activities'].includes(name)).flatMap(([, lines]) => lines);
    const workUnits = toUnits(body.length ? body : text.split('\n'));
    const bullets = workUnits.filter((unit) => unit.bullet);
    const units = (bullets.length >= 3 ? bullets : workUnits.filter((unit) => unit.text.split(/\s+/).length >= 5)).map((unit) => unit.text);
    const quality = scoreQuality({ text, sections, contact, degree, years, skills, evidencedSkills, units });
    const match = jobText.trim()
      ? scoreMatch({ text, skills, jobText, jobSkills: SkillMatcher.summarise(this.matcher.find(jobText)), classifier: this.classifier })
      : null;
    const score = match ? Math.round(MATCH_WEIGHT * match.score + (1 - MATCH_WEIGHT) * quality.score) : quality.score;

    // 5. Summary
    const summaryUnits = [...toUnits(sections.summary || []).map((unit) => unit.text), ...units];
    const summary = {
      profile: profileSentence({ contact, years, degree, field, skills, declared }),
      highlights: keySentences(summaryUnits, this.classifier.idfOrRare),
    };

    return { text, score, band: band(score), quality, match, summary, contact, degree, years, skills, highlights, field, predictions };
  }
}
