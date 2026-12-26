import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseOpenFoodFactsProduct,
  parseSearchAliciousHit,
  parseUsdaFoodItem,
} from './openFoodFactsParser';

test('parses Open Food Facts per-100g nutrition and converts sodium grams to mg', () => {
  const parsed = parseOpenFoodFactsProduct({
    code: '0123456789012',
    product_name_en: 'Steel Cut Oats',
    brands: 'Grain Mill, Subbrand',
    categories: 'Breakfast cereals, Oats',
    ingredients_text_en: 'Whole grain oats',
    allergens_tags: ['en:gluten'],
    serving_size: '40 g',
    nutriments: {
      'energy-kcal_100g': 375,
      proteins_100g: 12.5,
      carbohydrates_100g: 67.5,
      sugars_100g: 1.2,
      fiber_100g: 10,
      fat_100g: 6.2,
      'saturated-fat_100g': 1.1,
      sodium_100g: 0.005,
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.productName, 'Steel Cut Oats');
  assert.equal(parsed.brand, 'Grain Mill');
  assert.equal(parsed.nutrition.basis, 'per_100g');
  assert.equal(parsed.nutrition.sodiumMg, 5);
  assert.deepEqual(parsed.allergens, ['gluten']);
  assert.equal(parsed.hasCompleteMacros, true);
  assert.equal(parsed.sourceName, 'Open Food Facts');
});

test('converts salt to sodium when sodium field is absent and leaves missing nutrients null', () => {
  const parsed = parseOpenFoodFactsProduct({
    code: '998877',
    product_name: 'Salted Crackers',
    nutriments: {
      salt_100g: 2.5,
      'energy-kcal_100g': 420,
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.nutrition.sodiumMg, 1000);
  assert.equal(parsed.nutrition.sugarsG, null);
  assert.equal(parsed.nutrition.fiberG, null);
});

test('returns null when product name is missing', () => {
  assert.equal(parseOpenFoodFactsProduct({ code: '000' }), null);
});

test('parses Search-a-licious hit with prefixed brand and category arrays', () => {
  const parsed = parseSearchAliciousHit({
    code: '8904132928640',
    product_name: 'Oats',
    brands: ['xx:Aarambh'],
    categories: ['en:breakfasts', 'en:rolled-oats'],
    image_small_url: 'https://images.openfoodfacts.org/oats.jpg',
    nutriments: {
      'energy-kcal_100g': 406,
      proteins_100g: 11.7,
      carbohydrates_100g: 68.7,
      sodium_100g: 0.0031,
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.brand, 'Aarambh');
  assert.equal(parsed.category, 'rolled oats');
  assert.equal(parsed.nutrition.sodiumMg, 3);
  assert.equal(parsed.sourceName, 'Open Food Facts');
});

test('parses USDA FoodData Central whole fruit item accurately', () => {
  const parsed = parseUsdaFoodItem({
    fdcId: 173044,
    description: 'Guavas, common, raw',
    dataType: 'SR Legacy',
    foodCategory: 'Fruits and Fruit Juices',
    foodNutrients: [
      { nutrientNumber: '208', nutrientName: 'Energy', value: 68, unitName: 'KCAL' },
      { nutrientNumber: '203', nutrientName: 'Protein', value: 2.55, unitName: 'G' },
      { nutrientNumber: '205', nutrientName: 'Carbohydrate, by difference', value: 14.3, unitName: 'G' },
      { nutrientNumber: '269', nutrientName: 'Total Sugars', value: 8.92, unitName: 'G' },
      { nutrientNumber: '291', nutrientName: 'Fiber, total dietary', value: 5.4, unitName: 'G' },
      { nutrientNumber: '204', nutrientName: 'Total lipid (fat)', value: 0.95, unitName: 'G' },
      { nutrientNumber: '307', nutrientName: 'Sodium, Na', value: 2, unitName: 'MG' },
    ],
  });

  assert.ok(parsed);
  assert.equal(parsed.productName, 'Guavas, common, raw');
  assert.equal(parsed.nutrition.caloriesKcal, 68);
  assert.equal(parsed.nutrition.carbsG, 14.3);
  assert.equal(parsed.nutrition.fiberG, 5.4);
  assert.equal(parsed.nutrition.sodiumMg, 2);
  assert.equal(parsed.sourceName, 'USDA FoodData Central');
  assert.equal(parsed.hasCompleteMacros, true);
});

test('does not mistake USDA Energy in kJ for kcal and converts kJ when kcal is absent', () => {
  const withBoth = parseUsdaFoodItem({
    fdcId: 1,
    description: 'Apple, raw',
    foodNutrients: [
      { nutrientName: 'Energy', value: 218, unitName: 'kJ' },
      { nutrientName: 'Energy', value: 52, unitName: 'KCAL' },
    ],
  });
  assert.ok(withBoth);
  assert.equal(withBoth.nutrition.caloriesKcal, 52);

  const kjOnly = parseUsdaFoodItem({
    fdcId: 2,
    description: 'Pear, raw',
    foodNutrients: [{ nutrientNumber: '268', nutrientName: 'Energy', value: 238, unitName: 'kJ' }],
  });
  assert.ok(kjOnly);
  assert.ok(kjOnly.nutrition.caloriesKcal !== null && Math.abs(kjOnly.nutrition.caloriesKcal - 56.88) < 0.1);
});
