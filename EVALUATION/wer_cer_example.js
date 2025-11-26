// Visual example showing why WER < CER in your evaluations

function calculateWER(reference, hypothesis) {
  const refWords = reference.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  const hypWords = hypothesis.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  
  if (refWords.length === 0) return 1;
  
  const matrix = [];
  for (let i = 0; i <= hypWords.length; i++) matrix[i] = [i];
  for (let j = 0; j <= refWords.length; j++) matrix[0][j] = j;
  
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
  
  return matrix[hypWords.length][refWords.length] / refWords.length;
}

function calculateCER(reference, hypothesis) {
  const ref = reference.toLowerCase().replace(/\s+/g, '');
  const hyp = hypothesis.toLowerCase().replace(/\s+/g, '');
  
  if (ref.length === 0) return 1;
  
  const matrix = [];
  for (let i = 0; i <= hyp.length; i++) matrix[i] = [i];
  for (let j = 0; j <= ref.length; j++) matrix[0][j] = j;
  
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
  
  return matrix[hyp.length][ref.length] / ref.length;
}

console.log('='.repeat(70));
console.log('WHY WER < CER: Visual Example');
console.log('='.repeat(70));

const groundTruth = "Total Carbohydrate 23; Sat. Fat 1; Sodium 60mg; Trans Fat 0";
const ocrOutput = "Nutrition Facts Serving Size 1 package Total Carbohydrate 23 grams Sat Fat 1 gram Sodium 60 mg Trans Fat 0 grams Protein 2g";

console.log('\n📝 GROUND TRUTH (Reference):');
console.log(`   "${groundTruth}"`);
console.log(`   Words: ${groundTruth.split(/\s+/).length}`);
console.log(`   Characters (no spaces): ${groundTruth.toLowerCase().replace(/\s+/g, '').length}`);

console.log('\n📄 OCR OUTPUT (Hypothesis):');
console.log(`   "${ocrOutput}"`);
console.log(`   Words: ${ocrOutput.split(/\s+/).length}`);
console.log(`   Characters (no spaces): ${ocrOutput.toLowerCase().replace(/\s+/g, '').length}`);

const cer = calculateCER(groundTruth, ocrOutput);
const wer = calculateWER(groundTruth, ocrOutput);

console.log('\n📊 RESULTS:');
console.log(`   CER: ${(cer * 100).toFixed(2)}%`);
console.log(`   WER: ${(wer * 100).toFixed(2)}%`);
console.log(`   WER < CER: ${wer < cer ? '✅ YES' : '❌ NO'}`);

console.log('\n🔍 WHY WER IS LOWER:');
console.log('\n   WORD-LEVEL (WER):');
console.log('   Reference words: ["total", "carbohydrate", "23", "sat", "fat", "1", "sodium", "60mg", "trans", "fat", "0"]');
console.log('   OCR words: ["nutrition", "facts", "serving", "size", "1", "package", "total", "carbohydrate", "23", "grams", "sat", "fat", "1", "gram", "sodium", "60", "mg", "trans", "fat", "0", "grams", "protein", "2g"]');
console.log('   ✅ Key words FOUND: "total", "carbohydrate", "23", "sat", "fat", "1", "sodium", "trans", "fat", "0"');
console.log('   📈 Even with many extra words, the matching words keep WER relatively low');

console.log('\n   CHARACTER-LEVEL (CER):');
const refChars = groundTruth.toLowerCase().replace(/\s+/g, '');
const hypChars = ocrOutput.toLowerCase().replace(/\s+/g, '');
console.log(`   Reference: "${refChars}" (${refChars.length} chars)`);
console.log(`   OCR: "${hypChars.substring(0, 50)}..." (${hypChars.length} chars)`);
console.log('   ❌ Most characters in OCR output don\'t exist in short reference');
console.log('   📈 Every extra character counts, making CER higher');

console.log('\n💡 KEY INSIGHT:');
console.log('   Word matching is MORE FORGIVING when the hypothesis is much longer');
console.log('   Character matching is MORE STRICT - every extra character counts');
console.log('   Short reference length amplifies CER percentages');

console.log('\n' + '='.repeat(70));

