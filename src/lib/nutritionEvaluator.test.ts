import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutoGraspSpokenMessage,
  evaluateFoodAgainstProfile,
  getConfidenceLabel,
  getSourceDisplayLabel,
  localizeProductNameForTamil,
} from './nutritionEvaluator';
import { HealthProfile } from '../types/health';

const baseProfile: HealthProfile = {
  name: 'Alex',
  age: 38,
  conditions: ['High blood pressure', 'Type 2 diabetes'],
  goals: ['Lower sodium intake', 'Reduce added sugar', 'Higher fiber'],
  allergies: ['Peanuts', 'Milk / Dairy'],
  dietaryPreferences: ['Vegetarian'],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

test('confidence label thresholds map correctly', () => {
  assert.equal(getConfidenceLabel(0.92), 'High');
  assert.equal(getConfidenceLabel(0.65), 'Medium');
  assert.equal(getConfidenceLabel(0.32), 'Low');
});

test('source display labels distinguish verified data from AI estimates', () => {
  assert.equal(getSourceDisplayLabel('verified_database'), 'Verified database');
  assert.equal(getSourceDisplayLabel('product_label'), 'Product label OCR');
  assert.equal(getSourceDisplayLabel('ai_estimate'), 'AI estimate');
  assert.equal(getSourceDisplayLabel('unavailable'), 'Nutrition unavailable');
});

test('flags allergen conflict and speaks caution message', () => {
  const result = evaluateFoodAgainstProfile({
    id: 'eval-1',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'lookup',
    profile: baseProfile,
    product: {
      productName: 'Peanut Granola Bar',
      brand: 'Example Brand',
      category: 'Snacks',
      barcode: '123456',
      confidence: 0.95,
      confidenceLabel: 'High',
      ingredientsText: 'Rolled oats, roasted peanuts, honey, sea salt',
      detectedAllergens: ['peanuts'],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'per_100g',
      servingSize: '40 g',
      caloriesKcal: 450,
      proteinG: 10,
      carbsG: 58,
      sugarsG: 20,
      fiberG: 6,
      fatG: 18,
      saturatedFatG: 3,
      sodiumMg: 240,
    },
    provenance: {
      source: 'verified_database',
      label: 'Verified database',
      databaseName: 'Open Food Facts',
      barcode: '123456',
      sourceUrl: null,
      note: 'Retrieved from Open Food Facts.',
    },
  });

  assert.equal(result.verdict, 'avoid');
  assert.equal(result.findings[0]?.severity, 'avoid');
  assert.ok(result.findings.some((f) => f.category === 'allergen' && f.severity === 'avoid'));
  assert.ok(result.spokenMessage.includes('Caution'));
  assert.ok(result.spokenMessage.toLowerCase().includes('peanuts'));
});

test('flags high sodium and high sugar without unsupported medical claims', () => {
  const result = evaluateFoodAgainstProfile({
    id: 'eval-2',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'lookup',
    profile: baseProfile,
    product: {
      productName: 'Savory Bottled Sauce',
      brand: null,
      category: 'Condiments',
      barcode: '654321',
      confidence: 0.88,
      confidenceLabel: 'High',
      ingredientsText: 'Tomatoes, sugar, salt, spices',
      detectedAllergens: [],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'per_100g',
      servingSize: '30 g',
      caloriesKcal: 120,
      proteinG: 2,
      carbsG: 24,
      sugarsG: 19,
      fiberG: 1.5,
      fatG: 0.5,
      saturatedFatG: 0,
      sodiumMg: 820,
    },
    provenance: {
      source: 'verified_database',
      label: 'Verified database',
      databaseName: 'Open Food Facts',
      barcode: '654321',
      sourceUrl: null,
      note: 'Retrieved from Open Food Facts.',
    },
  });

  assert.equal(result.verdict, 'caution');
  assert.ok(result.findings.some((f) => f.id === 'sodium-high'));
  assert.ok(result.findings.some((f) => f.id === 'sugar-high'));
  assert.ok(!result.summary.toLowerCase().includes('diagnos'));
  assert.ok(!result.summary.toLowerCase().includes('cure'));
});

test('marks AI estimate clearly and returns limited_data when nutrition unavailable', () => {
  const aiResult = evaluateFoodAgainstProfile({
    id: 'eval-3',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'camera',
    profile: baseProfile,
    product: {
      productName: 'Plain Steamed Broccoli',
      brand: null,
      category: 'Produce',
      barcode: null,
      confidence: 0.81,
      confidenceLabel: 'High',
      ingredientsText: 'Broccoli',
      detectedAllergens: [],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'per_100g',
      servingSize: null,
      caloriesKcal: 35,
      proteinG: 2.4,
      carbsG: 7.2,
      sugarsG: 1.4,
      fiberG: 3.3,
      fatG: 0.4,
      saturatedFatG: 0.1,
      sodiumMg: 41,
    },
    provenance: {
      source: 'ai_estimate',
      label: 'AI estimate',
      databaseName: null,
      barcode: null,
      sourceUrl: null,
      note: 'Estimated from image.',
    },
  });

  assert.equal(aiResult.verdict, 'suitable');
  assert.ok(aiResult.findings.some((f) => f.id === 'source-ai'));
  assert.ok(aiResult.spokenMessage.includes('AI estimate'));

  const missingResult = evaluateFoodAgainstProfile({
    id: 'eval-4',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'camera',
    profile: baseProfile,
    product: {
      productName: 'Mystery Packaged Snack',
      brand: null,
      category: null,
      barcode: null,
      confidence: 0.42,
      confidenceLabel: 'Low',
      ingredientsText: null,
      detectedAllergens: [],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'unknown',
      servingSize: null,
      caloriesKcal: null,
      proteinG: null,
      carbsG: null,
      sugarsG: null,
      fiberG: null,
      fatG: null,
      saturatedFatG: null,
      sodiumMg: null,
    },
    provenance: {
      source: 'unavailable',
      label: 'Nutrition unavailable',
      databaseName: null,
      barcode: null,
      sourceUrl: null,
      note: 'No database entry.',
    },
  });

  assert.equal(missingResult.verdict, 'limited_data');
});

test('generates Tamil spoken feedback with localized fruit name and real nutrition figures', () => {
  assert.equal(localizeProductNameForTamil('Fresh Red Apple'), 'சிவப்பு ஆப்பிள்');
  assert.equal(localizeProductNameForTamil('Green Guava'), 'கொய்யாப்பழம்');

  const guavaRecord = evaluateFoodAgainstProfile({
    id: 'eval-ta-1',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'auto_grasp',
    profile: baseProfile,
    language: 'ta',
    product: {
      productName: 'Fresh Guava',
      brand: null,
      category: 'Fruit',
      barcode: null,
      confidence: 0.9,
      confidenceLabel: 'High',
      ingredientsText: 'Guava',
      detectedAllergens: [],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'per_100g',
      servingSize: '100 g',
      caloriesKcal: 68,
      proteinG: 2.6,
      carbsG: 14,
      sugarsG: 8.9,
      fiberG: 5.4,
      fatG: 1,
      saturatedFatG: 0.3,
      sodiumMg: 2,
    },
    provenance: {
      source: 'ai_estimate',
      label: 'AI estimate',
      databaseName: null,
      barcode: null,
      sourceUrl: null,
      note: 'Estimated.',
    },
  });

  assert.equal(guavaRecord.language, 'ta');
  assert.ok(guavaRecord.spokenMessage.includes('கொய்யாப்பழம்'));
  const autoSpoken = buildAutoGraspSpokenMessage(guavaRecord, 'ta');
  assert.ok(autoSpoken.includes('கொய்யாப்பழம்'));
  assert.ok(autoSpoken.includes('68 கலோரி'));
  assert.ok(!autoSpoken.includes('Pause for a moment'));
});

test('generates personalized funny Tamil and English messages for high sugar and BP heavy meat', () => {
  const sugarProfile: HealthProfile = {
    ...baseProfile,
    name: 'Saravanan',
    allergies: [],
    dietaryPreferences: [],
  };

  const highSugarFunnyTa = evaluateFoodAgainstProfile({
    id: 'eval-funny-sugar-ta',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'lookup',
    profile: sugarProfile,
    language: 'ta',
    voiceTone: 'funny',
    product: {
      productName: 'Mysore Pak',
      brand: null,
      category: 'Sweets',
      barcode: null,
      confidence: 1,
      confidenceLabel: 'High',
      ingredientsText: 'Sugar, ghee, gram flour',
      detectedAllergens: [],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'per_100g',
      servingSize: '50 g',
      caloriesKcal: 480,
      proteinG: 6,
      carbsG: 54,
      sugarsG: 42,
      fiberG: 1,
      fatG: 26,
      saturatedFatG: 14,
      sodiumMg: 40,
    },
    provenance: {
      source: 'verified_database',
      label: 'Verified database',
      databaseName: 'Indian Food Reference',
      barcode: null,
      sourceUrl: null,
      note: 'Ref.',
    },
  });

  assert.equal(highSugarFunnyTa.voiceTone, 'funny');
  assert.ok(highSugarFunnyTa.spokenMessage.includes('Saravanan'));
  assert.ok(highSugarFunnyTa.spokenMessage.includes('சுகர்'));
  assert.ok(highSugarFunnyTa.spokenMessage.includes('தேவைதானா'));

  const heavyMeatFunnyTa = evaluateFoodAgainstProfile({
    id: 'eval-funny-bp-ta',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'lookup',
    profile: sugarProfile,
    language: 'ta',
    voiceTone: 'funny',
    product: {
      productName: 'Mutton Biryani',
      brand: null,
      category: 'Meal',
      barcode: null,
      confidence: 1,
      confidenceLabel: 'High',
      ingredientsText: 'Mutton, basmati rice, ghee, salt, spices',
      detectedAllergens: [],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'per_100g',
      servingSize: '250 g',
      caloriesKcal: 210,
      proteinG: 11,
      carbsG: 22,
      sugarsG: 1,
      fiberG: 1,
      fatG: 9,
      saturatedFatG: 4.5,
      sodiumMg: 540,
    },
    provenance: {
      source: 'ai_estimate',
      label: 'AI estimate',
      databaseName: null,
      barcode: null,
      sourceUrl: null,
      note: 'Est.',
    },
  });

  assert.ok(heavyMeatFunnyTa.spokenMessage.includes('Saravanan'));
  assert.ok(heavyMeatFunnyTa.spokenMessage.includes('பி.பி.'));
  assert.ok(heavyMeatFunnyTa.spokenMessage.includes('புயல்'));

  const healthyFunnyEn = evaluateFoodAgainstProfile({
    id: 'eval-funny-ok-en',
    createdAt: '2026-01-01T12:00:00.000Z',
    inputMode: 'lookup',
    profile: sugarProfile,
    language: 'en',
    voiceTone: 'funny',
    product: {
      productName: 'Fresh Guava',
      brand: null,
      category: 'Fruit',
      barcode: null,
      confidence: 1,
      confidenceLabel: 'High',
      ingredientsText: 'Guava',
      detectedAllergens: [],
      nutritionLabelVisible: false,
    },
    nutrition: {
      basis: 'per_100g',
      servingSize: '100 g',
      caloriesKcal: 68,
      proteinG: 2.6,
      carbsG: 14,
      sugarsG: 8.9,
      fiberG: 5.4,
      fatG: 1,
      saturatedFatG: 0.3,
      sodiumMg: 2,
    },
    provenance: {
      source: 'verified_database',
      label: 'Verified database',
      databaseName: 'Indian Food Reference',
      barcode: null,
      sourceUrl: null,
      note: 'Ref.',
    },
  });

  assert.ok(healthyFunnyEn.spokenMessage.includes('Saravanan'));
  assert.ok(healthyFunnyEn.spokenMessage.toLowerCase().includes('nice pick'));
});
