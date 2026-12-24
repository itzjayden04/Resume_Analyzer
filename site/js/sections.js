/**
 * Resume structure: splits the text into sections and pulls out contact details,
 * qualifications and years of experience with rules and regular expressions.
 */

const HEADINGS = {
  summary: ['summary', 'professional summary', 'executive summary', 'career summary', 'profile', 'professional profile', 'personal profile', 'about me', 'about', 'objective', 'career objective', 'personal statement', 'overview'],
  experience: ['experience', 'work experience', 'professional experience', 'employment', 'employment history', 'work history', 'career history', 'working experience', 'relevant experience', 'internship', 'internships', 'internship experience', 'industrial training', 'experiences'],
  education: ['education', 'academic background', 'academic qualifications', 'academic qualification', 'educational background', 'qualifications', 'education and training', 'academic history', 'education background'],
  skills: ['skills', 'technical skills', 'key skills', 'core skills', 'core competencies', 'competencies', 'skills and tools', 'areas of expertise', 'expertise', 'soft skills', 'professional skills', 'skills summary', 'technologies', 'technical proficiencies', 'skills and abilities', 'skills and interests', 'additional skills'],
  projects: ['projects', 'personal projects', 'academic projects', 'key projects', 'selected projects', 'project experience', 'portfolio', 'final year project'],
  certifications: ['certifications', 'certificates', 'certification', 'licenses', 'licences', 'licenses and certifications', 'professional certifications', 'courses', 'training'],
  awards: ['awards', 'achievements', 'honors', 'honours', 'awards and achievements', 'honors and awards', 'publications', 'accomplishments'],
  activities: ['activities', 'extracurricular activities', 'co-curricular activities', 'volunteer experience', 'volunteering', 'volunteer work', 'leadership', 'leadership experience'],
  languages: ['languages', 'language', 'language proficiency'],
  other: ['interests', 'hobbies', 'references', 'reference', 'referees', 'personal details', 'personal information', 'contact', 'contact information', 'contact details'],
};
const HEADING_LOOKUP = new Map(Object.entries(HEADINGS).flatMap(([section, names]) => names.map((name) => [name, section])));

