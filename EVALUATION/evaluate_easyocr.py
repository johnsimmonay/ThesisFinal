#!/usr/bin/env python3
# Evaluation script for EasyOCR with grayscale and resizing
# Uses the same algorithm and steps as GCV evaluation

import sys
import csv
import os
import re
import time
from pathlib import Path
import easyocr
import cv2
import numpy as np
from difflib import SequenceMatcher

# CSV parsing function
def parse_csv(filepath):
    records = []
    with open(filepath, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            records.append(row)
    return records

# Helper functions from index.js (same as GCV evaluation)
def find_line_idx(lines, labels):
    best_idx = -1
    best_rating = 0
    
    for i, line in enumerate(lines):
        line_lower = line.lower()
        # Find best match among all labels (like string-similarity.findBestMatch)
        for label in labels:
            label_lower = label.lower()
            # Check if label is contained in line (for partial matches)
            if label_lower in line_lower:
                # Calculate similarity - prefer longer matches
                similarity = SequenceMatcher(None, line_lower, label_lower).ratio()
                # Boost similarity if label is found in line
                if label_lower in line_lower:
                    similarity = max(similarity, 0.7)  # Minimum similarity if found
                if similarity > best_rating:
                    best_rating = similarity
                    best_idx = i
            else:
                # Still calculate similarity even if not contained
                similarity = SequenceMatcher(None, line_lower, label_lower).ratio()
                if similarity > best_rating:
                    best_rating = similarity
                    best_idx = i
    
    return best_idx if best_rating > 0.5 else -1

def extract_value(lines, idx, unit):
    if idx < 0 or idx >= len(lines):
        return None
    
    # Patterns: number + unit, unit + number
    pat_num_first = re.compile(rf'(\d+(?:\.\d+)?)\s*{unit}', re.IGNORECASE)
    pat_unit_first = re.compile(rf'{unit}\s*(\d+(?:\.\d+)?)', re.IGNORECASE)
    
    for pat in [pat_num_first, pat_unit_first]:
        m = pat.search(lines[idx])
        if m:
            return float(m.group(1))
        if idx + 1 < len(lines):
            m = pat.search(lines[idx + 1])
            if m:
                return float(m.group(1))
    
    # Fallback: if current line mentions unit, look for number in next line
    if unit.lower() in lines[idx].lower() and idx + 1 < len(lines):
        m = re.search(r'(\d+(?:\.\d+)?)', lines[idx + 1])
        if m:
            return float(m.group(1))
    
    return None

# Calculate Character Error Rate (CER) - same as GCV
def calculate_cer(reference, hypothesis):
    if not reference and not hypothesis:
        return 0.0
    if not reference:
        return 1.0
    if not hypothesis:
        return 1.0
    
    ref = reference.lower().replace(' ', '')
    hyp = hypothesis.lower().replace(' ', '')
    
    if len(ref) == 0:
        return 0.0 if len(hyp) == 0 else 1.0
    
    # Levenshtein distance
    m, n = len(hyp), len(ref)
    matrix = [[0] * (n + 1) for _ in range(m + 1)]
    
    for i in range(m + 1):
        matrix[i][0] = i
    for j in range(n + 1):
        matrix[0][j] = j
    
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if hyp[i - 1] == ref[j - 1]:
                matrix[i][j] = matrix[i - 1][j - 1]
            else:
                matrix[i][j] = min(
                    matrix[i - 1][j] + 1,      # deletion
                    matrix[i][j - 1] + 1,      # insertion
                    matrix[i - 1][j - 1] + 1   # substitution
                )
    
    distance = matrix[m][n]
    return distance / len(ref)

# Calculate Word Error Rate (WER) - same as GCV (correct implementation)
def calculate_wer(reference, hypothesis):
    if not reference and not hypothesis:
        return 0.0
    if not reference:
        return 1.0
    if not hypothesis:
        return 1.0
    
    ref_words = [w for w in reference.lower().split() if w]
    hyp_words = [w for w in hypothesis.lower().split() if w]
    
    if len(ref_words) == 0:
        return 0.0 if len(hyp_words) == 0 else 1.0
    
    # Levenshtein distance on words
    m, n = len(hyp_words), len(ref_words)
    matrix = [[0] * (n + 1) for _ in range(m + 1)]
    
    for i in range(m + 1):
        matrix[i][0] = i
    for j in range(n + 1):
        matrix[0][j] = j
    
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if hyp_words[i - 1] == ref_words[j - 1]:
                matrix[i][j] = matrix[i - 1][j - 1]
            else:
                matrix[i][j] = min(
                    matrix[i - 1][j] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j - 1] + 1
                )
    
    distance = matrix[m][n]
    return distance / len(ref_words)

