import fs from 'fs';
import path from 'path';
import {
  INDIAN_FOOD_DATABASE,
  INDIAN_FOOD_SOURCE_NAME,
  IndianFoodEntry,
  toIndianLookupItem,
} from '../data/indianFoods.ts';
import { LookupResultItem } from '../types/health.ts';

export type CatalogCategory =
  | 'meal_tiffin'
  | 'snack'
  | 'street_food'
  | 'fruit'
  | 'vegetable'
  | 'grocery'
  | 'sweet'
  | 'dairy_drink'
  | 'packaged';

export type CatalogRegion =
  | 'South India'
  | 'North India'
  | 'West India'
  | 'East India'
  | 'Pan-India'
  | 'Global';

export interface CompactCatalogEntry {
  i: string;
  n: string;
  b?: string;
  r: string;
  c: string;
  s: string;
  sr: string;
  bc?: string;
  a?: string;
  ig?: string;
  al?: string;
  m: [
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
  ];
}

interface IndexedItem {
  id: string;
  name: string;
  nameNorm: string;
  brand: string;
  aliasesNorm: string[];
  region: string;
  category: string;
  servingSize: string;
  sourceName: string;
  barcode: string;
  ingredientsText: string;
  allergens: string[];
  /** Curated items with Tamil aliases & verified hidden-trigger ingredients rank first. */
  priority: number;
  lookup: LookupResultItem;
}

export interface CatalogSearchOptions {
  region?: string;
  category?: string;
  limit?: number;
}

export interface CatalogStats {
  totalFoods: number;
  byRegion: Record<string, number>;
  byCategory: Record<string, number>;
  bySource: Record<string, number>;
  withIngredients: number;
  withBarcodes: number;
}

const STOP_WORDS = new Set(['of', 'the', 'and', 'with', 'in', 'or', 'for', 'to', 'a', 'an']);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u0b80-\u0bff\u0900-\u097f\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(norm: string): string[] {
  if (!norm) return [];
  const raw = norm.split(' ');
  const out: string[] = [];
  for (const t of raw) {
    if (t.length >= 2 && !STOP_WORDS.has(t)) out.push(t);
  }
  return out;
}

function compactToIndexed(entry: CompactCatalogEntry): IndexedItem {
  const [kcal, protein, carbs, sugars, fiber, fat, satFat, sodium] = entry.m;
  const aliases = entry.a ? entry.a.split('|').filter(Boolean) : [];
  const allergens = entry.al ? entry.al.split(',').filter(Boolean) : [];
  const barcode = (entry.bc || '').replace(/\D/g, '');
  const ingredientsText = entry.ig || '';
  const hasCompleteMacros =
    kcal !== null &&
    protein !== null &&
    carbs !== null &&
    fat !== null;

  const lookup: LookupResultItem = {
    barcode: barcode || entry.i,
    productName: entry.n,
    brand: entry.b || entry.r,
    category: `${entry.r} · ${entry.c.replace(/_/g, ' ')}`,
    ingredientsText: ingredientsText || null,
    allergens,
    sourceUrl:
      entry.sr === 'Open Food Facts' && barcode
        ? `https://world.openfoodfacts.org/product/${barcode}`
        : null,
    imageUrl: null,
    nutrition: {
      basis: 'per_100g',
      servingSize: entry.s || '100 g',
      caloriesKcal: kcal,
      proteinG: protein,
      carbsG: carbs,
      sugarsG: sugars,
      fiberG: fiber,
      fatG: fat,
      saturatedFatG: satFat,
      sodiumMg: sodium,
    },
    hasCompleteMacros,
    sourceName: entry.sr,
  };

  let priority = 10;
  if (entry.sr.startsWith('INDB')) priority = 28;
  else if (entry.sr.startsWith('IFCT')) priority = 24;
  else if (entry.sr === 'Open Food Facts') priority = ingredientsText ? 26 : 18;

  return {
    id: entry.i,
    name: entry.n,
    nameNorm: normalize(entry.n),
    brand: entry.b || '',
    aliasesNorm: aliases.map(normalize).filter(Boolean),
    region: entry.r,
    category: entry.c,
    servingSize: entry.s || '100 g',
    sourceName: entry.sr,
    barcode,
    ingredientsText,
    allergens,
    priority,
    lookup,
  };
}

function curatedToIndexed(entry: IndianFoodEntry): IndexedItem {
  const lookup = toIndianLookupItem(entry);
  return {
    id: entry.id,
    name: entry.name,
    nameNorm: normalize(entry.name),
    brand: entry.region,
    aliasesNorm: entry.aliases.map(normalize).filter(Boolean),
    region: entry.region,
    category: entry.category,
    servingSize: entry.servingSize,
    sourceName: INDIAN_FOOD_SOURCE_NAME,
    barcode: '',
    ingredientsText: entry.ingredientsText,
    allergens: entry.allergens || [],
    priority: 45,
    lookup,
  };
}

