/**
 * Runs the job-field model trained by training/train_model.py.
 * Same maths as scikit-learn: TF-IDF vector, linear scores, then softmax.
 */
import { ngrams, surfaceForms, tfidf, tokenize } from './nlp.js';

export class FieldClassifier {
  /** @param {object} model parsed site/data/model.json */
  constructor(model) {
    this.model = model;
    this.index = new Map(model.terms.map((term, i) => [term, i]));
    this.maxIdf = Math.max(...model.idf);
  }

  /** IDF of a term, or undefined if the model never saw it. */
  idf = (term) => this.model.idf[this.index.get(term)];

  /** IDF for similarity: an unseen word is rare, so it gets the largest weight. */
  idfOrRare = (term) => this.idf(term) ?? this.maxIdf;

  /**
   * @returns {{field: string, probability: number, evidence: string[]}[]}
   *   All fields, most likely first. evidence lists the terms that pushed the
   *   text most strongly towards that field.
   */
  predict(text) {
    const vector = tfidf(ngrams(tokenize(text)), this.idf);
    const readable = surfaceForms(text);
    const { classes, coef, intercept } = this.model;
    const scores = classes.map((_, c) => {
      let score = intercept[c];
      for (const [term, value] of vector) score += value * coef[c][this.index.get(term)];
      return score;
    });
    const top = Math.max(...scores); // subtracting the maximum avoids overflow
    const exps = scores.map((score) => Math.exp(score - top));
    const total = exps.reduce((a, b) => a + b, 0);
    return classes
      .map((field, c) => ({
        field,
        probability: exps[c] / total,
        evidence: [...vector]
          .map(([term, value]) => [term, value * coef[c][this.index.get(term)]])
          .filter(([, weight]) => weight > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([term]) => term.split(' ').map((stem) => readable.get(stem)).join(' ')),
      }))
      .sort((a, b) => b.probability - a.probability);
  }

  /** How many different model terms the text contains; few means a weak prediction. */
  knownTerms(text) {
    return new Set(tokenize(text).filter((token) => this.index.has(token))).size;
  }
}
