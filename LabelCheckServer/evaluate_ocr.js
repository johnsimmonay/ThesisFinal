// LabelCheckServer/evaluate_ocr.js

const fs    = require('fs');
const path  = require('path');
const csv   = require('csv-parse/sync');
const sharp = require('sharp');
const vision = require('@google-cloud/vision');

// 1) Initialize GCV client with your service-account key
const client = new vision.ImageAnnotatorClient({
  keyFilename: path.join(__dirname, 'gcv_key.json'),
});

// 2) Load ground truth CSV
const csvContent = fs.readFileSync(
  path.join(__dirname, 'ground_truth.csv'),
  'utf8'
);
const records = csv.parse(csvContent, {
  columns: true, skip_empty_lines: true, trim: true, bom: true
});

// Debug output
console.log(`Total lines in CSV file: ${csvContent.split(/\r?\n/).length}`);
console.log(`Parsed ${records.length} record(s) from ground_truth.csv:`);
console.log(records.slice(0, 10).map(r => r.filename));

// 3) Levenshtein for CER/WER
function levenshteinDistance(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (b[i - 1] === a[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + 1
        );
      }
    }
  }
  return dp[n][m];
}

function cer(gt, ocr) {
  if (!gt.length) return NaN;
  return levenshteinDistance(gt, ocr) / gt.length;
}

function wer(gt, ocr) {
  const gtWords  = gt.split(/\s+/);
  const ocrWords = ocr.split(/\s+/);
  if (!gtWords.length) return NaN;
  return levenshteinDistance(
    gtWords.join(' '), ocrWords.join(' ')
  ) / gtWords.length;
}

(async () => {
  const results = [];

  for (const row of records.filter(r => r.filename && r.filename.trim())) {
    const imgPath = path.join(__dirname, 'images', row.filename.trim());

    // 4) Light preprocessing: grayscale + optional resize
    const imgBuf = await sharp(imgPath)
      .grayscale()
      .resize({ width: 1000, fit: sharp.fit.inside, withoutEnlargement: false })
      .toBuffer();

    // 5) Call GCV for text detection
    const [visionResult] = await client.textDetection({ image: { content: imgBuf } });
    const ocrText = visionResult.fullTextAnnotation?.text || '';

    const gtText = row.ground_truth_text;

    // 6) Compute CER & WER
    const imageCER = cer(gtText, ocrText);
    const imageWER = wer(gtText, ocrText);

    results.push({
      filename: row.filename,
      CER: imageCER.toFixed(3),
      WER: imageWER.toFixed(3),
    });

    console.log(`${row.filename}: CER=${imageCER.toFixed(3)}, WER=${imageWER.toFixed(3)}`);
  }

  // 7) Summary statistics
  const cers = results.map(r => parseFloat(r.CER)).filter(v => !isNaN(v));
  const wers = results.map(r => parseFloat(r.WER)).filter(v => !isNaN(v));
  const mean   = arr => arr.reduce((a,b) => a+b,0)/arr.length;
  const median = arr => {
    const s = arr.slice().sort((a,b)=>a-b);
    const m = Math.floor(s.length/2);
    return s.length % 2 === 0 ? (s[m-1]+s[m])/2 : s[m];
  };

  console.log('\n=== Summary for GCV OCR ===');
  console.log(`Mean CER:   ${mean(cers).toFixed(3)}`);
  console.log(`Median CER: ${median(cers).toFixed(3)}`);
  console.log(`Mean WER:   ${mean(wers).toFixed(3)}`);
  console.log(`Median WER: ${median(wers).toFixed(3)}`);

  // 8) Write detailed CSV
  const outCsv = [
    ['filename','CER','WER'],
    ...results.map(r => [r.filename, r.CER, r.WER])
  ].map(r => r.join(',')).join('\n');
  fs.writeFileSync(path.join(__dirname, 'ocr_metrics_gcv.csv'), outCsv);
  console.log('\nDetailed metrics saved to ocr_metrics_gcv.csv');
})();
