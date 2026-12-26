import {
  INDIAN_FOOD_DATABASE,
  IndianFoodCategory,
  IndianFoodEntry,
  IndianFoodRegion,
  toIndianLookupItem,
} from '../data/indianFoods.ts';
import { LookupResultItem } from '../types/health.ts';

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff\s]/gi, ' ').replace(/\s+/g, ' ').trim();
}

function scoreEntry(entry: IndianFoodEntry, queryNorm: string, tokens: string[]): number {
  const nameNorm = normalize(entry.name);
  const aliasNorms = entry.aliases.map(normalize);
  const regionNorm = normalize(entry.region);
  const catNorm = normalize(entry.category.replace(/_/g, ' '));

  let score = 0;

  if (nameNorm === queryNorm || aliasNorms.includes(queryNorm)) {
    score += 120;
  } else if (nameNorm.startsWith(queryNorm) || aliasNorms.some((a) => a.startsWith(queryNorm))) {
    score += 80;
  } else if (nameNorm.includes(queryNorm) || aliasNorms.some((a) => a.includes(queryNorm))) {
    score += 55;
  }

  for (const token of tokens) {
    if (token.length < 2) continue;
    if (nameNorm.includes(token)) {
      score += 22;
    } else if (aliasNorms.some((a) => a.includes(token))) {
      score += 20;
    } else if (regionNorm.includes(token) || catNorm.includes(token)) {
      score += 10;
    } else if (normalize(entry.ingredientsText).includes(token)) {
      score += 6;
    }
  }

  return score;
}

export interface IndianFoodSearchOptions {
  region?: IndianFoodRegion | 'all';
  category?: IndianFoodCategory | 'all';
  limit?: number;
}

/**
 * Searches the curated Indian Food Reference database by English name, regional alias,
 * Tamil name, ingredient, region, or category.
 */
export function searchIndianFoods(
  query: string,
  options: IndianFoodSearchOptions = {},
): LookupResultItem[] {
  const { region = 'all', category = 'all', limit = 20 } = options;
  const filtered = INDIAN_FOOD_DATABASE.filter((entry) => {
    if (region !== 'all' && entry.region !== region) return false;
    if (category !== 'all' && entry.category !== category) return false;
    return true;
  });

  const queryNorm = normalize(query);
  if (!queryNorm) {
    return filtered.slice(0, limit).map(toIndianLookupItem);
  }

  const tokens = queryNorm.split(' ').filter(Boolean);
  const scored = filtered
    .map((entry) => ({ entry, score: scoreEntry(entry, queryNorm, tokens) }))
    .filter((item) => item.score >= 20)
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name))
    .slice(0, limit);

  return scored.map(({ entry }) => toIndianLookupItem(entry));
}

const VISION_DESCRIPTORS = new Set([
  'fresh',
  'ripe',
  'raw',
  'whole',
  'sliced',
  'chopped',
  'homemade',
  'steamed',
  'hot',
  'warm',
  'cold',
  'chilled',
  'serving',
  'plate',
  'bowl',
  'cup',
  'piece',
  'pieces',
  'indian',
  'south',
  'north',
  'west',
  'east',
  'style',
  'traditional',
  'the',
  'with',
  'and',
  'of',
]);

function stripVisionDescriptors(norm: string): string {
  const words = norm.split(' ').filter((w) => w && !VISION_DESCRIPTORS.has(w));
  return words.join(' ');
}

function containsWholePhrase(haystack: string, phrase: string): boolean {
  if (!phrase || phrase.length < 3) return false;
  return ` ${haystack} `.includes(` ${phrase} `);
}

/**
 * Finds the best high-confidence reference match for a visually identified food name
 * (e.g., from Gemini Vision: "Fresh Guava", "Masala Dosa", "Khaman Dhokla").
 */
export function findBestIndianFoodMatch(productName: string): LookupResultItem | null {
  const queryNorm = normalize(productName);
  if (!queryNorm || queryNorm.length < 3) return null;

  const strippedNorm = stripVisionDescriptors(queryNorm);
  const effectiveNorm = strippedNorm.length >= 3 ? strippedNorm : queryNorm;
  const tokens = effectiveNorm.split(' ').filter(Boolean);

  let best: { entry: IndianFoodEntry; score: number } | null = null;
  for (const entry of INDIAN_FOOD_DATABASE) {
    let score = scoreEntry(entry, effectiveNorm, tokens);

    // Also reward exact whole-phrase alias matches inside the vision string
    // (e.g., "fresh guava fruit" matches alias "guava").
    for (const rawAlias of entry.aliases) {
      const aliasNorm = normalize(rawAlias);
      if (aliasNorm.length >= 4 && containsWholePhrase(queryNorm, aliasNorm)) {
        score = Math.max(score, 60 + aliasNorm.length);
      }
    }

    if (score >= 55 && (!best || score > best.score)) {
      best = { entry, score };
    }
  }
  return best ? toIndianLookupItem(best.entry) : null;
}

export function getIndianFoodCountsByRegion(): Record<IndianFoodRegion | 'Total', number> {
  const counts: Record<IndianFoodRegion | 'Total', number> = {
    'South India': 0,
    'North India': 0,
    'West India': 0,
    'East India': 0,
    'Pan-India': 0,
    Total: INDIAN_FOOD_DATABASE.length,
  };
  for (const entry of INDIAN_FOOD_DATABASE) {
    counts[entry.region] += 1;
  }
  return counts;
}
