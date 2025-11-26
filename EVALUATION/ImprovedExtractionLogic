// LabelCheckServer/index.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const sharp = require('sharp');
const vision = require('@google-cloud/vision');
const path = require('path');
const stringSimilarity = require('string-similarity');

const categories = require('./categories');
const classifySingleNutrient = require('./classifySingle');
const { initializeDatabase, User, ScanHistory } = require('./models');
const authRoutes = require('./routes/auth');
const reportsRoutes = require('./routes/reports');
const { authenticateToken, requireRole } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize Google Cloud Vision client
let gcvClient;

try {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    const credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
    gcvClient = new vision.ImageAnnotatorClient({
      credentials: credentials,
      projectId: credentials.project_id
    });
    console.log('Google Cloud Vision client initialized with environment credentials');
  } else if (process.env.GCV_KEY_FILE) {
    gcvClient = new vision.ImageAnnotatorClient({
      keyFilename: process.env.GCV_KEY_FILE,
    });
    console.log('Google Cloud Vision client initialized with file path');
  } else {
    gcvClient = new vision.ImageAnnotatorClient({
      keyFilename: path.join(__dirname, 'gcv_key.json'),
    });
    console.log('Google Cloud Vision client initialized with default file');
  }
} catch (error) {
  console.error('Failed to initialize Google Cloud Vision client:', error.message);
  console.error('Please check your GOOGLE_APPLICATION_CREDENTIALS_JSON environment variable');
  process.exit(1);
}

app.use(cors());
app.use(express.json());

// Authentication routes
app.use('/auth', authRoutes);

// Reports routes
app.use('/reports', reportsRoutes);

// Configure multer
const upload = multer({ storage: multer.memoryStorage() });

// ═══════════════════════════════════════════════════════════════════
// ENHANCED EXTRACTION HELPERS
// ═══════════════════════════════════════════════════════════════════

/**
 * Enhanced fuzzy line finder with direct substring matching
 */
function findLineIdx(lines, labels) {
  let best = { idx: -1, rating: 0 };
  
  for (let i = 0; i < lines.length; i++) {
    const lineLower = lines[i].toLowerCase();
    
    // Priority 1: Direct substring match
    for (const label of labels) {
      if (lineLower.includes(label.toLowerCase())) {
        return i;
      }
    }
    
    // Priority 2: Fuzzy match (fallback)
    const { bestMatch } = stringSimilarity.findBestMatch(
      lineLower,
      labels.map(l => l.toLowerCase())
    );
    if (bestMatch.rating > best.rating) {
      best = { idx: i, rating: bestMatch.rating };
    }
  }
  
  // Lower threshold for better recall (0.4 instead of 0.5)
  return best.rating > 0.4 ? best.idx : -1;
}

/**
 * Multi-pattern extraction with columnar support
 */