export class FoodCatalogIndex {
  readonly items: IndexedItem[];
  private readonly tokenMap = new Map<string, number[]>();
  private readonly prefixMap = new Map<string, number[]>();
  private readonly barcodeMap = new Map<string, number>();
  private readonly statsCache: CatalogStats;

  constructor(curatedItems: IndianFoodEntry[], extendedEntries: CompactCatalogEntry[]) {
    this.items = [];
    const seenKeys = new Set<string>();

    for (const c of curatedItems) {
      const idxItem = curatedToIndexed(c);
      const key = idxItem.nameNorm;
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      this.items.push(idxItem);
    }

    for (const ext of extendedEntries) {
      const idxItem = compactToIndexed(ext);
      const key = idxItem.nameNorm;
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      this.items.push(idxItem);
    }

    // Build inverted token index & 3-char prefix map for instant (<2ms) search over 8,000+ foods.
    const byRegion: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const bySource: Record<string, number> = {};
    let withIngredients = 0;
    let withBarcodes = 0;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      byRegion[item.region] = (byRegion[item.region] || 0) + 1;
      byCategory[item.category] = (byCategory[item.category] || 0) + 1;
      bySource[item.sourceName] = (bySource[item.sourceName] || 0) + 1;
      if (item.ingredientsText.trim().length > 2) withIngredients += 1;
      if (item.barcode.length >= 8) {
        withBarcodes += 1;
        this.barcodeMap.set(item.barcode, i);
      }

      const uniqueTokens = new Set<string>([
        ...tokenize(item.nameNorm),
        ...tokenize(normalize(item.brand)),
        ...item.aliasesNorm.flatMap((a) => tokenize(a)),
      ]);

      for (const tok of uniqueTokens) {
        let bucket = this.tokenMap.get(tok);
        if (!bucket) {
          bucket = [];
          this.tokenMap.set(tok, bucket);
        }
        bucket.push(i);

        if (tok.length >= 3) {
          const prefix = tok.slice(0, 3);
          let pBucket = this.prefixMap.get(prefix);
          if (!pBucket) {
            pBucket = [];
            this.prefixMap.set(prefix, pBucket);
          }
          pBucket.push(i);
        }
      }
    }