# Calculate field-level accuracy (exact match)
def field_accuracy(predicted, ground_truth, tolerance=0.01):
    if predicted is None and ground_truth is None:
        return 1
    if predicted is None or ground_truth is None:
        return 0
    return 1 if abs(predicted - ground_truth) <= tolerance else 0

# Calculate Precision, Recall, F1 for a field
def calculate_field_metrics(predictions, ground_truths, field_name, tolerance=0.01):
    true_positives = 0
    false_positives = 0
    false_negatives = 0
    
    for i in range(len(predictions)):
        pred = predictions[i][field_name]
        gt = ground_truths[i][field_name]
        
        pred_exists = pred is not None and not (isinstance(pred, float) and np.isnan(pred))
        gt_exists = gt is not None and gt != '' and not (isinstance(gt, float) and np.isnan(gt))
        
        if pred_exists and gt_exists:
            if abs(pred - gt) <= tolerance:
                true_positives += 1
            else:
                false_positives += 1
                false_negatives += 1
        elif pred_exists and not gt_exists:
            false_positives += 1
        elif not pred_exists and gt_exists:
            false_negatives += 1
    
    precision = true_positives / (true_positives + false_positives) if (true_positives + false_positives) > 0 else 0
    recall = true_positives / (true_positives + false_negatives) if (true_positives + false_negatives) > 0 else 0
    f1 = 2 * (precision * recall) / (precision + recall) if (precision + recall) > 0 else 0
    
    return {'precision': precision, 'recall': recall, 'f1': f1}

# Process a single image
def process_image(image_path, reader):
    start_time = time.time()
    
    try:
        # Read image
        img = cv2.imread(image_path)
        if img is None:
            raise ValueError(f"Could not read image: {image_path}")
        
        # Preprocess: grayscale + resize (same as index.js and GCV evaluation)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        height, width = gray.shape
        if width > 1000:
            scale = 1000 / width
            new_width = 1000
            new_height = int(height * scale)
            gray = cv2.resize(gray, (new_width, new_height), interpolation=cv2.INTER_AREA)
            final_height = new_height
        else:
            final_height = height
        
        # Perform OCR with EasyOCR
        ocr_results = reader.readtext(gray)
        
        # Reconstruct text with line structure using bounding boxes
        # EasyOCR returns: [(bbox, text, confidence), ...]
        # bbox format: [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]
        if not ocr_results:
            text = ''
        else:
            # Group text by vertical position (Y coordinate) to reconstruct lines
            # Sort by top Y coordinate (y1) of bounding box
            sorted_results = sorted(ocr_results, key=lambda x: x[0][0][1])  # Sort by top Y
            
            # Group into lines based on Y position (within threshold)
            # Adaptive threshold based on image height (typically 2-3% of image height)
            lines_text = []
            current_line = []
            current_y = None
            y_threshold = max(10, int(final_height * 0.02))  # Adaptive threshold
            
            for result in sorted_results:
                bbox, text_item, conf = result
                top_y = bbox[0][1]  # Top-left Y coordinate
                
                if current_y is None or abs(top_y - current_y) > y_threshold:
                    # New line detected
                    if current_line:
                        # Sort current line by X coordinate (left to right)
                        current_line.sort(key=lambda x: x[0][0][0])
                        lines_text.append(' '.join([item[1] for item in current_line]))
                    current_line = [(bbox, text_item, conf)]
                    current_y = top_y
                else:
                    # Same line, add to current line
                    current_line.append((bbox, text_item, conf))
            
            # Add last line
            if current_line:
                current_line.sort(key=lambda x: x[0][0][0])
                lines_text.append(' '.join([item[1] for item in current_line]))
            
            # Join lines with newlines to preserve structure
            text = '\n'.join(lines_text)
        
        processing_time = (time.time() - start_time) * 1000  # Convert to milliseconds
        
        # Extract nutrition values (same logic as index.js and GCV)
        lines = [line.strip() for line in text.split('\n') if line.strip()]
        
        total_carb_idx = find_line_idx(lines, ['Total Carbohydrate', 'Total Carb', 'Carbohydrates'])
        total_carb = extract_value(lines, total_carb_idx, 'g')
        
        sodium_idx = find_line_idx(lines, ['Sodium'])
        sodium = extract_value(lines, sodium_idx, 'mg')
        
        sat_fat_idx = find_line_idx(lines, ['Saturated Fat', 'Sat Fat', 'Sat. Fat', 'Saturated Fatty Acids'])
        sat_fat = extract_value(lines, sat_fat_idx, 'g')
        
        trans_idx = find_line_idx(lines, ['Trans Fat', 'Trans Fatty Acids'])
        trans_fat = extract_value(lines, trans_idx, 'g')
        
        return {
            'text': text,
            'totalCarb': total_carb,
            'sodium': sodium,
            'satFat': sat_fat,
            'transFat': trans_fat,
            'processingTime': processing_time
        }
    except Exception as error:
        return {
            'text': '',
            'totalCarb': None,
            'sodium': None,
            'satFat': None,
            'transFat': None,
            'processingTime': (time.time() - start_time) * 1000,
            'error': str(error)
        }

