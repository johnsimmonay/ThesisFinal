// Generates the sample nutrition labels bundled with the app ("Try a sample label"),
// so demo visitors can scan something without a real product at hand.
//
//   node scripts/make-sample-labels.js
//
// Output: ../LabelCheckMobile/assets/samples/{green,yellow,red}.png

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const OUT_DIR = path.join(__dirname, '..', '..', 'LabelCheckMobile', 'assets', 'samples');

const SAMPLES = {
  green: { servingSize: '1 pack (25g)', calories: 90, totalFat: 2, satFat: 1, transFat: 0, sodium: 95, totalCarb: 8, fiber: 1, sugars: 3, protein: 2 },
  yellow: { servingSize: '1 pack (30g)', calories: 140, totalFat: 6, satFat: 4, transFat: 0, sodium: 160, totalCarb: 16, fiber: 1, sugars: 7, protein: 2 },
  red: { servingSize: '1 bar (40g)', calories: 210, totalFat: 11, satFat: 7, transFat: 0.5, sodium: 240, totalCarb: 27, fiber: 1, sugars: 18, protein: 3 },
};

function labelSvg(v) {
  const W = 800;
  const rows = [
    { label: 'Total Fat', value: `${v.totalFat}g`, bold: true },
    { label: 'Saturated Fat', value: `${v.satFat}g`, indent: true },
    { label: 'Trans Fat', value: `${v.transFat}g`, indent: true },
    { label: 'Sodium', value: `${v.sodium}mg`, bold: true },
    { label: 'Total Carbohydrate', value: `${v.totalCarb}g`, bold: true },
    { label: 'Dietary Fiber', value: `${v.fiber}g`, indent: true },
    { label: 'Total Sugars', value: `${v.sugars}g`, indent: true },
    { label: 'Protein', value: `${v.protein}g`, bold: true },
  ];
  const font = "font-family=\"DejaVu Sans, Arial, Helvetica, sans-serif\"";
  let y = 300;
  const rowSvg = rows
    .map((r) => {
      y += 62;
      const x = r.indent ? 80 : 40;
      const weight = r.bold ? 'bold' : 'normal';
      return `
        <line x1="40" y1="${y - 44}" x2="${W - 40}" y2="${y - 44}" stroke="#000" stroke-width="2"/>
        <text x="${x}" y="${y}" ${font} font-size="34" font-weight="${weight}">${r.label} ${r.value}</text>`;
    })
    .join('');
  const H = y + 60;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="100%" height="100%" fill="#fff"/>
    <rect x="20" y="20" width="${W - 40}" height="${H - 40}" fill="none" stroke="#000" stroke-width="4"/>
    <text x="40" y="100" ${font} font-size="64" font-weight="bold">Nutrition Facts</text>
    <text x="40" y="160" ${font} font-size="32">Serving size ${v.servingSize}</text>
    <rect x="40" y="185" width="${W - 80}" height="14" fill="#000"/>
    <text x="40" y="260" ${font} font-size="44" font-weight="bold">Calories ${v.calories}</text>
    <rect x="40" y="285" width="${W - 80}" height="8" fill="#000"/>
    ${rowSvg}
  </svg>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, values] of Object.entries(SAMPLES)) {
    const file = path.join(OUT_DIR, `${name}.png`);
    await sharp(Buffer.from(labelSvg(values))).png().toFile(file);
    console.log('wrote', path.relative(process.cwd(), file));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
