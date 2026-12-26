import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeCatalogMatch } from './catalogMatchGuard.ts';
import { LookupResultItem } from '../types/health.ts';

function makeItem(productName: string, brand: string | null = null): LookupResultItem {
  return {
    barcode: '',
    productName,
    brand,
    category: null,
    ingredientsText: null,
    allergens: [],
    nutrition: {
      basis: 'per_100g',
      servingSize: '100 g',
      caloriesKcal: 100,
      proteinG: 5,
      carbsG: 10,
      sugarsG: 2,
      fiberG: 1,
      fatG: 3,
      saturatedFatG: 1,
      sodiumMg: 50,
    },
    sourceUrl: null,
    imageUrl: null,
    hasCompleteMacros: true,
  };
}

test('rejects lookalike brand/food hijacks like Raja -> Rajma or Red Beans', () => {
  assert.equal(
    isSafeCatalogMatch('Raja', 'Raja', makeItem('Rajma Masala (Red Kidney Bean Curry)', 'North India')),
    false,
  );
  assert.equal(
    isSafeCatalogMatch('Raja biscuit', 'Raja', makeItem('Cadbury Oreo Chocolate Sandwich Biscuit', 'Pan-India')),
    false,
  );
  assert.equal(
    isSafeCatalogMatch(
      'red beans',
      null,
      makeItem('Restaurant, Latino, Arroz con habichuelas colorados (Rice And Red Beans)', 'Global'),
    ),
    false,
  );
});

test('rejects chocolate and dietary variant conflicts', () => {
  assert.equal(
    isSafeCatalogMatch('Amul Milk Chocolate', 'Amul', makeItem('Amul Dark Chocolate (55% Cocoa)', 'Pan-India')),
    false,
  );
  assert.equal(
    isSafeCatalogMatch('Amul Sugar Free Dark Chocolate', 'Amul', makeItem('Amul Dark Chocolate (55% Cocoa)', 'Pan-India')),
    false,
  );
  assert.equal(
    isSafeCatalogMatch('Veg Biryani', null, makeItem('Chicken Biryani', 'South India')),
    false,
  );
});

test('accepts genuine exact and brand-aligned catalog matches', () => {
  assert.equal(
    isSafeCatalogMatch('Amul Dark Chocolate', 'Amul', makeItem('Amul Dark Chocolate (55% Cocoa)', 'Pan-India')),
    true,
  );
  assert.equal(
    isSafeCatalogMatch('Amul Sugar Free Dark Chocolate', 'Amul', makeItem('Amul Sugar Free Dark Chocolate (55% Cocoa)', 'Pan-India')),
    true,
  );
  assert.equal(
    isSafeCatalogMatch('Fresh Guava', null, makeItem('Guava (Amrood / Koyya)', 'Pan-India')),
    true,
  );
  assert.equal(
    isSafeCatalogMatch('Idli', null, makeItem('Idli (Steamed Rice & Lentil Cake)', 'South India')),
    true,
  );
});
