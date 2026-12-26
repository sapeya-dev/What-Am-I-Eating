import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateGeneticTriggers,
  resolveFamilyConditionGuides,
} from './geneticGuidance.ts';
import { NutritionFacts } from '../types/health.ts';

const EMPTY_NUTRITION: NutritionFacts = {
  basis: 'per_100g',
  servingSize: null,
  caloriesKcal: 120,
  proteinG: 3,
  carbsG: 15,
  sugarsG: 2,
  fiberG: 3,
  fatG: 4,
  saturatedFatG: 1,
  sodiumMg: 120,
};

test('resolveFamilyConditionGuides matches curated conditions and preserves custom entries', () => {
  const result = resolveFamilyConditionGuides([
    'Thyroid',
    'High blood pressure',
    'Hashimoto thyroiditis',
    'Iron deficiency anemia',
  ]);
  assert.deepEqual(
    result.matched.map((g) => g.id),
    ['thyroid', 'bp'],
  );
  assert.deepEqual(result.customEntries, ['Iron deficiency anemia']);
});

test('evaluateGeneticTriggers flags raw cabbage and soy for Thyroid family history', () => {
  const res = evaluateGeneticTriggers({
    productName: 'Raw Cabbage Soy Salad',
    ingredientsText: 'cabbage, tofu, soy sauce, lemon',
    nutrition: EMPTY_NUTRITION,
    familyHistory: ['Thyroid'],
  });
  assert.equal(res.findings.length, 1);
  assert.equal(res.findings[0].category, 'genetic');
  assert.match(res.findings[0].title, /Thyroid/i);
  assert.match(res.findings[0].title, /cabbage/i);
  assert.match(res.spokenNotesEn[0], /Thyroid/i);
  assert.match(res.spokenNotesTa[0], /Thyroid/i);
});

test('evaluateGeneticTriggers applies macro watch for family diabetes without duplicate personal condition', () => {
  const highSugar: NutritionFacts = { ...EMPTY_NUTRITION, sugarsG: 22 };
  const withFamilyOnly = evaluateGeneticTriggers({
    productName: 'Plain Sweet Drink',
    ingredientsText: 'water, flavor',
    nutrition: highSugar,
    familyHistory: ['Type 2 diabetes'],
    existingConditions: [],
  });
  assert.equal(withFamilyOnly.findings.length, 1);
  assert.match(withFamilyOnly.findings[0].title, /22\.0g sugar/);

  const withPersonalAlready = evaluateGeneticTriggers({
    productName: 'Plain Sweet Drink',
    ingredientsText: 'water, flavor',
    nutrition: highSugar,
    familyHistory: ['Type 2 diabetes'],
    existingConditions: ['Type 2 diabetes'],
  });
  assert.equal(withPersonalAlready.findings.length, 0);
});

test('evaluateGeneticTriggers returns empty when no family history is provided', () => {
  const res = evaluateGeneticTriggers({
    productName: 'Salted Chips',
    ingredientsText: 'potatoes, salt, palm oil',
    nutrition: EMPTY_NUTRITION,
    familyHistory: [],
  });
  assert.equal(res.findings.length, 0);
});
