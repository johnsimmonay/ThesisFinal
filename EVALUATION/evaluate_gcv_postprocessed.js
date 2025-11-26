// Evaluation script for GCV OCR with grayscale + resize 1000px + Post-processing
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

// Helper functions from index.js
function findLineIdx(lines, labels) {
  let best = { idx: -1, rating: 0 };
  for (let i = 0; i < lines.length; i++) {
    const { bestMatch } = stringSimilarity.findBestMatch(
      lines[i].toLowerCase(),
      labels.map(l => l.toLowerCase())
    );
    if (bestMatch.rating > best.rating) {
      best = { idx: i, rating: bestMatch.rating };
    }
  }
  return best.rating > 0.5 ? best.idx : -1;
}

function extract(lines, idx, unit) {
  if (idx < 0) return null;
  const patNumFirst  = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}`, 'i');
  const patUnitFirst = new RegExp(`${unit}\\s*(\\d+(?:\\.\\d+)?)`, 'i');

  for (const pat of [patNumFirst, patUnitFirst]) {
    let m = lines[idx].match(pat);
    if (m) return parseFloat(m[1]);
    m = lines[idx + 1]?.match(pat);
    if (m) return parseFloat(m[1]);
  }

  if (lines[idx].toLowerCase().includes(unit)) {
    const m = lines[idx + 1]?.match(/(\d+(?:\.\d+)?)/);
    if (m) return parseFloat(m[1]);
  }

  return null;
}

// ============================================================================
// POST-PROCESSING FUNCTIONS
// ============================================================================

/**
 * Step 1: Fix OCR character errors that break extraction
 * Only fixes errors that the regex patterns can't handle
 */
function fixCommonOCRErrors(text) {
  let fixed = text;
  
  // Fix "mg" vs "mq" or "m9" (common OCR errors that regex won't match)
  // Original regex: \\s*mg - won't match "mq" or "m9"
  fixed = fixed.replace(/\b(\d+(?:\.\d+)?)\s*m[q9]\b/gi, '$1mg');
  
  // Fix "g" vs "9" or "q" when followed by space/end (common OCR error)
  // Only fix if it's clearly a unit (after number, before space/end)
  fixed = fixed.replace(/\b(\d+(?:\.\d+)?)\s*[9q](?=\s|$|;|,)/g, '$1g');
  
  // Fix "Sodium" vs "Sodlum" or "Sod1um" (common OCR spelling error)
  // Fuzzy matching might not catch this if threshold is too high
  fixed = fixed.replace(/\bSod[l1]um\b/gi, 'Sodium');
  
  // Fix "0" vs "O" in nutrition values (conservative - only after nutrition labels)
  // "O" after nutrition terms is usually "0" (zero)
  fixed = fixed.replace(/\b([Tt]otal\s+[Cc]arb|[Ss]at\.?\s+[Ff]at|[Tt]rans\s+[Ff]at|[Ss]odium)\s+[Oo](?=\s*[gm]g?\b|\s|$)/g, '$1 0');
  
  // Fix "1" vs "l" in numbers (conservative - only in numeric context)
  // "l" after numbers before units is usually "1"
  fixed = fixed.replace(/(\d+)[lL](?=\s*[gm]g?\b|\s|$)/g, '$11');
  // "l" after nutrition labels before units is usually "1"
  fixed = fixed.replace(/\b([Tt]otal\s+[Cc]arb|[Ss]at\.?\s+[Ff]at|[Tt]rans\s+[Ff]at|[Ss]odium)\s+[lL](?=\s*[gm]g?\b|\s|$)/g, '$1 1');
  
  return fixed;
}

/**
 * Step 2: Fix number formatting issues that break regex
 * Only fixes issues that prevent \\d+(?:\\.\\d+)? from matching
 */
function fixNumberFormatting(text) {
  let fixed = text;
  
  // Fix multiple decimal points (e.g., "10..8" -> "10.8")
  // Regex expects: \\d+(?:\\.\\d+)? - won't match "10..8"
  fixed = fixed.replace(/(\d+)\.\.+(\d+)/g, '$1.$2');
  
  // Fix spaces in decimal numbers (e.g., "1 0.8" -> "10.8")
  // Regex won't match "1 0.8" as a number
  fixed = fixed.replace(/(\d+)\s+\.\s*(\d+)/g, '$1.$2');
  
  return fixed;
}

// Removed: Step 3 (Spacing fixes) - Already handled by \\s* in regex
// Removed: Step 4 (Label normalization) - Already handled by multiple search terms + fuzzy matching
// Removed: Step 5 (Artifact removal) - Minimal impact, could break valid text

/**
 * Main post-processing function
 * Only fixes issues that the original extraction logic can't handle:
 * - OCR character errors (mg/mq, Sodium/Sodlum)
 * - Number formatting errors (10..8, 1 0.8)
 * 
 * Note: Most "post-processing" is redundant because:
 * - Label variations: Already handled by multiple search terms + fuzzy matching
 * - Spacing: Already handled by \\s* in regex patterns
 * - Case: Already handled by .toLowerCase()
 */
function postProcessOCRText(rawText) {
  if (!rawText || !rawText.trim()) {
    return rawText;
  }
  
  try {
    let processed = rawText;
    
    // Step 1: Fix OCR character errors that break regex matching
    processed = fixCommonOCRErrors(processed);
    
    // Step 2: Fix number formatting that breaks number extraction
    processed = fixNumberFormatting(processed);
    
    return processed;
  } catch (error) {
    console.warn('Post-processing failed, using original text:', error.message);
    return rawText;
  }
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
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + 1
        );
      }
    }
  }
  
  const distance = matrix[hyp.length][ref.length];
  return distance / ref.length;
}

// Calculate Word Error Rate (WER)
function calculateWER(reference, hypothesis) {
  if (!reference && !hypothesis) return 0;
  if (!reference) return 1;
  if (!hypothesis) return 1;
  
  const refWords = reference.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  const hypWords = hypothesis.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  
  if (refWords.length === 0) return hypWords.length === 0 ? 0 : 1;
  
  // Levenshtein distance on words
  const matrix = [];
  for (let i = 0; i <= hypWords.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= refWords.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= hypWords.length; i++) {
    for (let j = 1; j <= refWords.length; j++) {
      if (hypWords[i - 1] === refWords[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + 1
        );
      }
    }
  }
  
  const distance = matrix[hypWords.length][refWords.length];
  return distance / refWords.length;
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

// Process a single image
async function processImage(imagePath) {
  const startTime = Date.now();
  
  try {
    // Read image
    const imageBuffer = fs.readFileSync(imagePath);
    
    // Preprocessing: grayscale + resize to 1000px (same as original index.js)
    const buffer = await sharp(imageBuffer)
      .grayscale()
      .resize({ width: 1000, fit: sharp.fit.inside })
      .toBuffer();
    
    // Perform OCR
    const ocrStartTime = Date.now();
    const [result] = await gcvClient.textDetection({ image: { content: buffer } });
    const rawText = result.fullTextAnnotation?.text || '';
    const ocrTime = Date.now() - ocrStartTime;
    
    // Apply post-processing
    const postProcessStartTime = Date.now();
    const processedText = postProcessOCRText(rawText);
    const postProcessTime = Date.now() - postProcessStartTime;
    
    const processingTime = Date.now() - startTime;
    
    // Extract nutrition values using processed text
    // Preserve newlines - split by newline, trim each line, filter empty lines
    const lines = processedText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    
    const totalCarbIdx = findLineIdx(lines, ['Total Carbohydrate','Total Carb', 'Carbohydrates']);
    const totalCarb = extract(lines, totalCarbIdx, 'g');
    
    const sodiumIdx = findLineIdx(lines, ['Sodium']);
    const sodium = extract(lines, sodiumIdx, 'mg');
    
    const satFatIdx = findLineIdx(lines, ['Saturated Fat','Sat Fat','Sat. Fat', 'Saturated Fatty Acids']);
    const satFat = extract(lines, satFatIdx, 'g');
    
    const transIdx = findLineIdx(lines, ['Trans Fat', 'Trans Fatty Acids']);
    const transFat = extract(lines, transIdx, 'g');
    
    return {
      rawText,
      processedText,
      totalCarb,
      sodium,
      satFat,
      transFat,
      processingTime,
      ocrTime,
      postProcessTime
    };
  } catch (error) {
    console.error(`Error processing ${imagePath}:`, error.message);
    return {
      rawText: '',
      processedText: '',
      totalCarb: null,
      sodium: null,
      satFat: null,
      transFat: null,
      processingTime: Date.now() - startTime,
      ocrTime: 0,
      postProcessTime: 0,
      error: error.message
    };
  }
}

// Main evaluation function
async function evaluate() {
  console.log('Starting GCV OCR evaluation with minimal post-processing...');
  console.log('Preprocessing: Grayscale + Resize (1000px)');
  console.log('Post-processing steps (only fixes that extraction can\'t handle):');
  console.log('  1. Fix OCR character errors: "mq"/"m9" -> "mg", "Sodlum" -> "Sodium"');
  console.log('  2. Fix number formatting: "10..8" -> "10.8", "1 0.8" -> "10.8"');
  console.log('Note: Most post-processing is redundant - original logic already handles:');
  console.log('  - Label variations (multiple search terms + fuzzy matching)');
  console.log('  - Flexible spacing (\\s* in regex)');
  console.log('  - Case insensitivity (.toLowerCase())');
  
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
    
    // Calculate metrics for both raw and processed text
    const cerRaw = calculateCER(record.ground_truth_text, ocrResult.rawText);
    const werRaw = calculateWER(record.ground_truth_text, ocrResult.rawText);
    const cerProcessed = calculateCER(record.ground_truth_text, ocrResult.processedText);
    const werProcessed = calculateWER(record.ground_truth_text, ocrResult.processedText);
    
    const totalCarbAcc = fieldAccuracy(ocrResult.totalCarb, gtTotalCarb);
    const satFatAcc = fieldAccuracy(ocrResult.satFat, gtSatFat);
    const sodiumAcc = fieldAccuracy(ocrResult.sodium, gtSodium);
    const transFatAcc = fieldAccuracy(ocrResult.transFat, gtTransFat);
    
    const result = {
      filename,
      cer_raw: cerRaw,
      wer_raw: werRaw,
      cer_processed: cerProcessed,
      wer_processed: werProcessed,
      cer_improvement: cerRaw - cerProcessed,
      wer_improvement: werRaw - werProcessed,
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
      ocrTime_ms: ocrResult.ocrTime,
      postProcessTime_ms: ocrResult.postProcessTime,
      error: ocrResult.error || ''
    };
    
    results.push(result);
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // Calculate Precision, Recall, F1 for each field
  const fields = ['totalCarb', 'satFat', 'sodium', 'transFat'];
  const fieldMetrics = {};
  
  for (const field of fields) {
    const predictions = results.map(r => ({ [field]: r[`${field}_predicted`] }));
    const groundTruths = results.map(r => ({ [field]: r[`${field}_groundTruth`] }));
    fieldMetrics[field] = calculateFieldMetrics(predictions, groundTruths, field);
  }
  
  // Save detailed results
  const detailedResultsPath = path.join(__dirname, 'gcv_postprocessed_evaluation_detailed.csv');
  const detailedHeaders = [
    'filename', 
    'cer_raw', 'wer_raw', 'cer_processed', 'wer_processed', 'cer_improvement', 'wer_improvement',
    'totalCarb_accuracy', 'satFat_accuracy', 'sodium_accuracy', 'transFat_accuracy',
    'totalCarb_predicted', 'satFat_predicted', 'sodium_predicted', 'transFat_predicted',
    'totalCarb_groundTruth', 'satFat_groundTruth', 'sodium_groundTruth', 'transFat_groundTruth',
    'processingTime_ms', 'ocrTime_ms', 'postProcessTime_ms', 'error'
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
  const avgCERRaw = results.reduce((sum, r) => sum + r.cer_raw, 0) / results.length;
  const avgWERRaw = results.reduce((sum, r) => sum + r.wer_raw, 0) / results.length;
  const avgCERProcessed = results.reduce((sum, r) => sum + r.cer_processed, 0) / results.length;
  const avgWERProcessed = results.reduce((sum, r) => sum + r.wer_processed, 0) / results.length;
  const avgCERImprovement = results.reduce((sum, r) => sum + r.cer_improvement, 0) / results.length;
  const avgWERImprovement = results.reduce((sum, r) => sum + r.wer_improvement, 0) / results.length;
  const avgTotalCarbAcc = results.reduce((sum, r) => sum + r.totalCarb_accuracy, 0) / results.length;
  const avgSatFatAcc = results.reduce((sum, r) => sum + r.satFat_accuracy, 0) / results.length;
  const avgSodiumAcc = results.reduce((sum, r) => sum + r.sodium_accuracy, 0) / results.length;
  const avgTransFatAcc = results.reduce((sum, r) => sum + r.transFat_accuracy, 0) / results.length;
  const avgProcessingTime = results.reduce((sum, r) => sum + r.processingTime_ms, 0) / results.length;
  const avgOCRTime = results.reduce((sum, r) => sum + r.ocrTime_ms, 0) / results.length;
  const avgPostProcessTime = results.reduce((sum, r) => sum + r.postProcessTime_ms, 0) / results.length;
  
  // Save averages
  const averagesPath = path.join(__dirname, 'gcv_postprocessed_evaluation_averages.csv');
  const averages = {
    metric: [
      'CER_Raw',
      'CER_Processed',
      'CER_Improvement',
      'WER_Raw',
      'WER_Processed',
      'WER_Improvement',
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
      'ProcessingTime_ms',
      'OCRTime_ms',
      'PostProcessTime_ms'
    ],
    average: [
      avgCERRaw,
      avgCERProcessed,
      avgCERImprovement,
      avgWERRaw,
      avgWERProcessed,
      avgWERImprovement,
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
      avgProcessingTime,
      avgOCRTime,
      avgPostProcessTime
    ]
  };
  
  let averagesCsv = 'metric,average\n';
  for (let i = 0; i < averages.metric.length; i++) {
    averagesCsv += `"${averages.metric[i]}",${averages.average[i]}\n`;
  }
  fs.writeFileSync(averagesPath, averagesCsv);
  console.log(`Averages saved to: ${averagesPath}`);
  
  // Print summary
  console.log('\n=== Post-Processing Evaluation Summary ===');
  console.log(`Total images processed: ${results.length}`);
  console.log(`\nText Quality Metrics (Raw vs Processed):`);
  console.log(`  CER Raw:        ${avgCERRaw.toFixed(4)} (${(avgCERRaw * 100).toFixed(2)}%)`);
  console.log(`  CER Processed:  ${avgCERProcessed.toFixed(4)} (${(avgCERProcessed * 100).toFixed(2)}%)`);
  console.log(`  CER Improvement: ${(avgCERImprovement * 100).toFixed(2)}% ${avgCERImprovement > 0 ? '✅' : '❌'}`);
  console.log(`  WER Raw:        ${avgWERRaw.toFixed(4)} (${(avgWERRaw * 100).toFixed(2)}%)`);
  console.log(`  WER Processed:  ${avgWERProcessed.toFixed(4)} (${(avgWERProcessed * 100).toFixed(2)}%)`);
  console.log(`  WER Improvement: ${(avgWERImprovement * 100).toFixed(2)}% ${avgWERImprovement > 0 ? '✅' : '❌'}`);
  console.log(`\nField Accuracies:`);
  console.log(`  TotalCarb: ${avgTotalCarbAcc.toFixed(4)} (${(avgTotalCarbAcc * 100).toFixed(2)}%)`);
  console.log(`  SatFat: ${avgSatFatAcc.toFixed(4)} (${(avgSatFatAcc * 100).toFixed(2)}%)`);
  console.log(`  Sodium: ${avgSodiumAcc.toFixed(4)} (${(avgSodiumAcc * 100).toFixed(2)}%)`);
  console.log(`  TransFat: ${avgTransFatAcc.toFixed(4)} (${(avgTransFatAcc * 100).toFixed(2)}%)`);
  console.log(`\nProcessing Times:`);
  console.log(`  Total: ${avgProcessingTime.toFixed(2)} ms`);
  console.log(`  OCR: ${avgOCRTime.toFixed(2)} ms`);
  console.log(`  Post-Processing: ${avgPostProcessTime.toFixed(2)} ms (${((avgPostProcessTime / avgProcessingTime) * 100).toFixed(2)}% of total)`);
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

