// Test script to verify WER calculation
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

// Test cases
console.log('Test 1: Simple case');
const ref1 = "Total Carbohydrate 23";
const hyp1 = "Total Carbohydrate 23";
const cer1 = calculateCER(ref1, hyp1);
const wer1 = calculateWER(ref1, hyp1);
console.log(`CER: ${cer1}, WER: ${wer1}`);

console.log('\nTest 2: One word error');
const ref2 = "Total Carbohydrate 23";
const hyp2 = "Total Carbohydrate 24";
const cer2 = calculateCER(ref2, hyp2);
const wer2 = calculateWER(ref2, hyp2);
console.log(`CER: ${cer2}, WER: ${wer2}`);

console.log('\nTest 3: Ground truth vs longer OCR (realistic case)');
const ref3 = "Total Carbohydrate 23; Sat. Fat 1; Sodium 60mg; Trans Fat 0";
const hyp3 = "Nutrition Facts Serving Size 1 package Total Carbohydrate 23 grams Sat Fat 1 gram Sodium 60 mg Trans Fat 0 grams";
const cer3 = calculateCER(ref3, hyp3);
const wer3 = calculateWER(ref3, hyp3);
console.log(`Reference (${ref3.split(/\s+/).length} words): ${ref3}`);
console.log(`Hypothesis (${hyp3.split(/\s+/).length} words): ${hyp3.substring(0, 80)}...`);
console.log(`CER: ${(cer3 * 100).toFixed(2)}%, WER: ${(wer3 * 100).toFixed(2)}%`);

console.log('\nTest 4: Many extra words in hypothesis');
const ref4 = "Total Carbohydrate 23";
const hyp4 = "Nutrition Facts Serving Size Total Carbohydrate 23 grams Dietary Fiber";
const cer4 = calculateCER(ref4, hyp4);
const wer4 = calculateWER(ref4, hyp4);
console.log(`Reference (${ref4.split(/\s+/).length} words): ${ref4}`);
console.log(`Hypothesis (${hyp4.split(/\s+/).length} words): ${hyp4}`);
console.log(`CER: ${(cer4 * 100).toFixed(2)}%, WER: ${(wer4 * 100).toFixed(2)}%`);

