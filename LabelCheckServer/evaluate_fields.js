// evaluate_fields.js

const fs = require('fs');
const path = require('path');
const csv = require('csv-parse/sync');
const sharp = require('sharp');
const vision = require('@google-cloud/vision');
const stringSimilarity = require('string-similarity');

// Initialize client with your key
const client = new vision.ImageAnnotatorClient({
  keyFilename: path.join(__dirname, 'gcv_key.json')
});

// Call this function to get OCR text from an image buffer
async function getOCRTextFromGCV(buffer) {
  const [result] = await client.textDetection({ image: { content: buffer } });
  return result.fullTextAnnotation?.text || '';
}

// 1) Load ground truth CSV
const csvContent = fs.readFileSync(path.join(__dirname, 'ground_truth.csv'), 'utf8');
const records = csv.parse(csvContent, {
  columns: true,
  skip_empty_lines: true,
  trim: true,
  bom: true
});


/**
 *  Finds the line in the OCR text that best matches any of the given labels.
 *  Returns that line, or null if no good match.
 */
function findNutrientLineWithIndex(ocrText, labels) {
  const lines = ocrText.split('\n').map(l => l.trim()).filter(Boolean);
  let best = { line: null, rating: 0, index: -1 };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const { bestMatch } = stringSimilarity.findBestMatch(
      line.toLowerCase(),
      labels.map(l => l.toLowerCase())
    );

    if (bestMatch.rating > best.rating) {
      best = { line, rating: bestMatch.rating, index: i };
    }
  }

  return best.rating > 0.5 ? best : null;
}

function extractValueFromLines(lines, index, unit) {
  const currentLine = lines[index] || '';
  const nextLine = lines[index + 1] || '';

  const patterns = [
    new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}`, 'i'),     // number first (12g)
    new RegExp(`${unit}\\s*(\\d+(?:\\.\\d+)?)`, 'i'),     // unit first (g 12)
  ];

  // Try both patterns in current and next line
  for (const pattern of patterns) {
    let match = currentLine.match(pattern);
    if (match) return parseFloat(match[1]);

    match = nextLine.match(pattern);
    if (match) return parseFloat(match[1]);
  }

  // Fallback: if current line mentions unit, look for a number in next line
  if (currentLine.toLowerCase().includes(unit)) {
    const numMatch = nextLine.match(/(\d+(?:\.\d+)?)/);
    if (numMatch) return parseFloat(numMatch[1]);
  }

  return null;
}


(async () => {
  const totals = { total: 0, fullMatch: 0 };
  const fieldCorrect = { totalCarb: 0, satFat: 0, sodium: 0, transFat: 0 };

const processedDir = path.join(__dirname, 'processed');
if (!fs.existsSync(processedDir)) {
  fs.mkdirSync(processedDir);
}

  for (const row of records) {
    totals.total++;
    // 3) OCR preprocessing
    const imgPath = path.join(__dirname, 'images', row.filename);
    const buffer = await sharp(imgPath)
      .grayscale()           // makes text stand out from colored backgrounds
      .resize({              // slight upscale if resolution is low (< 600px)
        width: 1000,
        fit: sharp.fit.inside,
        withoutEnlargement: false
      })
      .toBuffer();

    const text = await getOCRTextFromGCV(buffer);

    await sharp(buffer).toFile(path.join(processedDir, row.filename));

    console.log(`\n--- OCR for ${row.filename} ---\n${text}\n--------------------------\n`);

    // 4) Extract nutrients
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    const carbMatch = findNutrientLineWithIndex(text, ['Total Carbohydrate', 'Total Carb']);
    const totalCarb = carbMatch ? extractValueFromLines(lines, carbMatch.index, 'g') : null;

    const fatMatch = findNutrientLineWithIndex(text, ['Saturated Fat', 'Sat Fat']);
    const satFat = fatMatch ? extractValueFromLines(lines, fatMatch.index, 'g') : null;

    const sodiumMatch = findNutrientLineWithIndex(text, ['Sodium']);
    const sodium = sodiumMatch ? extractValueFromLines(lines, sodiumMatch.index, 'mg') : null;

    const transMatch = findNutrientLineWithIndex(text, ['Trans Fat']);
    const transFat = transMatch ? extractValueFromLines(lines, transMatch.index, 'g') : null;

    const ocrVals = { totalCarb, satFat, sodium, transFat };

    // 5) Ground truth numbers (from CSV strings)
    const truth = {
      totalCarb: parseFloat(row.totalCarb),
      satFat:    parseFloat(row.satFat),
      sodium:    parseFloat(row.sodium),
      transFat:  parseFloat(row.transFat)
    };

    // 6) Compare
    let allMatch = true;
    for (const field of Object.keys(truth)) {
      if (ocrVals[field] === truth[field]) {
        fieldCorrect[field]++;
      } else {
        allMatch = false;
      }
    }
    if (allMatch) totals.fullMatch++;

    console.log(
      `${row.filename}: OCR=${JSON.stringify(ocrVals)}, GT=${JSON.stringify(truth)} → ${allMatch ? '✅' : '❌'}`
    );
  }

  // 7) Print results
  console.log('\n=== Field-Level Accuracy ===');
  for (const f of Object.keys(fieldCorrect)) {
    console.log(`${f}: ${fieldCorrect[f]}/${totals.total} = ${(fieldCorrect[f]/totals.total*100).toFixed(1)}%`);
  }
  console.log(
    `\nFull-record matches: ${totals.fullMatch}/${totals.total} = ${(totals.fullMatch/totals.total*100).toFixed(1)}%`
  );
})();