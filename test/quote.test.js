'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateQuote } = require('../src/quote');

test('health quote for a 30 year old, 10 lakh cover, 20 year term', () => {
  const quote = calculateQuote({ plan: 'health', age: 30, coverage: 1000000, termYears: 20 });
  // 1,000,000 x 0.012 x 1.0 (age) x 1.10 (term) = 13,200
  assert.equal(quote.annualPremium, 13200);
  assert.equal(quote.monthlyPremium, 1100);
});

test('smokers pay more than non-smokers', () => {
  const base = { plan: 'life', age: 35, coverage: 5000000, termYears: 25 };
  const nonSmoker = calculateQuote({ ...base, smoker: false });
  const smoker = calculateQuote({ ...base, smoker: true });
  assert.ok(smoker.annualPremium > nonSmoker.annualPremium);
});

test('invalid input is rejected with a 400 error', () => {
  assert.throws(
    () => calculateQuote({ plan: 'travel', age: 12, coverage: 10, termYears: 0 }),
    (err) => err.statusCode === 400 && err.details.length === 4
  );
});
