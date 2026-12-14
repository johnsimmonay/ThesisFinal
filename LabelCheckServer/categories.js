// LabelCheckServer/categories.js
//
// DepEd Order No. 13 s. 2017 nutrient thresholds, checked in order (first match wins).
// Bounds are inclusive. Because GREEN is checked first, a value equal to a GREEN `max`
// is GREEN; anything above it falls through to YELLOW, then RED.

module.exports = [
  {
    name: 'GREEN',
    satFat:   { max: 3    },
    transFat: { max: 0    },
    totalCarb:{ max: 10   },
    sodium:   { max: 120  }
  },
  {
    name: 'YELLOW',
    satFat:   { min: 3,  max: 5    },
    transFat: { max: 0             },
    totalCarb:{ min: 10, max: 20   },
    sodium:   { min: 120, max: 200 }
  },
  {
    name: 'RED',
    satFat:   { min: 5           },
    // Any trans fat above 0 g is RED (GREEN/YELLOW already caught exactly 0).
    transFat: { min: 0           },
    totalCarb:{ min: 20          },
    sodium:   { min: 200         }
  }
];
