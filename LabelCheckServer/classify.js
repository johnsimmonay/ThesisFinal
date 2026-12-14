// LabelCheckServer/classify.js
// Single source of truth for nutrient classification.

const categories = require('./categories');

const NUTRIENTS = ['totalCarb', 'sodium', 'satFat', 'transFat'];
const UNITS = { totalCarb: 'g', sodium: 'mg', satFat: 'g', transFat: 'g' };
const SEVERITY = { UNKNOWN: 0, UNCLASSIFIED: 0, GREEN: 1, YELLOW: 2, RED: 3 };

function isMissing(value) {
  return value === null || value === undefined || value === '' || Number.isNaN(Number(value));
}

// Returns GREEN / YELLOW / RED for one nutrient value, or UNKNOWN when the value is missing.
function classifySingleNutrient(value, nutrientKey) {
  if (isMissing(value)) return 'UNKNOWN';
  const num = Number(value);
  for (const cat of categories) {
    const bounds = cat[nutrientKey];
    const passesMin = bounds.min == null || num >= bounds.min;
    const passesMax = bounds.max == null || num <= bounds.max;
    if (passesMin && passesMax) return cat.name;
  }
  return 'UNCLASSIFIED';
}

// Overall category = the worst individual category among the nutrients that were read.
function classifyOverall(values) {
  const individual = {};
  for (const key of NUTRIENTS) {
    individual[key] = classifySingleNutrient(values[key], key);
  }
  const overall = Object.values(individual).reduce(
    (worst, current) => (SEVERITY[current] > SEVERITY[worst] ? current : worst),
    'UNKNOWN'
  );
  return { individual, overall };
}

// Upper limits per category, for showing "limit ≤ X" next to each value in the app.
function getThresholds() {
  const green = categories.find((c) => c.name === 'GREEN');
  const yellow = categories.find((c) => c.name === 'YELLOW');
  const out = {};
  for (const key of NUTRIENTS) {
    out[key] = { unit: UNITS[key], greenMax: green[key].max, yellowMax: yellow[key].max };
  }
  return out;
}

module.exports = { NUTRIENTS, classifySingleNutrient, classifyOverall, getThresholds };
