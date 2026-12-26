import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRankingSpokenSummary,
  getSampleBasketItems,
  rankFoodsForProfile,
  SAMPLE_BASKETS,
} from './foodRanker';
import { HealthProfile, LookupResultItem } from '../types/health';

const bpDiabetesProfile: HealthProfile = {
  name: 'Saravanan',
  age: 46,
  conditions: ['High blood pressure', 'Type 2 diabetes'],
  goals: ['Lower sodium intake', 'Reduce added sugar', 'Higher fiber'],
  allergies: ['Peanuts'],
  dietaryPreferences: [],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

test('all 3 sample baskets contain exactly 8 real Indian database items', () => {
  assert.equal(SAMPLE_BASKETS.length, 3);
  for (const basket of SAMPLE_BASKETS) {
    const items = getSampleBasketItems(basket.id);
    assert.equal(items.length, 8, `Expected 8 items in ${basket.id}, got ${items.length}`);
  }
});

test('ranks 8 South Indian foods best-to-worst for BP + diabetes profile', () => {
  const items = getSampleBasketItems('south-indian-8');
  const ranked = rankFoodsForProfile(items, bpDiabetesProfile);

  assert.equal(ranked.length, 8);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[7].rank, 8);

  // Ensure monotonically descending scores
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].score >= ranked[i].score);
    assert.ok(ranked[i].score >= 0 && ranked[i].score <= 100);
  }

  // Healthy fiber-rich items should clearly outrank mysore pak & murukku
  const sundal = ranked.find((r) => r.item.barcode === 'snack-sundal');
  const ragiDosa = ranked.find((r) => r.item.barcode === 'south-ragi-dosa');
  const mysorePak = ranked.find((r) => r.item.barcode === 'sweet-mysore-pak');
  assert.ok(sundal && ragiDosa && mysorePak);
  assert.ok(sundal.score > mysorePak.score);
  assert.ok(ragiDosa.score > mysorePak.score);
  assert.ok(mysorePak.tier === 'limit' || mysorePak.tier === 'avoid');
});

test('ranks allergen conflict item last as avoid', () => {
  const items = getSampleBasketItems('groceries-8');
  const ranked = rankFoodsForProfile(items, bpDiabetesProfile);
  const peanuts = ranked.find((r) => r.item.barcode === 'groc-peanuts-raw');
  assert.ok(peanuts);
  assert.equal(peanuts.tier, 'avoid');
  assert.equal(peanuts.hasAllergenConflict, true);
  assert.equal(peanuts.rank, 8);
});

test('penalizes heavy meat item for BP profile and builds personalized spoken summary', () => {
  const heavyMeat: LookupResultItem = {
    barcode: 'custom-mutton',
    productName: 'Mutton Biryani',
    brand: 'Custom',
    category: 'meal',
    ingredientsText: 'Mutton, rice, ghee, salt',
    allergens: [],
    nutrition: {
      basis: 'per_100g',
      servingSize: '250 g',
      caloriesKcal: 215,
      proteinG: 11,
      carbsG: 22,
      sugarsG: 1,
      fiberG: 1,
      fatG: 9,
      saturatedFatG: 4.5,
      sodiumMg: 540,
    },
    sourceUrl: null,
    imageUrl: null,
    hasCompleteMacros: true,
    sourceName: 'Custom',
  };

  const items = [...getSampleBasketItems('fruits-snacks-8').slice(0, 7), heavyMeat];
  const ranked = rankFoodsForProfile(items, bpDiabetesProfile);
  const meatRank = ranked.find((r) => r.item.barcode === 'custom-mutton');
  assert.ok(meatRank);
  assert.ok(meatRank.reasons.some((r) => r.toLowerCase().includes('heavy meat')));

  const funnyTa = buildRankingSpokenSummary(ranked, bpDiabetesProfile, 'ta', 'funny');
  assert.ok(funnyTa.includes('Saravanan'));
  assert.ok(funnyTa.includes('8'));

  const proEn = buildRankingSpokenSummary(ranked, bpDiabetesProfile, 'en', 'professional');
  assert.ok(proEn.includes('Out of 8 items'));
});

test('uses recorded vitals and family history to tighten ranking scores', () => {
  const highSugarFood: LookupResultItem = {
    barcode: 'custom-sweet',
    productName: 'Sweet Mango Drink',
    brand: 'Custom',
    category: 'beverage',
    ingredientsText: 'Water, mango pulp, sugar',
    allergens: [],
    nutrition: {
      basis: 'per_100g',
      servingSize: '200 ml',
      caloriesKcal: 90,
      proteinG: 0.5,
      carbsG: 21,
      sugarsG: 19,
      fiberG: 0.2,
      fatG: 0,
      saturatedFatG: 0,
      sodiumMg: 20,
    },
    sourceUrl: null,
    imageUrl: null,
    hasCompleteMacros: true,
    sourceName: 'Custom',
  };

  const baselineProfile: HealthProfile = {
    name: 'Test',
    age: 35,
    conditions: [],
    goals: [],
    allergies: [],
    dietaryPreferences: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const vitalsProfile: HealthProfile = {
    ...baselineProfile,
    vitals: { hba1cPct: 7.4 },
    familyHistory: ['Type 2 diabetes'],
  };

  const baseScore = rankFoodsForProfile([highSugarFood], baselineProfile)[0].score;
  const vitalsScore = rankFoodsForProfile([highSugarFood], vitalsProfile)[0].score;
  assert.ok(vitalsScore < baseScore, `Expected vitalsScore (${vitalsScore}) < baseScore (${baseScore})`);
});