/** Returns {section, rest} if the line is a heading; rest is any text after "Heading:". */
function readHeading(line) {
  const clean = (text) => text.toLowerCase().replace(/&/g, 'and').replace(/[^a-z\s-]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');
  const whole = HEADING_LOOKUP.get(clean(line));
  if (whole) return { section: whole, rest: '' };
  const colon = line.indexOf(':');
  if (colon > 0 && /^[A-Z]/.test(line)) {
    const section = HEADING_LOOKUP.get(clean(line.slice(0, colon)));
    if (section) return { section, rest: line.slice(colon + 1).trim() };
  }
  return null;
}

/** @returns {Record<string, string[]>} lines per section; "header" is everything before the first heading */
export function splitSections(text) {
  const sections = { header: [] };
  let current = 'header';
  for (const line of text.split('\n')) {
    const heading = readHeading(line);
    if (!heading) {
      sections[current].push(line);
      continue;
    }
    current = heading.section;
    sections[current] ??= [];
    if (heading.rest) sections[current].push(heading.rest);
  }
  return sections;
}

export function findContact(text, headerLines) {
  const first = (pattern) => text.match(pattern)?.[0] ?? null;
  const phone = (text.match(/\+?\(?\d[\d ().-]{7,18}\d/g) || []).find((candidate) => {
    const digits = candidate.replace(/\D/g, '').length;
    return digits >= 9 && digits <= 15 && !/(?:19|20)\d\d\s*[-.]\s*(?:19|20)\d\d/.test(candidate);
  });
  const email = first(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
  return {
    name: findName(headerLines, email),
    email,
    phone: phone?.trim() ?? null,
    link: first(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in|github\.com|gitlab\.com|behance\.net|dribbble\.com)\/[\w%./-]*[\w/]/i),
  };
}

/**
 * The name is normally the first short, capitalised line without digits. A line
 * sharing a word with the email address is preferred over a city, for example.
 */
function findName(lines, email) {
  const notName = /\b(?:curriculum|vitae|resume|cv|page|engineer|developer|manager|designer|analyst|accountant|teacher|nurse|chef|executive|officer|specialist|student|street|road|jalan|university)\b/i;
  const particle = /^(?:bin|binti|bte|van|de|der|a\/l|a\/p|al|da|von)$/i;
  const candidates = lines.map((line) => line.trim()).filter(Boolean).slice(0, 6)
    .map((line) => line.split(/[|•\t]/)[0].trim().replace(/,\s*(?:[A-Z]{2,5}|Ph\.?D\.?|M\.?Sc\.?)$/, '')) // drop ", CPA"
    .filter((text) => {
      const words = text.split(/\s+/);
      return words.length >= 2 && words.length <= 6 && text.length <= 50 && !/[\d@:,]/.test(text)
        && !notName.test(text) && words.every((word) => /^\p{Lu}/u.test(word) || particle.test(word));
    });
  const mailbox = email?.split('@')[0].toLowerCase() ?? '';
  const name = candidates.find((text) => text.toLowerCase().split(/\s+/).some((word) => word.length > 2 && mailbox.includes(word)))
    ?? candidates[0] ?? null;
  return name && name === name.toUpperCase()
    ? name.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (letter) => letter.toUpperCase())
    : name;
}

const DEGREES = [
  ['Doctorate', /\b(?:Ph\.?\s?D|D\.?Phil|[Dd]octorate|Doctor of)\b/],
  ["Master's degree", /\b(?:[Mm]aster(?:['’]?s)?\s+(?:[Oo]f|[Ii]n|[Dd]egree)|MASTER OF|M\.?Sc|M\.?Eng|MBA|M\.?Phil|LL\.?M|M\.S\.)(?![a-z])/],
  ["Bachelor's degree", /\b(?:[Bb]achelor|BACHELOR|B\.?Sc|B\.?Eng|B\.?A\.|BBA|LL\.?B|MBBS|B\.S\.|B\.?Tech|B\.?Com)(?:['’]?s)?(?![a-z])|\bundergraduate degree\b/],
  ['Diploma', /\b(?:diploma|associate degree|associate of)\b/i],
  ['Pre-university', /\b(?:STPM|A[- ]Levels?|matriculation|foundation in|SPM|high school)\b/i],
];

/** Highest qualification, read from the education section when there is one. */
export function findDegree(sections, text) {
  const source = sections.education?.join('\n').trim() || text;
  return DEGREES.find(([, pattern]) => pattern.test(source))?.[0] ?? null;
}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const DATE = '(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,?\\s+|(\\d{1,2})[/.])?((?:19|20)\\d\\d)';
const RANGE = new RegExp(`\\b${DATE}\\s*(?:-|–|—|to|until)\\s*(?:${DATE}|(present|current|now|today|ongoing))\\b`, 'gi');

/**
 * Years of experience from job date ranges. Overlapping jobs are merged, so two
 * jobs held at the same time are not counted twice. Falls back to a statement
 * such as "5+ years of experience".
 */
export function findYears(sections, text, now = new Date()) {
  const month = (name, number) => (name ? MONTHS.indexOf(name.slice(0, 3).toLowerCase()) : number ? Number(number) - 1 : null);
  const today = now.getFullYear() * 12 + now.getMonth();
  const ranges = [...(sections.experience || []).join('\n').matchAll(RANGE)].map((m) => {
    const start = Number(m[3]) * 12 + (month(m[1], m[2]) ?? 0);
    // End months are inclusive. With years only, 2019 - 2021 counts as two years.
    const endMonth = month(m[4], m[5]);
    const end = m[7] ? today + 1 : Number(m[6]) * 12 + (endMonth === null ? 0 : endMonth + 1);
    return [start, Math.min(end, today + 1)];
  }).filter(([start, end]) => end > start).sort((a, b) => a[0] - b[0]);

  let months = 0;
  let reached = -Infinity;
  for (const [start, end] of ranges) {
    months += Math.max(0, end - Math.max(start, reached));
    reached = Math.max(reached, end);
  }
  if (months > 0) return Math.round(months / 1.2) / 10;
  const stated = text.match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)\b[^.\n]{0,30}\bexperience/i);
  return stated ? Number(stated[1]) : 0;
}
