import { LookupResultItem, NutritionFacts } from '../types/health';

export interface RawOpenFoodFactsNutriments {
  'energy-kcal_100g'?: number | string;
  'energy-kcal_serving'?: number | string;
  'energy-kcal'?: number | string;
  proteins_100g?: number | string;
  proteins_serving?: number | string;
  carbohydrates_100g?: number | string;
  carbohydrates_serving?: number | string;
  sugars_100g?: number | string;
  sugars_serving?: number | string;
  fiber_100g?: number | string;
  fiber_serving?: number | string;
  fat_100g?: number | string;
  fat_serving?: number | string;
  'saturated-fat_100g'?: number | string;
  'saturated-fat_serving'?: number | string;
  sodium_100g?: number | string; // grams in Open Food Facts
  sodium_serving?: number | string; // grams in Open Food Facts
  salt_100g?: number | string;
  salt_serving?: number | string;
}

export interface RawOpenFoodFactsProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  categories?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  allergens_tags?: string[];
  serving_size?: string;
  image_front_small_url?: string;
  nutriments?: RawOpenFoodFactsNutriments;
}

function toNumberOrNull(value: number | string | undefined): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 10000) / 10000 : null;
}

function cleanAllergenTag(tag: string): string {
  return tag
    .replace(/^[a-z]{2}:/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
}

export function parseOpenFoodFactsProduct(raw: RawOpenFoodFactsProduct): LookupResultItem | null {
  const productName = (raw.product_name_en || raw.product_name || '').trim();
  const barcode = (raw.code || '').trim();
  if (!productName) return null;

  const n = raw.nutriments ?? {};

  const per100Values = [
    n['energy-kcal_100g'],
    n.proteins_100g,
    n.carbohydrates_100g,
    n.sugars_100g,
    n.fat_100g,
    n.sodium_100g,
    n.salt_100g,
  ];
  const hasPer100 = per100Values.some((v) => toNumberOrNull(v) !== null);

  const basis: NutritionFacts['basis'] = hasPer100
    ? 'per_100g'
    : n['energy-kcal_serving'] !== undefined || n.proteins_serving !== undefined
      ? 'per_serving'
      : 'unknown';

  const pick = (k100: keyof RawOpenFoodFactsNutriments, kServing: keyof RawOpenFoodFactsNutriments): number | null => {
    if (basis === 'per_100g') {
      return toNumberOrNull(n[k100]);
    }
    if (basis === 'per_serving') {
      return toNumberOrNull(n[kServing]);
    }
    return null;
  };

  // Open Food Facts stores sodium and salt in grams; convert to milligrams accurately.
  const sodiumGrams = pick('sodium_100g', 'sodium_serving');
  const saltGrams = pick('salt_100g', 'salt_serving');
  let sodiumMg: number | null = null;
  if (sodiumGrams !== null) {
    sodiumMg = Math.round(sodiumGrams * 1000);
  } else if (saltGrams !== null) {
    sodiumMg = Math.round((saltGrams / 2.5) * 1000);
  }

  const nutrition: NutritionFacts = {
    basis,
    servingSize: raw.serving_size?.trim() || null,
    caloriesKcal: pick('energy-kcal_100g', 'energy-kcal_serving') ?? toNumberOrNull(n['energy-kcal']),
    proteinG: pick('proteins_100g', 'proteins_serving'),
    carbsG: pick('carbohydrates_100g', 'carbohydrates_serving'),
    sugarsG: pick('sugars_100g', 'sugars_serving'),
    fiberG: pick('fiber_100g', 'fiber_serving'),
    fatG: pick('fat_100g', 'fat_serving'),
    saturatedFatG: pick('saturated-fat_100g', 'saturated-fat_serving'),
    sodiumMg,
  };

  const hasCompleteMacros =
    nutrition.caloriesKcal !== null ||
    nutrition.proteinG !== null ||
    nutrition.carbsG !== null ||
    nutrition.fatG !== null;

  const allergens = (raw.allergens_tags ?? [])
    .map(cleanAllergenTag)
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx);

  const safeImageUrl =
    raw.image_front_small_url && /^https?:\/\//i.test(raw.image_front_small_url)
      ? raw.image_front_small_url
      : null;

  return {
    barcode,
    productName,
    brand: raw.brands?.split(',')[0]?.trim() || null,
    category: raw.categories?.split(',')[0]?.trim() || null,
    ingredientsText: (raw.ingredients_text_en || raw.ingredients_text || '').trim() || null,
    allergens,
    nutrition,
    sourceUrl: barcode ? `https://world.openfoodfacts.org/product/${encodeURIComponent(barcode)}` : null,
    imageUrl: safeImageUrl,
    hasCompleteMacros,
    sourceName: 'Open Food Facts',
  };
}

export interface RawSearchAliciousHit {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string[] | string;
  categories?: string[] | string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  allergens_tags?: string[];
  serving_size?: string;
  image_small_url?: string;
  image_front_small_url?: string;
  nutriments?: RawOpenFoodFactsNutriments;
}