function extract(lines, idx, unit) {
  if (idx < 0) return null;
  
  // Pattern 1: Same-line columnar format (e.g., "Sodium    150 mg" or "Sodium | 150 | mg")
  const sameLine = lines[idx].match(/(\d+(?:\.\d+)?)\s*(?:mg|g)/i);
  if (sameLine) {
    return parseFloat(sameLine[1]);
  }
  
  // Pattern 2: Number before unit (e.g., "150 mg")
  const patNumFirst = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}`, 'i');
  
  // Pattern 3: Unit before number (e.g., "mg 150")
  const patUnitFirst = new RegExp(`${unit}\\s*(\\d+(?:\\.\\d+)?)`, 'i');
  
  // Try patterns on current line and next line
  for (const pat of [patNumFirst, patUnitFirst]) {
    let m = lines[idx].match(pat);
    if (m) return parseFloat(m[1]);
    
    if (lines[idx + 1]) {
      m = lines[idx + 1].match(pat);
      if (m) return parseFloat(m[1]);
    }
  }
  
  // Pattern 4: Unit on label line, number on next line
  if (lines[idx].toLowerCase().includes(unit)) {
    const m = lines[idx + 1]?.match(/(\d+(?:\.\d+)?)/);
    if (m) return parseFloat(m[1]);
  }
  
  return null;
}

/**
 * Spatial/coordinate-based extraction for columnar layouts
 */
function extractByProximity(labelTexts, textAnnotations, unit) {
  if (!textAnnotations || textAnnotations.length === 0) return null;
  
  // Find the label annotation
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
  
  const labelY = (labelBox[0].y + labelBox[2].y) / 2; // Middle Y coordinate
  const labelRight = labelBox[1].x; // Right edge X coordinate
  
  // Find numbers on the same row (similar Y) to the right of the label
  for (const ann of textAnnotations) {
    if (!ann.boundingPoly || !ann.boundingPoly.vertices) continue;
    
    const box = ann.boundingPoly.vertices;
    if (box.length < 3) continue;
    
    const annY = (box[0].y + box[2].y) / 2;
    const annLeft = box[0].x;
    
    // Check if on same row (within 20px Y tolerance) and to the right
    if (Math.abs(annY - labelY) < 20 && annLeft > labelRight) {
      const match = ann.description.match(/(\d+(?:\.\d+)?)/);
      if (match) {
        const value = parseFloat(match[1]);
        // Basic sanity check
        if (value >= 0 && value <= 10000) {
          return value;
        }
      }
    }
  }
  
  return null;
}

/**
 * Aggressive fallback extraction (searches nearby lines)
 */
function extractAggressive(lines, idx) {
  if (idx < 0) return null;
  
  // Search within 3 lines of the label
  for (let offset = 0; offset <= 3; offset++) {
    const line = lines[idx + offset];
    if (!line) continue;
    
    // Match ANY number (even without unit)
    const match = line.match(/(\d+(?:\.\d+)?)/);
    if (match) {
      const value = parseFloat(match[1]);
      // Sanity check: reasonable range for nutrients
      if (value >= 0 && value <= 10000) {
        return value;
      }
    }
  }
  
  return null;
}

/**
 * Validate and auto-correct extracted values
 */
function validateAndCorrect(nutrient, value, unit) {
  if (value === null) return null;
  
  // Define reasonable ranges per nutrient
  const ranges = {
    totalCarb: { min: 0, max: 300, unit: 'g' },
    sodium: { min: 0, max: 5000, unit: 'mg' },
    satFat: { min: 0, max: 100, unit: 'g' },
    transFat: { min: 0, max: 20, unit: 'g' }
  };
  
  const range = ranges[nutrient];
  if (!range) return value;
  
  // Check if value is in expected range
  if (value >= range.min && value <= range.max) {
    return value;
  }
  
  console.warn(`${nutrient} value ${value}${range.unit} is outside expected range [${range.min}-${range.max}]`);
  
  // Common OCR error: decimal point misplacement
  // e.g., "150" read as "1.50" → correct to 150
  if (value < range.min && value * 10 >= range.min && value * 10 <= range.max) {
    console.log(`Auto-correcting ${nutrient}: ${value} → ${value * 10}`);
    return value * 10;
  }
  
  if (value < range.min && value * 100 >= range.min && value * 100 <= range.max) {
    console.log(`Auto-correcting ${nutrient}: ${value} → ${value * 100}`);
    return value * 100;
  }
  
  // If still out of range, return null (likely extraction error)
  if (value > range.max) {
    console.warn(`${nutrient} value ${value} exceeds maximum, treating as null`);
    return null;
  }
  
  return value;
}

/**
 * Multi-stage extraction with fallbacks
 */
function extractNutrient(nutrientName, labels, lines, textAnnotations, unit) {
  // Stage 1: Line-based extraction
  const idx = findLineIdx(lines, labels);
  let value = extract(lines, idx, unit);
  
  if (value !== null) {
    console.log(`✓ ${nutrientName} extracted (line-based): ${value}${unit}`);
    return validateAndCorrect(nutrientName, value, unit);
  }
  
  // Stage 2: Spatial/coordinate-based extraction
  value = extractByProximity(labels, textAnnotations, unit);
  
  if (value !== null) {
    console.log(`✓ ${nutrientName} extracted (spatial): ${value}${unit}`);
    return validateAndCorrect(nutrientName, value, unit);
  }
  
  // Stage 3: Aggressive fallback
  value = extractAggressive(lines, idx);
  
  if (value !== null) {
    console.log(`⚠ ${nutrientName} extracted (aggressive fallback): ${value}${unit}`);
    return validateAndCorrect(nutrientName, value, unit);
  }
  
  console.log(`✗ ${nutrientName} extraction failed`);
  return null;
}

// ═══════════════════════════════════════════════════════════════════
// SCAN ENDPOINT
// ═══════════════════════════════════════════════════════════════════

app.post('/scan', authenticateToken, upload.single('labelImage'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image uploaded.' });
  }

  try {
    // ─── 1) Preprocess the image ───────────────────────────────────
    const buffer = await sharp(req.file.buffer)
      .grayscale()
      .resize({ width: 1000, fit: sharp.fit.inside })
      .toBuffer();

    // ─── 2) Perform OCR via Google Cloud Vision ────────────────────
    const [result] = await gcvClient.textDetection({ image: { content: buffer } });
    const text = result.fullTextAnnotation?.text || '';
    const textAnnotations = result.textAnnotations || [];
    
    console.log('\n' + '='.repeat(60));
    console.log('GCV OCR TEXT:');
    console.log('='.repeat(60));
    console.log(text);
    console.log('='.repeat(60) + '\n');

    // ─── 3) Check for empty OCR text ────────────────────────────────
    if (!text || !text.trim()) {
      return res.status(400).json({
        error: 'No nutrition facts detected',
        message: 'No nutrition label found in this image. Please ensure the nutrition facts panel is clearly visible and try again.',
        suggestion: 'Make sure the image contains a nutrition facts label and is well-lit with clear text.'
      });
    }

    // ─── 4) Split into lines ────────────────────────────────────────
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    // ─── 5) Extract each nutrient using multi-stage extraction ──────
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

    // ─── 6) Check if nutrition facts were detected ──────────────────
    const hasNutritionFacts = totalCarb !== null || sodium !== null || 
                              satFat !== null || transFat !== null;

    const nutritionKeywords = [
      'nutrition facts', 'nutrition information', 'nutritional information',
      'calories', 'total fat', 'saturated fat', 'trans fat', 'sodium', 
      'carbohydrate', 'carbohydrates', 'total carb', 'serving size',
      'servings per container', 'amount per serving', 'daily value',
      '% daily value', '%dv', 'protein', 'dietary fiber'
    ];
    
    const textLower = text.toLowerCase();
    const hasNutritionKeywords = nutritionKeywords.some(keyword => 
      textLower.includes(keyword.toLowerCase())
    );

    if (!hasNutritionFacts && !hasNutritionKeywords) {
      return res.status(400).json({ 
        error: 'No nutrition facts detected',
        message: 'No nutrition label found in this image. Please ensure the nutrition facts panel is clearly visible and try again.',
        suggestion: 'Make sure the image contains a nutrition facts label and is well-lit with clear text.'
      });
    }

    if (hasNutritionKeywords && !hasNutritionFacts) {
      return res.status(400).json({ 
        error: 'Nutrition label unclear',
        message: 'A nutrition label was detected but the values could not be read clearly. Please try taking a clearer photo.',
        suggestion: 'Ensure good lighting, focus, and that the nutrition facts panel is not blurry or obscured.'
      });
    }

    // ─── 7) Classify & prepare response ─────────────────────────────
    const raw = { totalCarb, sodium, satFat, transFat };
    const { individual, overall } = classifyOverall(raw);

    // Check for missing fields
    const nutrientFields = ['totalCarb', 'sodium', 'satFat', 'transFat'];
    const missingFields = nutrientFields.filter(f => raw[f] == null);
    const presentFields = nutrientFields.filter(f => raw[f] != null);

    const responseData = {
      ...raw,
      compliance: {
        totalCarb: individual.totalCarb === 'GREEN',
        sodium:    individual.sodium   === 'GREEN',
        satFat:    individual.satFat   === 'GREEN',
        transFat:  individual.transFat === 'GREEN',
      },
      category: overall,
      detail:   individual,
      user: {
        id: req.user.id,
        username: req.user.username,
        role: req.user.role,
        school: req.user.school
      }
    };

    // Add warning if some fields are missing
    if (missingFields.length > 0 && missingFields.length <= 2 && presentFields.length > 0) {
      responseData.warning = 'Some fields are missing';
      responseData.missingFields = missingFields;
    }

    // ─── 8) Save scan history (if not anonymous) ────────────────────
    if (req.user && req.user.role !== 'anonymous') {
      try {
        await ScanHistory.create({
          userId: req.user.id,
          school: req.user.school || null,
          foodName: req.body.foodName || null,
          productCategory: req.body.productCategory || null,
          timestamp: new Date(),
          scanResult: {
            ...raw,
            compliance: responseData.compliance,
            category: overall,
            detail: individual,
          },
          imageUri: req.body.imageUri || null,
        });
      } catch (dbError) {
        console.error('Failed to save scan history:', dbError.message);
        // Don't fail the request if history save fails
      }
    }

    return res.json(responseData);

  } catch (err) {
    console.error('Scan error:', err);
    return res.status(500).json({ error: 'OCR failed.', details: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════════
// OTHER ENDPOINTS
// ═══════════════════════════════════════════════════════════════════

app.post('/scan/save', authenticateToken, async (req, res) => {
  try {
    const { foodName, productCategory, scanResult, imageUri } = req.body;

    if (!foodName || !productCategory) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'foodName and productCategory are required' 
      });
    }

    if (!scanResult) {
      return res.status(400).json({ 
        error: 'Missing scan result data' 
      });
    }

    if (req.user && req.user.role !== 'anonymous') {
      try {
        const savedEntry = await ScanHistory.create({
          userId: req.user.id,
          school: req.user.school || null,
          foodName: foodName.trim(),
          productCategory: productCategory,
          timestamp: new Date(),
          scanResult: scanResult,
          imageUri: imageUri || null,
        });

        return res.json({ 
          success: true, 
          message: 'Scan result saved to history.',
          entry: savedEntry
        });
      } catch (dbError) {
        if (dbError.message && dbError.message.includes('productCategory')) {
          console.warn('productCategory column not found, attempting save without it:', dbError.message);
          try {
            const savedEntry = await ScanHistory.create({
              userId: req.user.id,
              school: req.user.school || null,
              foodName: foodName.trim(),
              timestamp: new Date(),
              scanResult: {
                ...scanResult,
                productCategory: productCategory,
              },
              imageUri: imageUri || null,
            });

            return res.json({ 
              success: true, 
              message: 'Scan result saved to history (category stored in scanResult).',
              entry: savedEntry,
              warning: 'productCategory column not found in database'
            });
          } catch (fallbackError) {
            throw fallbackError;
          }
        } else {
          throw dbError;
        }
      }
    } else {
      return res.status(403).json({ 
        error: 'Unauthorized', 
        message: 'Only authenticated users can save to backend' 
      });
    }
  } catch (err) {
    console.error('Save error:', err);
    return res.status(500).json({ 
      error: 'Failed to save scan result.', 
      details: err.message 
    });
  }
});

app.get('/ping', (req, res) => {
  res.json({ message: 'pong' });
});

// ═══════════════════════════════════════════════════════════════════
// CLASSIFICATION LOGIC
// ═══════════════════════════════════════════════════════════════════

const severity = { GREEN: 1, YELLOW: 2, RED: 3, UNCLASSIFIED: 0 };

function classifyOverall({ totalCarb, sodium, satFat, transFat }) {
  const individual = {
    totalCarb: classifySingleNutrient(totalCarb, 'totalCarb'),
    sodium:    classifySingleNutrient(sodium,    'sodium'),
    satFat:    classifySingleNutrient(satFat,    'satFat'),
    transFat:  classifySingleNutrient(transFat,  'transFat'),
  };

  const worst = Object.values(individual).reduce(
    (worstCat, currentCat) =>
      severity[currentCat] > severity[worstCat] ? currentCat : worstCat,
    'GREEN'
  );

  return { individual, overall: worst };
}

// ═══════════════════════════════════════════════════════════════════
// SERVER INITIALIZATION
// ═══════════════════════════════════════════════════════════════════

async function startServer() {
  try {
    await initializeDatabase();
    
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();