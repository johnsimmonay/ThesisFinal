# CER and WER Evaluation Explanation

## What's Being Compared

### Reference (Ground Truth Text)
From `ground_truth.csv`, the `ground_truth_text` column contains a **short summary string** like:
```
"Total Carbohydrate 23; Sat. Fat 1; Sodium 60mg; Trans Fat 0"
```

This is typically:
- **Length**: ~30-60 characters
- **Words**: ~8-12 words
- **Content**: Only the 4 key nutrition values manually extracted

### Hypothesis (OCR Output Text)
From the OCR engine (GCV/Tesseract/EasyOCR), the `text` field contains the **entire nutrition label text**:
```
"Nutrition Facts
Serving Size 1 package (28g)
Servings Per Container About 8

Amount Per Serving
Calories 150
Calories from Fat 60

% Daily Value*

Total Fat 7g                   11%
  Saturated Fat 1g              5%
  Trans Fat 0g
Cholesterol 0mg                0%
Sodium 60mg                    3%
Total Carbohydrate 23g          8%
  Dietary Fiber 2g              8%
  Sugars 1g
Protein 2g

Vitamin A 0%  •  Vitamin C 0%
Calcium 0%    •  Iron 0%

*Percent Daily Values are based on a 2000 calorie diet."
```

This is typically:
- **Length**: 500-2000+ characters
- **Words**: 100-300+ words
- **Content**: Complete nutrition facts panel with all nutrients, percentages, serving information, etc.

## The Problem

**CER (Character Error Rate)** and **WER (Word Error Rate)** are comparing:
- A **10-word summary** (ground truth)
- Against a **200-word full text** (OCR output)

### Why This Is Problematic

1. **Length Mismatch**: The ground truth is ~50 characters, OCR output is ~1000 characters
2. **Content Mismatch**: Ground truth only has 4 values, OCR has the entire label
3. **Meaningless Metrics**: High error rates don't indicate OCR quality - they indicate the texts are fundamentally different

### Example Calculation

**Ground Truth**: `"Total Carbohydrate 23; Sat. Fat 1; Sodium 60mg; Trans Fat 0"` (49 chars, 10 words)

**OCR Output**: Full nutrition label (e.g., 1200 chars, 180 words)

**CER Calculation**:
- Removes all spaces from both
- Calculates Levenshtein distance between the short string and the long string
- Divides by ground truth length
- Result: High error rate because most of the OCR text doesn't match the short summary

**WER Calculation**:
- Splits both into words
- Calculates Levenshtein distance on word sequences
- Divides by number of words in ground truth
- Result: Very high error rate because OCR has 180 words vs ground truth's 10 words

## What These Metrics Actually Measure

In this context, CER and WER are **NOT** measuring:
- ❌ OCR accuracy
- ❌ How well OCR reads the nutrition label
- ❌ OCR quality

They are measuring:
- ✅ How much the **full OCR output** differs from a **short summary**
- ✅ The "distance" between a 10-word summary and a 200-word full text

## More Meaningful Metrics

The **field-level accuracy** metrics are much more meaningful:
- `totalCarb_accuracy`: Does the extracted Total Carbohydrate value match?
- `satFat_accuracy`: Does the extracted Saturated Fat value match?
- `sodium_accuracy`: Does the extracted Sodium value match?
- `transFat_accuracy`: Does the extracted Trans Fat value match?

These compare:
- **Extracted value from OCR** (e.g., `23`) 
- **Ground truth value** (e.g., `23`)

This is a fair comparison because both are single numeric values.

## Recommendation

**For evaluating OCR quality**, focus on:
1. **Field-level accuracy** - Most meaningful
2. **Precision, Recall, F1** - For field extraction performance
3. **Processing time** - For performance comparison

**CER and WER** in this context are not useful metrics because they compare fundamentally different texts (summary vs full label).

## Alternative Approach (If You Want Meaningful CER/WER)

To get meaningful CER/WER, you would need to:
1. Manually transcribe the **entire** nutrition label text as ground truth
2. Compare the full OCR output against the full ground truth transcription
3. This would require creating a new ground truth CSV with complete label transcriptions

This would be much more work but would give meaningful character/word error rates.

