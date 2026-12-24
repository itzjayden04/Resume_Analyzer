/** The browser must compute what scikit-learn computed. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { FieldClassifier } from '../site/js/classifier.js';
import { tokenize } from '../site/js/nlp.js';
import { json } from './helpers.js';

test('tokens and probabilities equal the Python model', () => {
  const model = json('site/data/model.json');
  const classifier = new FieldClassifier(model);
  for (const { text, tokens, probabilities } of json('tests/fixtures/parity.json')) {
    assert.deepEqual(tokenize(text), tokens);
    for (const { field, probability } of classifier.predict(text)) {
      const expected = probabilities[model.classes.indexOf(field)];
      assert.ok(Math.abs(probability - expected) < 1e-3, `${field}: ${probability} vs ${expected}`);
    }
  }
});
