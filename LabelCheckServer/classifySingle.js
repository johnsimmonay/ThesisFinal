// LabelCheckServer/classifySingle.js

const categories = require('./categories');

// Returns the category name for one nutrient value
function classifySingleNutrient(value, nutrientKey) {
  for (const cat of categories) {
    const bounds = cat[nutrientKey];
    const passesMin = bounds.min == null || value >= bounds.min;
    const passesMax = bounds.max == null || value <= bounds.max;
    if (passesMin && passesMax) {
      return cat.name;
    }
  }
  return 'UNCLASSIFIED';
}

module.exports = classifySingleNutrient;
