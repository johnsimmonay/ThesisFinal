// LabelCheckServer/categories.js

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
    transFat: { max: 0           },
    totalCarb:{ min: 20          },
    sodium:   { min: 200         }
  }
];