function cleanPrefixTag(raw: string): string {
  return raw
    .replace(/^[a-z]{2}:/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
}

export function parseSearchAliciousHit(hit: RawSearchAliciousHit): LookupResultItem | null {
  const brandRaw = Array.isArray(hit.brands)
    ? hit.brands.map(cleanPrefixTag).filter(Boolean).join(', ')
    : typeof hit.brands === 'string'
      ? cleanPrefixTag(hit.brands)
      : undefined;

  const categoryRaw = Array.isArray(hit.categories)
    ? hit.categories
        .slice(-1)
        .map(cleanPrefixTag)
        .filter(Boolean)
        .join(', ')
    : typeof hit.categories === 'string'
      ? cleanPrefixTag(hit.categories)
      : undefined;

  return parseOpenFoodFactsProduct({
    code: hit.code,
    product_name: hit.product_name,
    product_name_en: hit.product_name_en,
    brands: brandRaw,
    categories: categoryRaw,
    ingredients_text: hit.ingredients_text,
    ingredients_text_en: hit.ingredients_text_en,
    allergens_tags: hit.allergens_tags,
    serving_size: hit.serving_size,
    image_front_small_url: hit.image_front_small_url || hit.image_small_url,
    nutriments: hit.nutriments,
  });
}

export interface RawUsdaFoodNutrient {
  nutrientNumber?: string;
  nutrientName?: string;
  value?: number;
  unitName?: string;
}

export interface RawUsdaFoodItem {
  fdcId?: number;
  description?: string;
  brandOwner?: string;
  brandName?: string;
  gtinUpc?: string;
  dataType?: string;
  foodCategory?: string;
  ingredients?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  foodNutrients?: RawUsdaFoodNutrient[];
}

export function parseUsdaFoodItem(food: RawUsdaFoodItem): LookupResultItem | null {
  const description = (food.description || '').trim();
  if (!description) return null;

  const list = Array.isArray(food.foodNutrients) ? food.foodNutrients : [];
  const findByNumOrName = (
    nums: string[],
    nameRe: RegExp,
    options?: { rejectUnits?: RegExp },
  ): number | null => {
    for (const item of list) {
      if (item.nutrientNumber && nums.includes(String(item.nutrientNumber))) {
        if (options?.rejectUnits && item.unitName && options.rejectUnits.test(item.unitName)) {
          continue;
        }
        if (typeof item.value === 'number' && Number.isFinite(item.value) && item.value >= 0) {
          return Math.round(item.value * 100) / 100;
        }
      }
    }
    for (const item of list) {
      if (item.nutrientName && nameRe.test(item.nutrientName)) {
        if (options?.rejectUnits && item.unitName && options.rejectUnits.test(item.unitName)) {
          continue;
        }
        if (typeof item.value === 'number' && Number.isFinite(item.value) && item.value >= 0) {
          return Math.round(item.value * 100) / 100;
        }
      }
    }
    return null;
  };

  let caloriesKcal = findByNumOrName(['208', '1008'], /^energy$/i, { rejectUnits: /^kj$/i });
  if (caloriesKcal === null) {
    const energyKj = findByNumOrName(['268', '1062'], /^energy$/i);
    if (energyKj !== null) {
      caloriesKcal = Math.round((energyKj / 4.184) * 100) / 100;
    }
  }
  const proteinG = findByNumOrName(['203', '1003'], /^protein$/i);
  const carbsG = findByNumOrName(['205', '1005'], /carbohydrate/i);
  const sugarsG = findByNumOrName(['269', '2000'], /total sugars|sugars, total/i);
  const fiberG = findByNumOrName(['291', '1079'], /fiber/i);
  const fatG = findByNumOrName(['204', '1004'], /total lipid/i);
  const saturatedFatG = findByNumOrName(['606', '1258'], /fatty acids, total saturated/i);
  const rawSodium = findByNumOrName(['307', '1093'], /^sodium/i);
  const sodiumMg = rawSodium !== null ? Math.round(rawSodium) : null;

  const hasCompleteMacros =
    caloriesKcal !== null || proteinG !== null || carbsG !== null || fatG !== null;

  const servingSize =
    typeof food.servingSize === 'number' && food.servingSizeUnit
      ? `${food.servingSize} ${food.servingSizeUnit}`
      : '100 g';

  const brand = (food.brandName || food.brandOwner || '').trim() || (food.dataType ? `USDA ${food.dataType}` : null);
  const fdcId = food.fdcId ? String(food.fdcId) : '';

  return {
    barcode: (food.gtinUpc || '').trim(),
    productName: description,
    brand,
    category: (food.foodCategory || '').trim() || null,
    ingredientsText: (food.ingredients || '').trim() || null,
    allergens: [],
    nutrition: {
      basis: 'per_100g',
      servingSize,
      caloriesKcal,
      proteinG,
      carbsG,
      sugarsG,
      fiberG,
      fatG,
      saturatedFatG,
      sodiumMg,
    },
    sourceUrl: fdcId ? `https://fdc.nal.usda.gov/food-details/${encodeURIComponent(fdcId)}/nutrients` : null,
    imageUrl: null,
    hasCompleteMacros,
    sourceName: 'USDA FoodData Central',
  };
}
