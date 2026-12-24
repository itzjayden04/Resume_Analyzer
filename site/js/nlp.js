/**
 * Core NLP: tokenising, sentence units, TF-IDF vectors, cosine similarity, TextRank.
 *
 * tokenize() and stem() must match training/text_features.py exactly, because the
 * trained model's vocabulary was built with that file. tests/parity.test.js checks it.
 */

const STOPWORDS = new Set(`
a about above after again all also am an and any are as at be because been before being below between both but
by can could did do does doing down during each few for from further had has have having he her here hers him
his how i if in into is it its just me more most my no nor not now of off on once only or other our ours out
over own same she should so some such than that the their theirs them then there these they this those through
to too under until up very was we were what when where which while who whom why will with would you your yours
`.trim().split(/\s+/));

/** Strip common English suffixes so "audited", "auditing" and "audits" meet. */
export function stem(word) {
  if (/[+#]/.test(word) || word.length < 5) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  for (const suffix of ['ing', 'ed', 'es', 's']) {
    if (word.endsWith(suffix) && !word.endsWith('ss') && word.length - suffix.length >= 3) {
      word = word.slice(0, -suffix.length);
      break;
    }
  }
  return word.endsWith('e') ? word.slice(0, -1) : word;
}

/** Lower-case, split into words, remove stop words, stem. */
export function tokenize(text) {
  return (text.toLowerCase().match(/[a-z][a-z0-9+#]+/g) || [])
    .filter((word) => !STOPWORDS.has(word))
    .map(stem);
}

/** Map each stem back to the first full word that produced it, for display. */
export function surfaceForms(text) {
  const forms = new Map();
  for (const word of text.toLowerCase().match(/[a-z][a-z0-9+#]+/g) || []) {
    if (!forms.has(stem(word))) forms.set(stem(word), word);
  }
  return forms;
}

/** Tokens plus adjacent pairs, matching ngram_range=(1, 2) in training. */
export function ngrams(tokens) {
  return tokens.concat(tokens.slice(1).map((token, i) => `${tokens[i]} ${token}`));
}

/**
 * L2-normalised TF-IDF vector as a Map of term to weight.
 * Term frequency is dampened with 1 + ln(tf). idf(term) returns a weight, or
 * undefined to leave the term out.
 */
export function tfidf(terms, idf) {
  const vector = new Map();
  for (const term of terms) vector.set(term, (vector.get(term) || 0) + 1);
  let sumOfSquares = 0;
  for (const [term, count] of vector) {
    const weight = idf(term);
    if (weight === undefined) {
      vector.delete(term);
      continue;
    }
    const value = (1 + Math.log(count)) * weight;
    vector.set(term, value);
    sumOfSquares += value * value;
  }
  const length = Math.sqrt(sumOfSquares) || 1;
  for (const [term, value] of vector) vector.set(term, value / length);
  return vector;
}

/** Cosine similarity of two normalised vectors: 0 (unrelated) to 1 (identical). */
export function cosine(a, b) {
  if (a.size > b.size) [a, b] = [b, a];
  let dot = 0;
  for (const [term, value] of a) dot += value * (b.get(term) || 0);
  return dot;
}

export const BULLET = /^\s*(?:[•●▪■◦‣∙·*–—\uf0b7\uf0a7]|-(?=\s)|o(?=\s)|\d{1,2}[.)](?=\s))\s*/;

/**
 * Turn resume lines into sentence-like units.
 * Resumes use bullets more than full sentences, and PDFs wrap one bullet over
 * several lines, so wrapped lines are joined before splitting on full stops.
 */
export function toUnits(lines) {
  const joined = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      joined.push(null); // blank line: never join across it
      continue;
    }
    const bullet = BULLET.test(line);
    const text = line.replace(BULLET, '').trim();
    const previous = joined[joined.length - 1];
    const continues = previous && !bullet && !/[.!?:]$/.test(previous.text)
      && (/^[a-z(&]/.test(text) || /(?:,|\b(?:and|or|of|the|to|for|with|in|a|by|on))$/i.test(previous.text));
    if (continues) previous.text += ` ${text}`;
    else if (text) joined.push({ text, bullet });
  }
  return joined.filter(Boolean).flatMap(({ text, bullet }) =>
    text.split(/(?<=[a-z0-9)%][.!?])\s+(?=[A-Z])/).map((part) => ({ text: part.trim(), bullet })));
}

/**
 * TextRank (Mihalcea & Tarau, 2004): sentences are graph nodes, edges are TF-IDF
 * cosine similarity, and PageRank finds the most central sentences.
 * Returns one score per vector.
 */
export function textRank(vectors, damping = 0.85, iterations = 40) {
  const n = vectors.length;
  const edges = vectors.map((a, i) => vectors.map((b, j) => (i === j ? 0 : cosine(a, b))));
  const totals = edges.map((row) => row.reduce((sum, value) => sum + value, 0));
  let ranks = new Array(n).fill(1 / n);
  for (let step = 0; step < iterations; step += 1) {
    ranks = ranks.map((_, i) => {
      let incoming = 0;
      for (let j = 0; j < n; j += 1) if (totals[j] > 0) incoming += (edges[j][i] / totals[j]) * ranks[j];
      return (1 - damping) / n + damping * incoming;
    });
  }
  return ranks;
}
