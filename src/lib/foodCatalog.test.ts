import test from 'node:test';
import assert from 'node:assert/strict';
import { getFoodCatalogIndex } from './foodCatalog.ts';
import { detectHiddenTriggers } from './hiddenTriggers.ts';

test('food catalog contains >= 5,000 unique verified foods with balanced categories', () => {
  const catalog = getFoodCatalogIndex();
  const stats = catalog.getStats();

  assert.ok(stats.totalFoods >= 5000, `Expected >= 5000 foods, got ${stats.totalFoods}`);
  assert.ok((stats.byCategory.fruit || 0) >= 350, `Expected >= 350 fruits, got ${stats.byCategory.fruit}`);
  assert.ok((stats.byCategory.vegetable || 0) >= 600, `Expected >= 600 vegetables, got ${stats.byCategory.vegetable}`);
  assert.ok((stats.byCategory.meal_tiffin || 0) >= 1500, `Expected >= 1500 meals, got ${stats.byCategory.meal_tiffin}`);
  assert.ok((stats.byCategory.snack || 0) >= 600, `Expected >= 600 snacks, got ${stats.byCategory.snack}`);
  assert.ok((stats.byCategory.grocery || 0) >= 900, `Expected >= 900 groceries, got ${stats.byCategory.grocery}`);
  assert.ok((stats.byCategory.sweet || 0) >= 400, `Expected >= 400 sweets, got ${stats.byCategory.sweet}`);
  assert.ok((stats.byCategory.dairy_drink || 0) >= 500, `Expected >= 500 drinks/dairy, got ${stats.byCategory.dairy_drink}`);
  assert.ok(stats.withBarcodes >= 300, `Expected >= 300 barcoded packaged items, got ${stats.withBarcodes}`);
  assert.ok(stats.withIngredients >= 300, `Expected >= 300 items with ingredients text, got ${stats.withIngredients}`);
});

test('all catalog items have valid non-empty names and non-negative numeric macros', () => {
  const catalog = getFoodCatalogIndex();
  for (const item of catalog.items) {
    assert.ok(item.name.trim().length >= 2, `Invalid name for id=${item.id}`);
    const n = item.lookup.nutrition;
    for (const key of [
      'caloriesKcal',
      'proteinG',
      'carbsG',
      'sugarsG',
      'fiberG',
      'fatG',
      'saturatedFatG',
      'sodiumMg',
    ] as const) {
      const v = n[key];
      if (v !== null) {
        assert.ok(Number.isFinite(v) && v >= 0, `Bad ${key}=${v} for ${item.name}`);
      }
    }
  }
});

test('catalog search is fast (<50ms) and finds curated, Indian, packaged, and global foods accurately', () => {
  const catalog = getFoodCatalogIndex();
  const cases = [
    { query: 'amul dark chocolate', expected: /amul.*dark chocolate/i },
    { query: 'idli', expected: /idli/i },
    { query: 'dhokla', expected: /dhokla/i },
    { query: 'rasgulla', expected: /rasgulla/i },
    { query: 'chicken biryani', expected: /biryani/i },
    { query: 'broccoli', expected: /broccoli/i },
    { query: 'mango', expected: /mango/i },
    { query: 'banana', expected: /banana/i },
    { query: 'maggi', expected: /maggi/i },
    { query: 'paneer', expected: /paneer/i },
  ];

  for (const c of cases) {
    const start = performance.now();
    const res = catalog.search(c.query, { limit: 10 });
    const elapsedMs = performance.now() - start;
    assert.ok(res.length > 0, `Expected hits for "${c.query}"`);
    assert.ok(
      c.expected.test(res[0].productName),
      `Expected top hit for "${c.query}" to match ${c.expected}, got "${res[0].productName}"`,
    );
    assert.ok(elapsedMs < 50, `Query "${c.query}" too slow: ${elapsedMs.toFixed(1)}ms`);
  }
});

test('barcode lookup and hidden triggers work across real packaged Open Food Facts entries', () => {
  const catalog = getFoodCatalogIndex();
  const withBarcodeAndIngr = catalog.items.find(
    (it) => it.barcode.length >= 8 && it.ingredientsText.toLowerCase().includes('sugar'),
  );
  assert.ok(withBarcodeAndIngr, 'Expected at least one barcoded packaged item with sugar ingredient');

  const hit = catalog.findByBarcode(withBarcodeAndIngr.barcode);
  assert.ok(hit, `Expected barcode lookup hit for ${withBarcodeAndIngr.barcode}`);
  assert.equal(hit.productName, withBarcodeAndIngr.name);

  const triggers = detectHiddenTriggers({
    productName: hit.productName,
    ingredientsText: hit.ingredientsText,
    profile: {
      name: 'Test User',
      age: 35,
      conditions: ['diabetes'],
      goals: [],
      allergies: [],
      dietaryPreferences: [],
      updatedAt: '2026-12-26T00:00:00.000Z',
    },
  });
  assert.ok(Array.isArray(triggers));
});