    this.statsCache = {
      totalFoods: this.items.length,
      byRegion,
      byCategory,
      bySource,
      withIngredients,
      withBarcodes,
    };
  }

  getStats(): CatalogStats {
    return this.statsCache;
  }

  findByBarcode(rawBarcode: string): LookupResultItem | null {
    const clean = rawBarcode.replace(/\D/g, '');
    if (clean.length < 8) return null;
    const idx = this.barcodeMap.get(clean);
    return idx === undefined ? null : this.items[idx].lookup;
  }

  private getCandidateIndices(tokens: string[]): number[] {
    const hitCounts = new Map<number, number>();
    for (const tok of tokens) {
      const exact = this.tokenMap.get(tok);
      if (exact && exact.length > 0) {
        for (const idx of exact) {
          hitCounts.set(idx, (hitCounts.get(idx) || 0) + 2);
        }
      }
      if (tok.length >= 3) {
        const prefix = this.prefixMap.get(tok.slice(0, 3));
        if (prefix && prefix.length > 0 && prefix.length <= 1600) {
          for (const idx of prefix) {
            if (this.items[idx].nameNorm.includes(tok) || this.items[idx].aliasesNorm.some((a) => a.includes(tok))) {
              hitCounts.set(idx, (hitCounts.get(idx) || 0) + 1);
            }
          }
        }
      }
    }
    return Array.from(hitCounts.keys());
  }

  private scoreItem(item: IndexedItem, queryNorm: string, tokens: string[]): number {
    let score = 0;

    if (item.nameNorm === queryNorm || item.aliasesNorm.includes(queryNorm)) {
      score += 180;
    } else if (
      item.nameNorm.startsWith(queryNorm) ||
      item.aliasesNorm.some((a) => a.startsWith(queryNorm))
    ) {
      score += 120;
    } else if (
      ` ${item.nameNorm} `.includes(` ${queryNorm} `) ||
      item.aliasesNorm.some((a) => ` ${a} `.includes(` ${queryNorm} `))
    ) {
      score += 95;
    } else if (
      item.nameNorm.includes(queryNorm) ||
      item.aliasesNorm.some((a) => a.includes(queryNorm))
    ) {
      score += 70;
    }

    let tokenHits = 0;
    for (const tok of tokens) {
      if (tok.length < 2) continue;
      if (` ${item.nameNorm} `.includes(` ${tok} `)) {
        score += 28;
        tokenHits += 1;
      } else if (item.nameNorm.includes(tok)) {
        score += 18;
        tokenHits += 1;
      } else if (item.aliasesNorm.some((a) => a.includes(tok))) {
        score += 22;
        tokenHits += 1;
      } else if (normalize(item.brand).includes(tok)) {
        score += 14;
        tokenHits += 1;
      }
    }

    // Strongly prefer items matching every word of a multi-word query.
    const matchedAllTokens = tokens.length === 0 || tokenHits === tokens.length;
    if (tokens.length > 1 && matchedAllTokens) {
      score += 110;
    }

    // Shorter names are usually cleaner direct hits (e.g. "Apple, raw" > "Muffin, apple, dry mix")
    if (score > 0) {
      score += matchedAllTokens ? item.priority : Math.round(item.priority * 0.25);
      score -= Math.min(18, Math.floor(item.nameNorm.length / 8));
    }

    return score;
  }

  private matchesFilters(item: IndexedItem, region: string, category: string): boolean {
    if (region !== 'all' && item.region !== region) return false;
    if (category !== 'all' && item.category !== category) return false;
    return true;
  }

  search(query: string, options: CatalogSearchOptions = {}): LookupResultItem[] {
    const region = options.region && options.region !== 'all' ? options.region : 'all';
    const category = options.category && options.category !== 'all' ? options.category : 'all';
    const limit = Math.min(Math.max(options.limit ?? 24, 1), 60);

    const queryNorm = normalize(query);
    if (!queryNorm) {
      const results: LookupResultItem[] = [];
      for (const item of this.items) {
        if (this.matchesFilters(item, region, category)) {
          results.push(item.lookup);
          if (results.length >= limit) break;
        }
      }
      return results;
    }

    // Barcode fast-path
    const digitsOnly = query.replace(/\D/g, '');
    if (digitsOnly.length >= 8 && digitsOnly.length <= 18 && /^\d+$/.test(query.replace(/\s+/g, ''))) {
      const exact = this.findByBarcode(digitsOnly);
      if (exact) return [exact];
    }

    const tokens = tokenize(queryNorm);
    const candidates =
      tokens.length > 0 ? this.getCandidateIndices(tokens) : this.items.map((_, i) => i);

    const scored: Array<{ item: IndexedItem; score: number; fullMatch: boolean }> = [];
    for (const idx of candidates) {
      const item = this.items[idx];
      if (!this.matchesFilters(item, region, category)) continue;
      const score = this.scoreItem(item, queryNorm, tokens);
      if (score >= 28) {
        scored.push({
          item,
          score,
          fullMatch: tokens.length <= 1 || score >= 140,
        });
      }
    }

    const fullMatches = scored.filter((s) => s.fullMatch);
    const finalList = tokens.length > 1 && fullMatches.length > 0 ? fullMatches : scored;

    // Fallback scan for Tamil/non-ASCII or very short queries when token map yields nothing
    if (finalList.length === 0) {
      for (const item of this.items) {
        if (!this.matchesFilters(item, region, category)) continue;
        if (
          item.nameNorm.includes(queryNorm) ||
          item.aliasesNorm.some((a) => a.includes(queryNorm))
        ) {
          finalList.push({ item, score: 60 + item.priority, fullMatch: true });
        }
      }
    }

    finalList.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
    return finalList.slice(0, limit).map((s) => s.item.lookup);
  }

  findBestMatch(productName: string): LookupResultItem | null {
    const clean = productName.trim();
    if (clean.length < 3) return null;
    const queryNorm = normalize(clean);
    const tokens = tokenize(queryNorm);
    if (tokens.length === 0) return null;

    const candidates = this.getCandidateIndices(tokens);
    let best: { item: IndexedItem; score: number } | null = null;
    for (const idx of candidates) {
      const item = this.items[idx];
      const score = this.scoreItem(item, queryNorm, tokens);
      if (score >= 90 && (!best || score > best.score)) {
        best = { item, score };
      }
    }
    return best ? best.item.lookup : null;
  }
}

let cachedCatalog: FoodCatalogIndex | null = null;

export function getFoodCatalogIndex(): FoodCatalogIndex {
  if (cachedCatalog) return cachedCatalog;

  let extended: CompactCatalogEntry[] = [];
  const candidatePaths = [
    path.resolve(process.cwd(), 'src/data/foodCatalog.json'),
    path.resolve(process.cwd(), 'dist/data/foodCatalog.json'),
  ];

  for (const p of candidatePaths) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          extended = parsed as CompactCatalogEntry[];
        }
        break;
      }
    } catch {
      // Gracefully keep curated 190-item catalog if extended JSON is unreadable.
    }
  }

  cachedCatalog = new FoodCatalogIndex(INDIAN_FOOD_DATABASE, extended);
  return cachedCatalog;
}
