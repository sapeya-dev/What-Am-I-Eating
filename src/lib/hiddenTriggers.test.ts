import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildHiddenTriggerSpokenNote,
  detectHiddenTriggers,
} from './hiddenTriggers';
import { HealthProfile } from '../types/health';

const diabetesBpProfile: HealthProfile = {
  name: 'Saravanan',
  age: 46,
  conditions: ['Type 2 diabetes', 'High blood pressure', 'Acid reflux'],
  goals: ['Reduce added sugar', 'Lower sodium intake'],
  allergies: ['Milk / Dairy'],
  dietaryPreferences: ['Gluten-free'],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

test('catches zero-sugar claim mismatch when sucrose or maltodextrin is listed', () => {
  const warnings = detectHiddenTriggers({
    productName: 'Zero Added Sugar Oats Cookie',
    ingredientsText: 'Whole wheat flour, maltodextrin, sucrose, glucose syrup, palm oil',
    profile: diabetesBpProfile,
  });

  const sugarWarn = warnings.find((w) => w.group === 'sugar');
  assert.ok(sugarWarn);
  assert.equal(sugarWarn.claimMismatch, true);
  assert.ok(sugarWarn.matchedTerms.includes('sucrose'));
  assert.ok(sugarWarn.matchedTerms.includes('glucose syrup'));
  assert.ok(sugarWarn.matchedTerms.includes('maltodextrin'));
  assert.ok(sugarWarn.title.toLowerCase().includes('zero'));

  const enSpoken = buildHiddenTriggerSpokenNote(warnings, 'en');
  assert.ok(enSpoken && enSpoken.toLowerCase().includes('sugar'));

  const taSpoken = buildHiddenTriggerSpokenNote(warnings, 'ta');
  assert.ok(taSpoken && taSpoken.includes('சுகர்'));
});

test('catches hidden sodium/BP, gluten, dairy, and acid reflux triggers across conditions', () => {
  const warnings = detectHiddenTriggers({
    productName: 'Spicy Instant Noodles',
    ingredientsText:
      'Refined wheat flour (maida), palm oil, disodium inosinate, monosodium glutamate, milk solids, citric acid',
    profile: diabetesBpProfile,
  });

  assert.ok(warnings.some((w) => w.group === 'sodium'));
  assert.ok(warnings.some((w) => w.group === 'gluten' && w.severity === 'avoid'));
  assert.ok(warnings.some((w) => w.group === 'dairy' && w.severity === 'avoid'));
  assert.ok(warnings.some((w) => w.group === 'digestive'));
});

test('catches sweeteners in zero-sugar drinks and avoids false positives on clean whole foods', () => {
  const cokeZeroWarnings = detectHiddenTriggers({
    productName: 'Coca-Cola Zero Sugar',
    ingredientsText: 'Carbonated Water, Caramel Colour, Phosphoric Acid, Aspartame, Acesulfame Potassium, Sodium Citrate',
    profile: diabetesBpProfile,
  });
  assert.ok(cokeZeroWarnings.some((w) => w.group === 'sweetener' && w.claimMismatch));
  assert.ok(cokeZeroWarnings.some((w) => w.group === 'sodium'));

  const guavaWarnings = detectHiddenTriggers({
    productName: 'Fresh Guava',
    ingredientsText: 'Fresh whole guava',
    profile: diabetesBpProfile,
  });
  assert.equal(guavaWarnings.length, 0);
});
