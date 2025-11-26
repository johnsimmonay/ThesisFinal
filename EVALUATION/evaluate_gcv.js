// Evaluation script for GCV OCR with resize (1000px) + deskew + grayscale preprocessing
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const vision = require('@google-cloud/vision');
const stringSimilarity = require('string-similarity');

// CSV parsing function
function parseCSV(content) {
  const lines = content.trim().split('\n');
  if (lines.length === 0) return [];
  
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const records = [];
  
  for (let i = 1; i < lines.length; i++) {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let j = 0; j < lines[i].length; j++) {
      const char = lines[i][j];
      if (char === '"') {
        if (inQuotes && lines[i][j + 1] === '"') {
          current += '"';
          j++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    const record = {};
    headers.forEach((header, idx) => {
      record[header] = values[idx] || '';
    });
    records.push(record);
  }
  
  return records;
}

// Initialize Google Cloud Vision client
let gcvClient;
try {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    const credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
    gcvClient = new vision.ImageAnnotatorClient({
      credentials: credentials,
      projectId: credentials.project_id
    });
  } else if (process.env.GCV_KEY_FILE) {
    gcvClient = new vision.ImageAnnotatorClient({
      keyFilename: process.env.GCV_KEY_FILE,
    });
  } else {
    gcvClient = new vision.ImageAnnotatorClient({
      keyFilename: path.join(__dirname, '..', 'gcv_key.json'),
    });
  }
  console.log('Google Cloud Vision client initialized');
} catch (error) {
  console.error('Failed to initialize Google Cloud Vision client:', error.message);
  process.exit(1);
}

// ────────────────────────────────────────────────────────────────────
// Enhanced extraction helpers (adopted from server logic)
// ────────────────────────────────────────────────────────────────────

function findLineIdx(lines, labels) {
  let best = { idx: -1, rating: 0 };
  
  for (let i = 0; i < lines.length; i++) {
    const lineLower = lines[i].toLowerCase();
    
    // Priority 1: direct substring match
    for (const label of labels) {
      if (lineLower.includes(label.toLowerCase())) {
        return i;
      }
    }
    
    // Priority 2: fuzzy fallback
    const { bestMatch } = stringSimilarity.findBestMatch(
      lineLower,
      labels.map(l => l.toLowerCase())
    );
    if (bestMatch.rating > best.rating) {
      best = { idx: i, rating: bestMatch.rating };
    }
  }
  
  // Lower threshold (0.4) for better recall
  return best.rating > 0.4 ? best.idx : -1;
}

function extract(lines, idx, unit) {
  if (idx < 0) return null;
  
  // Pattern 1: same-line columnar formats ("Sodium | 150 | mg")
  const sameLine = lines[idx].match(/(\d+(?:\.\d+)?)\s*(?:mg|g)/i);
  if (sameLine) {
    return parseFloat(sameLine[1]);
  }
  
  // Pattern 2/3: number before unit, unit before number
  const patNumFirst  = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}`, 'i');
  const patUnitFirst = new RegExp(`${unit}\\s*(\\d+(?:\\.\\d+)?)`, 'i');
  
  for (const pat of [patNumFirst, patUnitFirst]) {
    let m = lines[idx].match(pat);
    if (m) return parseFloat(m[1]);
    
    if (lines[idx + 1]) {
      m = lines[idx + 1].match(pat);
      if (m) return parseFloat(m[1]);
    }
  }
  
  // Pattern 4: unit on label line, number on next line
  if (lines[idx].toLowerCase().includes(unit)) {
    const m = lines[idx + 1]?.match(/(\d+(?:\.\d+)?)/);
    if (m) return parseFloat(m[1]);
  }
  
  return null;
}

function extractByProximity(labelTexts, textAnnotations, unit) {
  if (!textAnnotations || textAnnotations.length === 0) return null;
  
  let labelAnnotation = null;
  for (const labelText of labelTexts) {
    labelAnnotation = textAnnotations.find(ann =>
      ann.description && ann.description.toLowerCase().includes(labelText.toLowerCase())
    );
    if (labelAnnotation) break;
  }
  if (!labelAnnotation || !labelAnnotation.boundingPoly) return null;
  
  const labelBox = labelAnnotation.boundingPoly.vertices;
  if (!labelBox || labelBox.length < 3) return null;
  
  const labelY = (labelBox[0].y + labelBox[2].y) / 2;
  const labelRight = labelBox[1].x;
  
  for (const ann of textAnnotations) {
    if (!ann.boundingPoly || !ann.boundingPoly.vertices) continue;
    const box = ann.boundingPoly.vertices;
    if (box.length < 3) continue;
    
    const annY = (box[0].y + box[2].y) / 2;
    const annLeft = box[0].x;
    
    if (Math.abs(annY - labelY) < 20 && annLeft > labelRight) {
      const match = ann.description.match(/(\d+(?:\.\d+)?)/);
      if (match) {
        const value = parseFloat(match[1]);
        if (value >= 0 && value <= 10000) {
          return value;
        }
      }
    }
  }
  
  return null;
}

function extractAggressive(lines, idx) {
  if (idx < 0) return null;
  
  for (let offset = 0; offset <= 3; offset++) {
    const line = lines[idx + offset];
    if (!line) continue;
    
    const match = line.match(/(\d+(?:\.\d+)?)/);
    if (match) {
      const value = parseFloat(match[1]);
      if (value >= 0 && value <= 10000) {
        return value;
      }
    }
  }
  
  return null;
}

function validateAndCorrect(nutrient, value) {
  if (value === null) return null;
  
  const ranges = {
    totalCarb: { min: 0, max: 300, unit: 'g' },
    sodium:    { min: 0, max: 5000, unit: 'mg' },
    satFat:    { min: 0, max: 100, unit: 'g' },
    transFat:  { min: 0, max: 20, unit: 'g' }
  };
  
  const range = ranges[nutrient];
  if (!range) return value;
  
  if (value >= range.min && value <= range.max) {
    return value;
  }
  
  console.warn(`${nutrient} value ${value}${range.unit} is outside expected range [${range.min}-${range.max}]`);
  
  if (value < range.min && value * 10 >= range.min && value * 10 <= range.max) {
    console.log(`Auto-correcting ${nutrient}: ${value} → ${value * 10}`);
    return value * 10;
  }
  
  if (value < range.min && value * 100 >= range.min && value * 100 <= range.max) {
    console.log(`Auto-correcting ${nutrient}: ${value} → ${value * 100}`);
    return value * 100;
  }
  
  if (value > range.max) {
    console.warn(`${nutrient} value ${value} exceeds maximum, treating as null`);
    return null;
  }
  
  return value;
}

function extractNutrient(nutrientName, labels, lines, textAnnotations, unit) {
  const idx = findLineIdx(lines, labels);
  let value = extract(lines, idx, unit);
  
  if (value !== null) {
    console.log(`✓ ${nutrientName} extracted (line-based): ${value}${unit}`);
    return validateAndCorrect(nutrientName, value);
  }
  
  value = extractByProximity(labels, textAnnotations, unit);
  if (value !== null) {
    console.log(`✓ ${nutrientName} extracted (spatial): ${value}${unit}`);
    return validateAndCorrect(nutrientName, value);
  }
  
  value = extractAggressive(lines, idx);
  if (value !== null) {
    console.log(`⚠ ${nutrientName} extracted (aggressive fallback): ${value}${unit}`);
    return validateAndCorrect(nutrientName, value);
  }
  
  console.log(`✗ ${nutrientName} extraction failed`);
  return null;
}

// Calculate Character Error Rate (CER)
function calculateCER(reference, hypothesis) {
  if (!reference && !hypothesis) return 0;
  if (!reference) return 1;
  if (!hypothesis) return 1;
  
  const ref = reference.toLowerCase().replace(/\s+/g, '');
  const hyp = hypothesis.toLowerCase().replace(/\s+/g, '');
  
  if (ref.length === 0) return hyp.length === 0 ? 0 : 1;
  
  // Levenshtein distance
  const matrix = [];
  for (let i = 0; i <= hyp.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= ref.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= hyp.length; i++) {
    for (let j = 1; j <= ref.length; j++) {
      if (hyp[i - 1] === ref[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,     // deletion
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j - 1] + 1  // substitution
        );
      }
    }
  }
  
  const distance = matrix[hyp.length][ref.length];
  return distance / ref.length;
}

// Calculate Word Error Rate (WER)
// Standard formula: WER = (S + D + I) / N where:
// S = substitutions, D = deletions, I = insertions, N = reference word count
function calculateWER(reference, hypothesis) {
  if (!reference && !hypothesis) return 0;
  if (!reference) return 1;
  if (!hypothesis) return 1;
  
  const refWords = reference.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  const hypWords = hypothesis.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  
  if (refWords.length === 0) return hypWords.length === 0 ? 0 : 1;
  
  // Levenshtein distance on words (dynamic programming)
  // Matrix dimensions: [hypWords.length + 1][refWords.length + 1]
  const matrix = [];
  
  // Initialize first row (all insertions from empty reference)
  for (let i = 0; i <= hypWords.length; i++) {
    matrix[i] = [i];
  }
  
  // Initialize first column (all deletions from empty hypothesis)
  for (let j = 0; j <= refWords.length; j++) {
    matrix[0][j] = j;
  }
  
  // Fill the matrix
  for (let i = 1; i <= hypWords.length; i++) {
    for (let j = 1; j <= refWords.length; j++) {
      if (hypWords[i - 1] === refWords[j - 1]) {
        // Words match - no error
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        // Words don't match - take minimum of:
        // - deletion: matrix[i-1][j] + 1 (remove word from hypothesis)
        // - insertion: matrix[i][j-1] + 1 (add word to hypothesis)
        // - substitution: matrix[i-1][j-1] + 1 (replace word)
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,      // deletion
          matrix[i][j - 1] + 1,      // insertion
          matrix[i - 1][j - 1] + 1   // substitution
        );
      }
    }
  }
  
  // Final distance is the minimum edit distance
  const distance = matrix[hypWords.length][refWords.length];
  
  // WER = (S + D + I) / N
  // Note: When comparing short reference to long hypothesis, WER can appear
  // lower than CER if reference words are found in hypothesis, even with many extra words
  const wer = distance / refWords.length;
  
  return wer;
}

// Calculate field-level accuracy (exact match)
function fieldAccuracy(predicted, groundTruth, tolerance = 0.01) {
  if (predicted === null && groundTruth === null) return 1;
  if (predicted === null || groundTruth === null) return 0;
  return Math.abs(predicted - groundTruth) <= tolerance ? 1 : 0;
}

// Calculate Precision, Recall, F1 for a field
function calculateFieldMetrics(predictions, groundTruths, fieldName, tolerance = 0.01) {
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  
  for (let i = 0; i < predictions.length; i++) {
    const pred = predictions[i][fieldName];
    const gt = groundTruths[i][fieldName];
    
    const predExists = pred !== null && pred !== undefined && !isNaN(pred);
    const gtExists = gt !== null && gt !== undefined && !isNaN(gt) && gt !== '';
    
    if (predExists && gtExists) {
      if (Math.abs(pred - gt) <= tolerance) {
        truePositives++;
      } else {
        falsePositives++;
        falseNegatives++;
      }
    } else if (predExists && !gtExists) {
      falsePositives++;
    } else if (!predExists && gtExists) {
      falseNegatives++;
    }
    // Both missing: true negative (not counted in precision/recall)
  }
  
  const precision = (truePositives + falsePositives) > 0 
    ? truePositives / (truePositives + falsePositives) 
    : 0;
  const recall = (truePositives + falseNegatives) > 0 
    ? truePositives / (truePositives + falseNegatives) 
    : 0;
  const f1 = (precision + recall) > 0 
    ? 2 * (precision * recall) / (precision + recall) 
    : 0;
  
  return { precision, recall, f1 };
}


// Preprocessing: Resize (1000px) -> Grayscale
async function preprocessImage(imageBuffer) {
  // Step 1: Resize to 1000px width (maintaining aspect ratio)
  const resizedBuffer = await sharp(imageBuffer)
    .resize({ 
      width: 1000, 
      fit: sharp.fit.inside
    })
    .toBuffer();
  // Step 2: Convert to grayscale for OCR
  const grayscaleBuffer = await sharp(resizedBuffer)
    .grayscale()
    .toBuffer();
  return grayscaleBuffer;
}

// Process a single image
async function processImage(imagePath) {
  const startTime = Date.now();
  
  try {
    // Read image
    const imageBuffer = fs.readFileSync(imagePath);
    
    // Preprocessing: resize + grayscale + median/sharpen
    const buffer = await preprocessImage(imageBuffer);
    
    // Perform OCR
    const [result] = await gcvClient.textDetection({ image: { content: buffer } });
    const text = result.fullTextAnnotation?.text || '';
    const textAnnotations = result.textAnnotations || [];
    
    const processingTime = Date.now() - startTime;
    
    // Extract nutrition values using enhanced logic
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    
    const totalCarb = extractNutrient(
      'totalCarb',
      ['total carbohydrate', 'total carb', 'carbohydrates', 'carbs'],
      lines,
      textAnnotations,
      'g'
    );
    
    const sodium = extractNutrient(
      'sodium',
      ['sodium'],
      lines,
      textAnnotations,
      'mg'
    );
    
    const satFat = extractNutrient(
      'satFat',
      ['saturated fat', 'sat fat', 'sat. fat', 'saturated fatty acids', 'saturated fatty acid'],
      lines,
      textAnnotations,
      'g'
    );
    
    const transFat = extractNutrient(
      'transFat',
      ['trans fat', 'trans fatty acids', 'trans fatty acid', 'trans-fat'],
      lines,
      textAnnotations,
      'g'
    );
    
    return {
      text,
      totalCarb,
      sodium,
      satFat,
      transFat,
      processingTime
    };
  } catch (error) {
    console.error(`Error processing ${imagePath}:`, error.message);
    return {
      text: '',
      totalCarb: null,
      sodium: null,
      satFat: null,
      transFat: null,
      processingTime: Date.now() - startTime,
      error: error.message
    };
  }
}

// Main evaluation function
async function evaluate() {
  console.log('Starting GCV OCR evaluation...');
  console.log('Preprocessing steps: Resize (1000px) -> Grayscale');
  
  // Read ground truth
  const groundTruthPath = path.join(__dirname, 'ground_truth.csv');
  const groundTruthContent = fs.readFileSync(groundTruthPath, 'utf-8');
  const groundTruthRecords = parseCSV(groundTruthContent);
  
  const datasetPath = path.join(__dirname, 'dataset');
  const results = [];
  
  // Process each image
  for (let i = 0; i < groundTruthRecords.length; i++) {
    const record = groundTruthRecords[i];
    const filename = record.filename;
    const imagePath = path.join(datasetPath, filename);
    
    if (!fs.existsSync(imagePath)) {
      console.warn(`Image not found: ${filename}`);
      continue;
    }
    
    console.log(`Processing ${i + 1}/${groundTruthRecords.length}: ${filename}`);
    
    const ocrResult = await processImage(imagePath);
    
    // Parse ground truth values
    const gtTotalCarb = record.totalCarb && record.totalCarb !== '' ? parseFloat(record.totalCarb) : null;
    const gtSatFat = record.satFat && record.satFat !== '' ? parseFloat(record.satFat) : null;
    const gtSodium = record.sodium && record.sodium !== '' ? parseFloat(record.sodium) : null;
    const gtTransFat = record.transFat && record.transFat !== '' ? parseFloat(record.transFat) : null;
    
    // Calculate metrics
    const cer = calculateCER(record.ground_truth_text, ocrResult.text);
    const wer = calculateWER(record.ground_truth_text, ocrResult.text);
    
    const totalCarbAcc = fieldAccuracy(ocrResult.totalCarb, gtTotalCarb);
    const satFatAcc = fieldAccuracy(ocrResult.satFat, gtSatFat);
    const sodiumAcc = fieldAccuracy(ocrResult.sodium, gtSodium);
    const transFatAcc = fieldAccuracy(ocrResult.transFat, gtTransFat);
    
    const result = {
      filename,
      cer,
      wer,
      totalCarb_accuracy: totalCarbAcc,
      satFat_accuracy: satFatAcc,
      sodium_accuracy: sodiumAcc,
      transFat_accuracy: transFatAcc,
      totalCarb_predicted: ocrResult.totalCarb,
      satFat_predicted: ocrResult.satFat,
      sodium_predicted: ocrResult.sodium,
      transFat_predicted: ocrResult.transFat,
      totalCarb_groundTruth: gtTotalCarb,
      satFat_groundTruth: gtSatFat,
      sodium_groundTruth: gtSodium,
      transFat_groundTruth: gtTransFat,
      processingTime_ms: ocrResult.processingTime,
      error: ocrResult.error || ''
    };
    
    results.push(result);
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // Calculate Precision, Recall, F1 for each field (aggregate metrics)
  const fields = ['totalCarb', 'satFat', 'sodium', 'transFat'];
  const fieldMetrics = {};
  
  for (const field of fields) {
    const predictions = results.map(r => ({ [field]: r[`${field}_predicted`] }));
    const groundTruths = results.map(r => ({ [field]: r[`${field}_groundTruth`] }));
    fieldMetrics[field] = calculateFieldMetrics(predictions, groundTruths, field);
  }
  
  // Save detailed results (enhanced preprocessing version)
  const detailedResultsPath = path.join(__dirname, 'gcv_enhanced_evaluation_detailed.csv');
  const detailedHeaders = [
    'filename', 'cer', 'wer',
    'totalCarb_accuracy', 'satFat_accuracy', 'sodium_accuracy', 'transFat_accuracy',
    'totalCarb_predicted', 'satFat_predicted', 'sodium_predicted', 'transFat_predicted',
    'totalCarb_groundTruth', 'satFat_groundTruth', 'sodium_groundTruth', 'transFat_groundTruth',
    'processingTime_ms', 'error'
  ];
  
  let detailedCsv = detailedHeaders.join(',') + '\n';
  for (const result of results) {
    const row = detailedHeaders.map(h => {
      const val = result[h];
      if (val === null || val === undefined) return '';
      if (typeof val === 'number') return val.toString();
      return `"${val.toString().replace(/"/g, '""')}"`;
    });
    detailedCsv += row.join(',') + '\n';
  }
  fs.writeFileSync(detailedResultsPath, detailedCsv);
  console.log(`\nDetailed results saved to: ${detailedResultsPath}`);
  
  // Calculate averages
  const avgCER = results.reduce((sum, r) => sum + r.cer, 0) / results.length;
  const avgWER = results.reduce((sum, r) => sum + r.wer, 0) / results.length;
  const avgTotalCarbAcc = results.reduce((sum, r) => sum + r.totalCarb_accuracy, 0) / results.length;
  const avgSatFatAcc = results.reduce((sum, r) => sum + r.satFat_accuracy, 0) / results.length;
  const avgSodiumAcc = results.reduce((sum, r) => sum + r.sodium_accuracy, 0) / results.length;
  const avgTransFatAcc = results.reduce((sum, r) => sum + r.transFat_accuracy, 0) / results.length;
  const avgProcessingTime = results.reduce((sum, r) => sum + r.processingTime_ms, 0) / results.length;
  
  // Save averages (enhanced preprocessing version)
  const averagesPath = path.join(__dirname, 'gcv_enhanced_evaluation_averages.csv');
  const averages = {
    metric: [
      'CER (Character Error Rate)',
      'WER (Word Error Rate)',
      'TotalCarb_Accuracy',
      'SatFat_Accuracy',
      'Sodium_Accuracy',
      'TransFat_Accuracy',
      'TotalCarb_Precision',
      'TotalCarb_Recall',
      'TotalCarb_F1',
      'SatFat_Precision',
      'SatFat_Recall',
      'SatFat_F1',
      'Sodium_Precision',
      'Sodium_Recall',
      'Sodium_F1',
      'TransFat_Precision',
      'TransFat_Recall',
      'TransFat_F1',
      'ProcessingTime_ms'
    ],
    average: [
      avgCER,
      avgWER,
      avgTotalCarbAcc,
      avgSatFatAcc,
      avgSodiumAcc,
      avgTransFatAcc,
      fieldMetrics.totalCarb.precision,
      fieldMetrics.totalCarb.recall,
      fieldMetrics.totalCarb.f1,
      fieldMetrics.satFat.precision,
      fieldMetrics.satFat.recall,
      fieldMetrics.satFat.f1,
      fieldMetrics.sodium.precision,
      fieldMetrics.sodium.recall,
      fieldMetrics.sodium.f1,
      fieldMetrics.transFat.precision,
      fieldMetrics.transFat.recall,
      fieldMetrics.transFat.f1,
      avgProcessingTime
    ]
  };
  
  let averagesCsv = 'metric,average\n';
  for (let i = 0; i < averages.metric.length; i++) {
    averagesCsv += `"${averages.metric[i]}",${averages.average[i]}\n`;
  }
  fs.writeFileSync(averagesPath, averagesCsv);
  console.log(`Averages saved to: ${averagesPath}`);
  
  // Print summary
  console.log('\n=== Enhanced Preprocessing Evaluation Summary ===');
  console.log(`Total images processed: ${results.length}`);
  console.log(`Average CER: ${avgCER.toFixed(4)}`);
  console.log(`Average WER: ${avgWER.toFixed(4)}`);
  console.log(`Average Field Accuracies:`);
  console.log(`  TotalCarb: ${avgTotalCarbAcc.toFixed(4)}`);
  console.log(`  SatFat: ${avgSatFatAcc.toFixed(4)}`);
  console.log(`  Sodium: ${avgSodiumAcc.toFixed(4)}`);
  console.log(`  TransFat: ${avgTransFatAcc.toFixed(4)}`);
  console.log(`Average Processing Time: ${avgProcessingTime.toFixed(2)} ms`);
  console.log(`\nField-level Precision/Recall/F1:`);
  for (const field of fields) {
    const m = fieldMetrics[field];
    console.log(`  ${field}: P=${m.precision.toFixed(4)}, R=${m.recall.toFixed(4)}, F1=${m.f1.toFixed(4)}`);
  }
}

// Run evaluation
evaluate().catch(error => {
  console.error('Evaluation failed:', error);
  process.exit(1);
});

