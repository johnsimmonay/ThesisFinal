// Run with: npm test   (uses Node's built-in test runner, no extra dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const { classifySingleNutrient, classifyOverall, getThresholds } = require('../classify');

test('boundary values follow DepEd thresholds', () => {
  assert.equal(classifySingleNutrient(3, 'satFat'), 'GREEN');
  assert.equal(classifySingleNutrient(3.1, 'satFat'), 'YELLOW');
  assert.equal(classifySingleNutrient(5, 'satFat'), 'YELLOW');
  assert.equal(classifySingleNutrient(5.1, 'satFat'), 'RED');
  assert.equal(classifySingleNutrient(120, 'sodium'), 'GREEN');
  assert.equal(classifySingleNutrient(200, 'sodium'), 'YELLOW');
  assert.equal(classifySingleNutrient(201, 'sodium'), 'RED');
  assert.equal(classifySingleNutrient(10, 'totalCarb'), 'GREEN');
  assert.equal(classifySingleNutrient(20, 'totalCarb'), 'YELLOW');
  assert.equal(classifySingleNutrient(20.5, 'totalCarb'), 'RED');
});

test('any trans fat above 0 g is RED', () => {
  assert.equal(classifySingleNutrient(0, 'transFat'), 'GREEN');
  assert.equal(classifySingleNutrient(0.5, 'transFat'), 'RED');
  assert.equal(classifySingleNutrient(2, 'transFat'), 'RED');
});

test('missing values are UNKNOWN and do not count toward the overall category', () => {
  assert.equal(classifySingleNutrient(null, 'sodium'), 'UNKNOWN');
  assert.equal(classifySingleNutrient(undefined, 'sodium'), 'UNKNOWN');
  const { overall, individual } = classifyOverall({ totalCarb: 15, sodium: null, satFat: 1, transFat: 0 });
  assert.equal(individual.sodium, 'UNKNOWN');
  assert.equal(overall, 'YELLOW');
  assert.equal(classifyOverall({}).overall, 'UNKNOWN');
});

test('overall category is the worst nutrient', () => {
  assert.equal(classifyOverall({ totalCarb: 8, sodium: 95, satFat: 1, transFat: 0 }).overall, 'GREEN');
  assert.equal(classifyOverall({ totalCarb: 8, sodium: 450, satFat: 1, transFat: 0 }).overall, 'RED');
  assert.equal(classifyOverall({ totalCarb: 8, sodium: 95, satFat: 1, transFat: 0.2 }).overall, 'RED');
});

test('thresholds expose the limits shown in the app', () => {
  assert.deepEqual(getThresholds().sodium, { unit: 'mg', greenMax: 120, yellowMax: 200 });
});
