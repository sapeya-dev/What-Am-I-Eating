import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INDIAN_FOOD_DATABASE,
  INDIAN_FOOD_SOURCE_NAME,
  IndianFoodCategory,
  IndianFoodRegion,
} from '../data/indianFoods.ts';
import {
  findBestIndianFoodMatch,
  getIndianFoodCountsByRegion,
  searchIndianFoods,
} from './indianFoodSearch.ts';

test('database covers all regions and core food categories with valid macros', () => {
  assert.ok(INDIAN_FOOD_DATABASE.length >= 100, `Expected >=100 items, got ${INDIAN_FOOD_DATABASE.length}`);

  const counts = getIndianFoodCountsByRegion();
  const requiredRegions: IndianFoodRegion[] = [
    'South India',
    'North India',
    'West India',
    'East India',
    'Pan-India',
  ];
  for (const region of requiredRegions) {
    assert.ok(counts[region] >= 10, `Expected >=10 items for ${region}, got ${counts[region]}`);
  }
  assert.equal(counts.Total, INDIAN_FOOD_DATABASE.length);

  const presentCategories = new Set(INDIAN_FOOD_DATABASE.map((item) => item.category));
  const requiredCategories: IndianFoodCategory[] = [
    'meal_tiffin',
    'snack',
    'street_food',
    'fruit',
    'grocery',
    'sweet',
    'dairy_drink',
  ];
  for (const category of requiredCategories) {
    assert.ok(presentCategories.has(category), `Missing category: ${category}`);
  }

  for (const entry of INDIAN_FOOD_DATABASE) {
    const macros = [
      entry.caloriesKcal,
      entry.proteinG,
      entry.carbsG,
      entry.sugarsG,
      entry.fiberG,
      entry.fatG,
      entry.saturatedFatG,
      entry.sodiumMg,
    ];
    for (const val of macros) {
      assert.equal(typeof val, 'number', `Non-numeric macro on ${entry.id}`);
      assert.ok(Number.isFinite(val) && val >= 0, `Invalid macro ${val} on ${entry.id}`);
    }
    assert.ok(entry.name.trim().length > 0, `Empty name on ${entry.id}`);
    assert.ok(entry.aliases.length > 0, `Missing aliases on ${entry.id}`);
  }
});

test('searches South, North, West, and East India dishes, snacks, fruits, and groceries', () => {
  const expectedQueries: Array<[string, string]> = [
    ['idli', 'idli'],
    ['ragi mudde', 'ragi mudde'],
    ['murukku', 'murukku'],
    ['dal makhani', 'dal makhani'],
    ['paneer butter masala', 'paneer butter masala'],
    ['aloo paratha', 'aloo paratha'],
    ['dhokla', 'dhokla'],
    ['thepla', 'thepla'],
    ['pav bhaji', 'pav bhaji'],
    ['rosogolla', 'rasgulla'],
    ['litti chokha', 'litti chokha'],
    ['sandesh', 'sandesh'],
    ['muri', 'muri'],
    ['guava', 'guava'],
    ['sitaphal', 'custard apple'],
    ['amla', 'amla'],
    ['toor dal', 'toor dal'],
    ['jaggery', 'jaggery'],
    ['sattu', 'sattu'],
    ['ragi', 'ragi'],
  ];

  for (const [query, expectedSubstring] of expectedQueries) {
    const results = searchIndianFoods(query, { limit: 5 });
    assert.ok(results.length > 0, `No results found for "${query}"`);
    const topMatch = results.some(
      (item) =>
        item.productName.toLowerCase().includes(expectedSubstring) ||
        (item.ingredientsText ?? '').toLowerCase().includes(expectedSubstring),
    );
    assert.ok(
      topMatch,
      `Expected "${expectedSubstring}" in top results for "${query}", got: ${results.map((r) => r.productName).join(', ')}`,
    );
    assert.equal(results[0].sourceName, INDIAN_FOOD_SOURCE_NAME);
    assert.equal(results[0].hasCompleteMacros, true);
  }
});

test('supports Tamil alias searches', () => {
  const tamilCases: Array<[string, string]> = [
    ['இட்லி', 'idli'],
    ['கொய்யா', 'guava'],
    ['முறுக்கு', 'murukku'],
    ['கேழ்வரகு', 'ragi'],
  ];

  for (const [tamilQuery, expectedEn] of tamilCases) {
    const results = searchIndianFoods(tamilQuery, { limit: 5 });
    assert.ok(results.length > 0, `No results for Tamil query "${tamilQuery}"`);
    assert.ok(
      results[0].productName.toLowerCase().includes(expectedEn),
      `Expected top match for "${tamilQuery}" to include "${expectedEn}", got "${results[0].productName}"`,
    );
  }
});

test('filters by region and category', () => {
  const southSnacks = searchIndianFoods('', { region: 'South India', category: 'snack', limit: 50 });
  assert.ok(southSnacks.length >= 3, 'Expected multiple South India snacks');
  for (const item of southSnacks) {
    assert.equal(item.brand, 'South India');
    assert.equal(item.category, 'snack');
  }

  const fruits = searchIndianFoods('', { category: 'fruit', limit: 50 });
  assert.ok(fruits.length >= 8, 'Expected multiple Indian fruits');
});

test('findBestIndianFoodMatch grounds visually identified foods and ignores gibberish', () => {
  const guava = findBestIndianFoodMatch('Fresh Guava');
  assert.ok(guava, 'Expected match for Fresh Guava');
  assert.ok(guava.productName.toLowerCase().includes('guava'));
  assert.equal(guava.hasCompleteMacros, true);
  assert.equal(guava.sourceName, INDIAN_FOOD_SOURCE_NAME);

  const masalaDosa = findBestIndianFoodMatch('Masala Dosa');
  assert.ok(masalaDosa, 'Expected match for Masala Dosa');
  assert.ok(masalaDosa.productName.toLowerCase().includes('masala dosa'));
  assert.equal(masalaDosa.hasCompleteMacros, true);

  const miss = findBestIndianFoodMatch('xyznonexistentfooditem');
  assert.equal(miss, null);
});
