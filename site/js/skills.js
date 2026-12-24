/**
 * Dictionary-based skill extraction (a gazetteer), driven by site/data/skills.json.
 * It returns character positions so the page can highlight each match in the text.
 */

const EDGE_BEFORE = '(?<![A-Za-z0-9+#])';
const EDGE_AFTER = '(?![A-Za-z0-9+#]|\\.(?:com|org|net|io|my)\\b)'; // the last part ignores web addresses
const escape = (form) => form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]/g, '[\\s-]+');

export class SkillMatcher {
  /** @param {Record<string, string[]>} dictionary parsed site/data/skills.json */
  constructor(dictionary) {
    this.byForm = new Map(); // written form to {name, group}
    const forms = { any: [], exact: [], strict: [] };
    for (const [group, entries] of Object.entries(dictionary)) {
      if (group.startsWith('_')) continue;
      for (const entry of entries) {
        const aliases = entry.split('|');
        const skill = { name: aliases[0].replace(/^[=!]/, ''), group };
        for (const alias of aliases) {
          const mode = { '=': 'exact', '!': 'strict' }[alias[0]] ?? 'any';
          const form = mode === 'any' ? alias : alias.slice(1);
          forms[mode].push(form);
          this.byForm.set(mode === 'any' ? normalise(form) : form, skill);
        }
      }
    }
    // Longest first, so "SQL Server" wins over "SQL".
    const pattern = (list) => list.sort((a, b) => b.length - a.length).map(escape).join('|');
    this.anyCase = new RegExp(`${EDGE_BEFORE}(?:${pattern(forms.any)})${EDGE_AFTER}`, 'gi');
    this.exactCase = new RegExp(`${EDGE_BEFORE}(?:${pattern(forms.exact)})${EDGE_AFTER}`, 'g');
    // "R" counts in "Python, R, SQL" but not in "R&D" or "J. R. Tan".
    const list = pattern(forms.strict);
    this.strict = new RegExp(`(?<=[,;|/•(]\\s*)(?:${list})(?=\\s*(?:[,;|/)\\n]|$))|(?<=[:\\n]\\s*)(?:${list})(?=\\s*[,;|/])|(?<=[,;|]\\s*(?:[^.\\n,;|]{0,25}\\band\\s+)?)(?:${list})(?=\\s*(?:[.\\n]|$))`, 'g');
  }

  /** @returns {{start: number, end: number, name: string, group: string}[]} non-overlapping, in text order */
  find(text) {
    const matches = [];
    for (const regex of [this.anyCase, this.exactCase, this.strict]) {
      for (const match of text.matchAll(regex)) {
        const skill = this.byForm.get(match[0]) ?? this.byForm.get(normalise(match[0]));
        if (skill) matches.push({ start: match.index, end: match.index + match[0].length, ...skill });
      }
    }
    matches.sort((a, b) => a.start - b.start || b.end - a.end);
    let reached = 0;
    return matches.filter((match) => {
      if (match.start < reached) return false;
      reached = match.end;
      return true;
    });
  }

  /** Unique skills with how often each appears, most frequent first. */
  static summarise(matches) {
    const skills = new Map();
    for (const { name, group } of matches) {
      const skill = skills.get(name) ?? { name, group, count: 0 };
      skill.count += 1;
      skills.set(name, skill);
    }
    return [...skills.values()].sort((a, b) => b.count - a.count);
  }
}

function normalise(form) {
  return form.toLowerCase().replace(/[\s-]+/g, ' ');
}
