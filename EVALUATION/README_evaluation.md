# OCR Evaluation Scripts

These scripts evaluate different OCR engines (GCV, Tesseract, EasyOCR) on the nutrition label dataset using the **same algorithm and preprocessing steps** as the main application.

## Metrics Calculated

All evaluation scripts calculate the same metrics:

1. **CER (Character Error Rate)**: Character-level accuracy comparing OCR text with ground truth text
2. **WER (Word Error Rate)**: Word-level accuracy comparing OCR text with ground truth text (correctly implemented)
3. **Field-level Accuracy**: Exact match accuracy for each nutrition field (TotalCarb, SatFat, Sodium, TransFat)
4. **Precision, Recall, F1**: Field-level classification metrics for each nutrition field
5. **Processing Time**: Time taken to process each image (in milliseconds)

## Evaluation Scripts

### 1. Google Cloud Vision (GCV)

**Script**: `evaluate_gcv.js`

**Output Files**:
- `gcv_evaluation_detailed.csv`: Contains all metrics for each of the 129 images
- `gcv_evaluation_averages.csv`: Contains average values for all metrics

**Running**:
```bash
cd EVALUATION
node evaluate_gcv.js
```

**Prerequisites**:
- Node.js installed
- Google Cloud Vision API credentials configured (same as main app)
- All dependencies from package.json installed (`npm install`)

### 2. Tesseract OCR

**Script**: `evaluate_tesseract.js`

**Output Files**:
- `tesseract_evaluation_detailed.csv`: Contains all metrics for each of the 129 images
- `tesseract_evaluation_averages.csv`: Contains average values for all metrics

**Running**:
```bash
cd EVALUATION
node evaluate_tesseract.js
```

**Prerequisites**:
- Node.js installed
- `tesseract.js` package installed: `npm install tesseract.js`
- All dependencies from package.json installed (`npm install`)

### 3. EasyOCR

**Script**: `evaluate_easyocr.py`

**Output Files**:
- `easyocr_evaluation_detailed.csv`: Contains all metrics for each of the 129 images
- `easyocr_evaluation_averages.csv`: Contains average values for all metrics

**Running**:
```bash
cd EVALUATION
python evaluate_easyocr.py
```

**Prerequisites**:
- Python 3.7+ installed
- EasyOCR installed: `pip install easyocr`
- OpenCV installed: `pip install opencv-python`
- NumPy installed: `pip install numpy`

## Common Prerequisites

- Images in the `dataset/` folder
- `ground_truth.csv` in the `EVALUATION/` folder

## Common Features

All evaluation scripts use:
- **Same preprocessing**: Grayscale conversion + resize to 1000px width (maintaining aspect ratio)
- **Same extraction logic**: Identical nutrient extraction algorithm from `index.js`
- **Same metrics calculation**: Consistent CER, WER, field accuracy, Precision, Recall, F1 calculations
- **Same output format**: CSV files with detailed results and averages

## Notes

- GCV evaluation includes a 100ms delay between images to avoid rate limiting
- Tesseract evaluation may take 30-60 minutes depending on system performance
- EasyOCR evaluation may take 1-2 hours (first run includes model download)
- All scripts process all 129 images from the dataset

