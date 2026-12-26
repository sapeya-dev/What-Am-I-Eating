import { LookupResultItem } from '../types/health.ts';

const DESCRIPTOR_STOP_WORDS = new Set([
  'fresh',
  'ripe',
  'raw',
  'whole',
  'sliced',
  'chopped',
  'homemade',
  'indian',
  'south',
  'north',
  'west',
  'east',
  'style',
  'traditional',
  'plain',
  'classic',
  'original',
  'pack',
  'packet',
  'wrapper',
  'cover',
  'box',
  'bar',
  'bottle',
  'can',
  'food',
  'item',
  'the',
  'with',
  'and',
  'of',
  'in',
  'or',
  'for',
  'a',
  'an',
  'product',
  'brand',
  'prepared',
  'serving',
]);

const VARIANT_CONFLICT_GROUPS: ReadonlyArray<ReadonlyArray<string>> = [
  ['dark', 'milk', 'white'],
  ['chicken', 'mutton', 'lamb', 'beef', 'pork', 'fish', 'egg', 'veg', 'vegetable', 'paneer'],
  ['zero', 'sugar free', 'sugarfree', 'diet'],
];

const KNOWN_INDIAN_BRANDS = new Set([
  'amul',
  'cadbury',
  'nestle',
  'maggi',
  'parle',
  'britannia',
  'haldiram',
  'sunfeast',
  'lays',
  'kurkure',
  'bingo',
  'mtr',
  'aashirvaad',
  'tata',
  'dabur',
  'patanjali',
  'kissan',
  'saffola',
  'horlicks',
  'bournvita',
  'boost',
  'knorr',
  'oreo',
  'kitkat',
  'lindt',
  'snickers',
  'nutella',
  'kelloggs',
  'quaker',
  'raja',
  'bikano',
  'everest',
  'mdh',
  'frooti',
  'maaza',
  'tropicana',
  'pepsi',
  'coca',
  'sprite',
  'sting',
]);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u0b80-\u0bff\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function meaningfulTokens(norm: string): string[] {
  return norm
    .split(' ')
    .filter((t) => t.length >= 2 && !DESCRIPTOR_STOP_WORDS.has(t));
}

function hasVariantConflict(queryNorm: string, candidateNorm: string): boolean {
  const qPad = ` ${queryNorm} `;
  const cPad = ` ${candidateNorm} `;
  for (const group of VARIANT_CONFLICT_GROUPS) {
    // Only enforce conflict when query specifies a variant inside this group.
    const qTerms = group.filter((term) => qPad.includes(` ${term} `));
    if (qTerms.length === 0) continue;
    const cTerms = group.filter((term) => cPad.includes(` ${term} `));
    if (cTerms.length > 0 && !qTerms.some((t) => cTerms.includes(t))) {
      return true;
    }
    // Special guard: if user specifically asks for "sugar free" / "zero" / "diet",
    // never substitute the regular sugary version.
    if (
      qTerms.some((t) => t === 'sugar free' || t === 'sugarfree' || t === 'zero' || t === 'diet') &&
      cTerms.length === 0
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Verifies that a local catalog or Open Food Facts hit genuinely matches what the vision
 * model read on the camera image. Prevents lookalike/partial hijacks (e.g. "Raja" -> "Rajma"
 * or "red beans" -> "Restaurant, Latino, Arroz con habichuelas colorados").
 */
export function isSafeCatalogMatch(
  queryName: string,
  queryBrand: string | null | undefined,
  candidate: LookupResultItem,
): boolean {
  const qNorm = normalize(queryName);
  const cNorm = normalize(candidate.productName);
  const cBrandNorm = normalize(candidate.brand ?? '');
  if (!qNorm || !cNorm) return false;

  // Exact match always allowed.
  if (qNorm === cNorm) return true;

  // Variant safety (dark vs milk, veg vs chicken, sugar free vs regular).
  if (hasVariantConflict(qNorm, cNorm)) return false;

  // Brand lock: if vision read a specific brand (or known Indian brand token in queryName),
  // reject candidates belonging to a different brand or generic dish missing that brand.
  const qBrandTokens = queryBrand
    ? meaningfulTokens(normalize(queryBrand))
    : meaningfulTokens(qNorm).filter((t) => KNOWN_INDIAN_BRANDS.has(t));

  const candidateHaystack = ` ${cNorm} ${cBrandNorm} `;
  for (const bTok of qBrandTokens) {
    if (bTok.length >= 3 && !candidateHaystack.includes(` ${bTok} `)) {
      return false;
    }
  }

  // Prevent mapping simple plain foods (e.g. "red beans", "rajma") to long unrelated restaurant entrees.
  const qMeaningful = meaningfulTokens(qNorm);
  const cMeaningful = meaningfulTokens(cNorm);
  if (
    qMeaningful.length <= 2 &&
    /\brestaurant\b|\blatino\b|\barroz\b|\bcon\b|\bhabichuelas\b/i.test(cNorm) &&
    !/\brestaurant\b|\blatino\b|\barroz\b/i.test(qNorm)
  ) {
    return false;
  }

  // Require exact whole-token overlap (>= 75% for multi-word, 100% for single word).
  if (qMeaningful.length === 0) return false;
  let matched = 0;
  for (const tok of qMeaningful) {
    if (candidateHaystack.includes(` ${tok} `)) {
      matched += 1;
    }
  }

  const ratio = matched / qMeaningful.length;
  if (qMeaningful.length === 1) {
    return matched === 1 && cMeaningful.length <= 5;
  }
  return ratio >= 0.75;
}
