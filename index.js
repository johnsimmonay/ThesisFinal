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
    // Use environment variable (recommended for production)
    const credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
    gcvClient = new vision.ImageAnnotatorClient({
      credentials: credentials,
      projectId: credentials.project_id
    });
    console.log('Google Cloud Vision client initialized with environment credentials');
  } else if (process.env.GCV_KEY_FILE) {
    // Use file path from environment variable
    gcvClient = new vision.ImageAnnotatorClient({
      keyFilename: process.env.GCV_KEY_FILE,
    });
    console.log('Google Cloud Vision client initialized with file path');
  } else {
    // Fallback to default file location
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

// Configure multer to accept a single image upload
const upload = multer({ storage: multer.memoryStorage() });

// Protected scan endpoint - requires authentication
// Supports two modes:
// 1) Multipart with `labelImage` to perform OCR and return classification (and save history for non-anonymous)
// 2) JSON body without image to directly save a result with metadata (foodName, productCategory, imageUri)
app.post('/scan', authenticateToken, upload.single('labelImage'), async (req, res) => {
  // If no file but a JSON payload with scanResult is provided, save directly
  if (!req.file && req.body && (req.body.scanResult || req.is('application/json'))) {
    try {
      const scanResult = typeof req.body.scanResult === 'string' ? JSON.parse(req.body.scanResult) : req.body.scanResult;
      if (!scanResult || !scanResult.category) {
        return res.status(400).json({ error: 'scanResult is required with category' });
      }
      const foodName = req.body.foodName || null;
      const productCategory = req.body.productCategory || null;
      const imageUri = req.body.imageUri || null;

      const entry = await ScanHistory.create({
        userId: req.user?.id || null,
        school: req.user?.school || null,
        foodName,
        productCategory,
        timestamp: new Date(),
        scanResult,
        imageUri,
      });

      return res.status(201).json({ success: true, id: entry.id });
    } catch (e) {
      console.error('Direct save error:', e);
      return res.status(400).json({ error: 'Invalid payload for direct save', details: e.message });
    }
  }

  if (!req.file) {
    return res.status(400).json({ error: 'No image uploaded.' });
  }

  try {
    // ─── 1) Preprocess the raw upload into `buffer` ─────────────────
    const buffer = await sharp(req.file.buffer)
      .grayscale()                                       // optional
      .resize({ width: 1000, fit: sharp.fit.inside })    // optional
      .toBuffer();
    // ────────────────────────────────────────────────────────────────

    // ─── 2) Perform OCR via Google Cloud Vision ────────────────────
    const [result] = await gcvClient.textDetection({ image: { content: buffer } });
    const text     = result.fullTextAnnotation?.text || '';
    console.log('GCV OCR TEXT:\n', text);
    // ────────────────────────────────────────────────────────────────

    // ─── 2.5) Check for empty OCR text ──────────────────────────────
    if (!text || !text.trim()) {
      return res.status(400).json({
        error: 'No nutrition facts detected',
        message: 'No nutrition label found in this image. Please ensure the nutrition facts panel is clearly visible and try again.',
        suggestion: 'Make sure the image contains a nutrition facts label and is well-lit with clear text.'
      });
    }
    // ────────────────────────────────────────────────────────────────

    // ─── 3) Split into lines & define helpers ──────────────────────
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    function findLineIdx(labels) {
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
    // ────────────────────────────────────────────────────────────────

    // ─── 4) Extract each nutrient ───────────────────────────────────
    const totalCarbIdx = findLineIdx(['Total Carbohydrate','Total Carb']);
    const totalCarb    = extract(lines, totalCarbIdx, 'g');

    const sodiumIdx    = findLineIdx(['Sodium']);
    const sodium       = extract(lines, sodiumIdx, 'mg');

    const satFatIdx    = findLineIdx(['Saturated Fat','Sat Fat','Sat. Fat']);
    const satFat       = extract(lines, satFatIdx, 'g');

    const transIdx     = findLineIdx(['Trans Fat']);
    const transFat     = extract(lines, transIdx, 'g');

    // ─── 4.5) Check if nutrition facts were detected ────────────────
    // Check if any nutrition facts were extracted
    const hasNutritionFacts = totalCarb !== null || sodium !== null || satFat !== null || transFat !== null;

    // Check if OCR text contains nutrition-related keywords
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

    // If no nutrition facts found and no nutrition keywords detected, return error
    if (!hasNutritionFacts && !hasNutritionKeywords) {
      return res.status(400).json({ 
        error: 'No nutrition facts detected',
        message: 'No nutrition label found in this image. Please ensure the nutrition facts panel is clearly visible and try again.',
        suggestion: 'Make sure the image contains a nutrition facts label and is well-lit with clear text.'
      });
    }

    // If keywords found but no actual nutrition values extracted, return different error
    if (hasNutritionKeywords && !hasNutritionFacts) {
      return res.status(400).json({ 
        error: 'Nutrition label unclear',
        message: 'A nutrition label was detected but the values could not be read clearly. Please try taking a clearer photo.',
        suggestion: 'Ensure good lighting, focus, and that the nutrition facts panel is not blurry or obscured.'
      });
    }
    // ────────────────────────────────────────────────────────────────

    // ─── 5) Classify & respond ────────────────────────────────────
    const raw = { totalCarb, sodium, satFat, transFat };
    const { individual, overall } = classifyOverall(raw);

    // Check for missing fields
    const nutrientFields = ['totalCarb', 'sodium', 'satFat', 'transFat'];
    const missingFields = nutrientFields.filter(f => raw[f] == null);
    const presentFields = nutrientFields.filter(f => raw[f] != null);

    if (missingFields.length > 0 && missingFields.length <= 2 && presentFields.length > 0) {
      return res.json({
        ...raw,
        warning: 'Some fields are missing',
        missingFields,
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
      });
    }

    // Save scan history for logged-in users (not anonymous)
    if (req.user && req.user.role !== 'anonymous') {
      await ScanHistory.create({
        userId: req.user.id,
        school: req.user.school || null,
        foodName: req.body.foodName || null,
        productCategory: req.body.productCategory || null,
        timestamp: new Date(),
        scanResult: {
          ...raw,
          compliance: {
            totalCarb: individual.totalCarb === 'GREEN',
            sodium:    individual.sodium   === 'GREEN',
            satFat:    individual.satFat   === 'GREEN',
            transFat:  individual.transFat === 'GREEN',
          },
          category: overall,
          detail: individual,
        },
        imageUri: req.body.imageUri || null,
      });
    }

    return res.json({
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
    });
    // ────────────────────────────────────────────────────────────────

  } catch (err) {
    console.error('Scan error:', err);
    return res.status(500).json({ error: 'OCR failed.', details: err.message });
  }
});

// Save scan result endpoint (for saving already scanned results)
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

    // Save scan history for logged-in users (not anonymous)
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
        // If productCategory column doesn't exist, try saving without it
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
                productCategory: productCategory, // Store in scanResult as fallback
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

// Health check endpoint
app.get('/ping', (req, res) => {
  res.json({ message: 'pong' });
});

// Severity ranking
const severity = { GREEN: 1, YELLOW: 2, RED: 3, UNCLASSIFIED: 0 };

function classifyOverall({ totalCarb, sodium, satFat, transFat }) {
  const individual = {
    totalCarb: classifySingleNutrient(totalCarb, 'totalCarb'),
    sodium:    classifySingleNutrient(sodium,    'sodium'),
    satFat:    classifySingleNutrient(satFat,    'satFat'),
    transFat:  classifySingleNutrient(transFat,  'transFat'),
  };

  // Pick the worst category among nutrients
  const worst = Object.values(individual).reduce(
    (worstCat, currentCat) =>
      severity[currentCat] > severity[worstCat] ? currentCat : worstCat,
    'GREEN'
  );

  return { individual, overall: worst };
}

// Start server after database initialization
async function startServer() {
  try {
    // Initialize database and wait for it to complete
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