# Main evaluation function
def evaluate():
    print('Starting EasyOCR evaluation...')
    
    # Initialize EasyOCR reader
    print('Initializing EasyOCR reader (this may take a moment)...')
    reader = easyocr.Reader(['en'])
    
    # Read ground truth
    script_dir = Path(__file__).parent
    ground_truth_path = script_dir / 'ground_truth.csv'
    ground_truth_records = parse_csv(ground_truth_path)
    
    dataset_path = script_dir / 'dataset'
    results = []
    
    # Process each image
    for i, record in enumerate(ground_truth_records):
        filename = record['filename']
        image_path = dataset_path / filename
        
        if not image_path.exists():
            print(f'Warning: Image not found: {filename}')
            continue
        
        print(f'Processing {i + 1}/{len(ground_truth_records)}: {filename}')
        
        ocr_result = process_image(str(image_path), reader)
        
        # Parse ground truth values
        gt_total_carb = float(record['totalCarb']) if record['totalCarb'] and record['totalCarb'] != '' else None
        gt_sat_fat = float(record['satFat']) if record['satFat'] and record['satFat'] != '' else None
        gt_sodium = float(record['sodium']) if record['sodium'] and record['sodium'] != '' else None
        gt_trans_fat = float(record['transFat']) if record['transFat'] and record['transFat'] != '' else None
        
        # Calculate metrics
        cer = calculate_cer(record['ground_truth_text'], ocr_result['text'])
        wer = calculate_wer(record['ground_truth_text'], ocr_result['text'])
        
        total_carb_acc = field_accuracy(ocr_result['totalCarb'], gt_total_carb)
        sat_fat_acc = field_accuracy(ocr_result['satFat'], gt_sat_fat)
        sodium_acc = field_accuracy(ocr_result['sodium'], gt_sodium)
        trans_fat_acc = field_accuracy(ocr_result['transFat'], gt_trans_fat)
        
        result = {
            'filename': filename,
            'cer': cer,
            'wer': wer,
            'totalCarb_accuracy': total_carb_acc,
            'satFat_accuracy': sat_fat_acc,
            'sodium_accuracy': sodium_acc,
            'transFat_accuracy': trans_fat_acc,
            'totalCarb_predicted': ocr_result['totalCarb'],
            'satFat_predicted': ocr_result['satFat'],
            'sodium_predicted': ocr_result['sodium'],
            'transFat_predicted': ocr_result['transFat'],
            'totalCarb_groundTruth': gt_total_carb,
            'satFat_groundTruth': gt_sat_fat,
            'sodium_groundTruth': gt_sodium,
            'transFat_groundTruth': gt_trans_fat,
            'processingTime_ms': ocr_result['processingTime'],
            'error': ocr_result.get('error', '')
        }
        
        results.append(result)
    
    # Calculate Precision, Recall, F1 for each field
    fields = ['totalCarb', 'satFat', 'sodium', 'transFat']
    field_metrics = {}
    
    for field in fields:
        predictions = [{field: r[f'{field}_predicted']} for r in results]
        ground_truths = [{field: r[f'{field}_groundTruth']} for r in results]
        field_metrics[field] = calculate_field_metrics(predictions, ground_truths, field)
    
    # Save detailed results
    detailed_results_path = script_dir / 'easyocr_evaluation_detailed.csv'
    detailed_headers = [
        'filename', 'cer', 'wer',
        'totalCarb_accuracy', 'satFat_accuracy', 'sodium_accuracy', 'transFat_accuracy',
        'totalCarb_predicted', 'satFat_predicted', 'sodium_predicted', 'transFat_predicted',
        'totalCarb_groundTruth', 'satFat_groundTruth', 'sodium_groundTruth', 'transFat_groundTruth',
        'processingTime_ms', 'error'
    ]
    
    with open(detailed_results_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(detailed_headers)
        for result in results:
            row = []
            for header in detailed_headers:
                val = result[header]
                if val is None:
                    row.append('')
                elif isinstance(val, (int, float)):
                    row.append(str(val))
                else:
                    row.append(f'"{str(val).replace(chr(34), chr(34)+chr(34))}"')
            writer.writerow(row)
    
    print(f'\nDetailed results saved to: {detailed_results_path}')
    
    # Calculate averages
    avg_cer = sum(r['cer'] for r in results) / len(results)
    avg_wer = sum(r['wer'] for r in results) / len(results)
    avg_total_carb_acc = sum(r['totalCarb_accuracy'] for r in results) / len(results)
    avg_sat_fat_acc = sum(r['satFat_accuracy'] for r in results) / len(results)
    avg_sodium_acc = sum(r['sodium_accuracy'] for r in results) / len(results)
    avg_trans_fat_acc = sum(r['transFat_accuracy'] for r in results) / len(results)
    avg_processing_time = sum(r['processingTime_ms'] for r in results) / len(results)
    
    # Save averages
    averages_path = script_dir / 'easyocr_evaluation_averages.csv'
    averages = {
        'metric': [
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
        'average': [
            avg_cer,
            avg_wer,
            avg_total_carb_acc,
            avg_sat_fat_acc,
            avg_sodium_acc,
            avg_trans_fat_acc,
            field_metrics['totalCarb']['precision'],
            field_metrics['totalCarb']['recall'],
            field_metrics['totalCarb']['f1'],
            field_metrics['satFat']['precision'],
            field_metrics['satFat']['recall'],
            field_metrics['satFat']['f1'],
            field_metrics['sodium']['precision'],
            field_metrics['sodium']['recall'],
            field_metrics['sodium']['f1'],
            field_metrics['transFat']['precision'],
            field_metrics['transFat']['recall'],
            field_metrics['transFat']['f1'],
            avg_processing_time
        ]
    }
    
    with open(averages_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['metric', 'average'])
        for i in range(len(averages['metric'])):
            writer.writerow([f'"{averages["metric"][i]}"', averages['average'][i]])
    
    print(f'Averages saved to: {averages_path}')
    
    # Print summary
    print('\n=== Evaluation Summary ===')
    print(f'Total images processed: {len(results)}')
    print(f'Average CER: {avg_cer:.4f}')
    print(f'Average WER: {avg_wer:.4f}')
    print('Average Field Accuracies:')
    print(f'  TotalCarb: {avg_total_carb_acc:.4f}')
    print(f'  SatFat: {avg_sat_fat_acc:.4f}')
    print(f'  Sodium: {avg_sodium_acc:.4f}')
    print(f'  TransFat: {avg_trans_fat_acc:.4f}')
    print(f'Average Processing Time: {avg_processing_time:.2f} ms')
    print('\nField-level Precision/Recall/F1:')
    for field in fields:
        m = field_metrics[field]
        print(f'  {field}: P={m["precision"]:.4f}, R={m["recall"]:.4f}, F1={m["f1"]:.4f}')

# Run evaluation
if __name__ == '__main__':
    try:
        evaluate()
    except Exception as error:
        print(f'Evaluation failed: {error}')
        import traceback
        traceback.print_exc()
        sys.exit(1)

