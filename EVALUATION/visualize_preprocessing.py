#!/usr/bin/env python3
# Script to visualize preprocessing (grayscale + resize) on random images

import cv2
import numpy as np
from pathlib import Path
import random
import os

def preprocess_image(image_path):
    """Apply the same preprocessing as the evaluation scripts"""
    # Read original image
    img = cv2.imread(str(image_path))
    if img is None:
        raise ValueError(f"Could not read image: {image_path}")
    
    original = img.copy()
    original_height, original_width = original.shape[:2]
    
    # Preprocess: grayscale + resize (same as evaluation scripts)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    height, width = gray.shape
    
    if width > 1000:
        scale = 1000 / width
        new_width = 1000
        new_height = int(height * scale)
        processed = cv2.resize(gray, (new_width, new_height), interpolation=cv2.INTER_AREA)
    else:
        processed = gray.copy()
        new_width = width
        new_height = height
    
    return original, processed, (original_width, original_height), (new_width, new_height)

def create_comparison_image(original, processed, original_size, processed_size):
    """Create a side-by-side comparison image"""
    # Convert grayscale to BGR for display
    processed_bgr = cv2.cvtColor(processed, cv2.COLOR_GRAY2BGR)
    
    # Resize original to match processed height for comparison
    orig_height, orig_width = original.shape[:2]
    proc_height, proc_width = processed.shape[:2]
    
    # Scale original to match processed height
    scale = proc_height / orig_height
    new_orig_width = int(orig_width * scale)
    original_resized = cv2.resize(original, (new_orig_width, proc_height))
    
    # Create side-by-side image
    comparison = np.hstack([original_resized, processed_bgr])
    
    # Add labels
    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = 0.7
    thickness = 2
    color = (0, 255, 0)  # Green
    
    # Label original
    cv2.putText(comparison, f'Original ({original_size[0]}x{original_size[1]})', 
                (10, 30), font, font_scale, color, thickness)
    
    # Label processed
    cv2.putText(comparison, f'Processed Grayscale+Resize ({processed_size[0]}x{processed_size[1]})', 
                (new_orig_width + 10, 30), font, font_scale, color, thickness)
    
    return comparison

def main():
    # Get dataset path
    script_dir = Path(__file__).parent
    dataset_path = script_dir / 'dataset'
    
    if not dataset_path.exists():
        print(f"Error: Dataset directory not found: {dataset_path}")
        return
    
    # Get all image files
    image_files = list(dataset_path.glob('*.jpg')) + list(dataset_path.glob('*.jpeg'))
    
    if len(image_files) < 3:
        print(f"Error: Need at least 3 images, found {len(image_files)}")
        return
    
    # Select 3 random images
    selected_images = random.sample(image_files, 3)
    
    # Create output directory
    output_dir = script_dir / 'preprocessing_samples'
    output_dir.mkdir(exist_ok=True)
    
    print("Processing 3 random images...")
    print("=" * 60)
    
    for i, image_path in enumerate(selected_images, 1):
        print(f"\n[{i}/3] Processing: {image_path.name}")
        
        try:
            # Preprocess image
            original, processed, orig_size, proc_size = preprocess_image(image_path)
            
            # Create comparison
            comparison = create_comparison_image(original, processed, orig_size, proc_size)
            
            # Save individual images
            orig_output = output_dir / f"{image_path.stem}_original.jpg"
            proc_output = output_dir / f"{image_path.stem}_processed.jpg"
            comp_output = output_dir / f"{image_path.stem}_comparison.jpg"
            
            cv2.imwrite(str(orig_output), original)
            cv2.imwrite(str(proc_output), processed)
            cv2.imwrite(str(comp_output), comparison)
            
            print(f"  Original size: {orig_size[0]}x{orig_size[1]} pixels")
            print(f"  Processed size: {proc_size[0]}x{proc_size[1]} pixels")
            print(f"  Saved to: {comp_output.name}")
            
        except Exception as e:
            print(f"  Error processing {image_path.name}: {e}")
    
    print("\n" + "=" * 60)
    print(f"All comparison images saved to: {output_dir}")
    print("\nFiles created:")
    print("  - *_original.jpg: Original color images")
    print("  - *_processed.jpg: Preprocessed grayscale+resized images")
    print("  - *_comparison.jpg: Side-by-side comparison images")

if __name__ == '__main__':
    main()

