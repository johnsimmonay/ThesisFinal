// LabelCheckServer/ocr.js
//
// OCR provider abstraction. recognize(buffer) → { text, textAnnotations, provider }
//
// - Google Cloud Vision is used when credentials are configured
//   (GOOGLE_APPLICATION_CREDENTIALS_JSON, GCV_KEY_FILE, or ./gcv_key.json).
// - Otherwise (or if a Vision call fails) tesseract.js is used. It is free and needs
//   no API key, which keeps the public demo running at no cost.
//
// textAnnotations follows the Vision shape ({ description, boundingPoly: { vertices } })
// so the spatial extraction in index.js works with either provider.

const fs = require('fs');
const path = require('path');

let gcvClient = null;
let tesseractWorkerPromise = null;

function initVision() {
  const keyFile = process.env.GCV_KEY_FILE || path.join(__dirname, 'gcv_key.json');
  const hasJson = !!process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const hasFile = fs.existsSync(keyFile);
  if (!hasJson && !hasFile) {
    console.log('OCR: no Google Cloud Vision credentials found; using tesseract.js');
    return null;
  }
  try {
    const vision = require('@google-cloud/vision');
    if (hasJson) {
      const credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
      console.log('OCR: Google Cloud Vision (environment credentials)');
      return new vision.ImageAnnotatorClient({ credentials, projectId: credentials.project_id });
    }
    console.log('OCR: Google Cloud Vision (key file)');
    return new vision.ImageAnnotatorClient({ keyFilename: keyFile });
  } catch (err) {
    console.error('OCR: failed to initialise Google Cloud Vision, using tesseract.js:', err.message);
    return null;
  }
}

gcvClient = initVision();

function getTesseractWorker() {
  if (!tesseractWorkerPromise) {
    const { createWorker } = require('tesseract.js');
    tesseractWorkerPromise = createWorker('eng').catch((err) => {
      tesseractWorkerPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return tesseractWorkerPromise;
}

function bboxToVertices({ x0, y0, x1, y1 }) {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

async function recognizeWithTesseract(buffer) {
  const worker = await getTesseractWorker();
  const { data } = await worker.recognize(buffer, {}, { text: true, blocks: true });

  const textAnnotations = [];
  for (const block of data.blocks || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        // Whole lines first, so multi-word labels such as "saturated fat" can be found,
        // then individual words for the numbers to their right.
        textAnnotations.push({ description: line.text.trim(), boundingPoly: { vertices: bboxToVertices(line.bbox) } });
        for (const word of line.words || []) {
          textAnnotations.push({ description: word.text, boundingPoly: { vertices: bboxToVertices(word.bbox) } });
        }
      }
    }
  }
  return { text: data.text || '', textAnnotations, provider: 'tesseract' };
}

async function recognizeWithVision(buffer) {
  const [result] = await gcvClient.textDetection({ image: { content: buffer } });
  return {
    text: result.fullTextAnnotation?.text || '',
    textAnnotations: result.textAnnotations || [],
    provider: 'google-vision',
  };
}

async function recognize(buffer) {
  if (gcvClient) {
    try {
      return await recognizeWithVision(buffer);
    } catch (err) {
      console.error('OCR: Google Cloud Vision failed, falling back to tesseract.js:', err.message);
    }
  }
  return recognizeWithTesseract(buffer);
}

// Start loading the tesseract model in the background so the first scan is faster.
function warmUp() {
  if (gcvClient) return;
  getTesseractWorker().then(
    () => console.log('OCR: tesseract.js worker ready'),
    (err) => console.error('OCR: tesseract.js warm-up failed:', err.message)
  );
}

module.exports = { recognize, warmUp };
