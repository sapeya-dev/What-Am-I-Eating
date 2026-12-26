import {
  AppLanguage,
  DataProvenance,
  HealthProfile,
  IdentifiedProduct,
  LookupResultItem,
  NutritionFacts,
} from '../types/health';

export interface AnalyzeFoodResponse {
  product: IdentifiedProduct;
  nutrition: NutritionFacts;
  provenance: DataProvenance;
  aiNote: string | null;
  needsIngredientsPhoto?: boolean;
  webSources?: Array<{ url: string; title?: string }>;
}

export interface LookupNutritionResponse {
  source: string;
  queryType: 'barcode' | 'search';
  totalCatalogCount?: number;
  results: LookupResultItem[];
}

export interface BrowseIndianFoodsResponse {
  source: string;
  totalCatalogCount?: number;
  counts: Record<string, number>;
  results: LookupResultItem[];
}

export interface CatalogStatsResponse {
  totalFoods: number;
  byRegion: Record<string, number>;
  byCategory: Record<string, number>;
  bySource: Record<string, number>;
  withIngredients: number;
  withBarcodes: number;
}

export async function fetchCatalogStats(): Promise<CatalogStatsResponse> {
  const response = await fetch('/api/nutrition/stats');
  if (!response.ok) {
    throw new Error(`Catalog stats failed (${response.status}).`);
  }
  return (await response.json()) as CatalogStatsResponse;
}

export async function analyzeFoodImage(params: {
  imageBase64: string;
  mimeType: string;
  profile: HealthProfile;
  fastMode?: boolean;
  language?: AppLanguage;
}): Promise<AnalyzeFoodResponse> {
  const controller = new AbortController();
  const timeoutMs = params.fastMode ? 16_500 : 24_000;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch('/api/scan/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => ({}))) as AnalyzeFoodResponse & {
      error?: string;
    };
    if (!response.ok) {
      throw new Error(payload.error || `Food analysis failed (${response.status}).`);
    }
    return payload;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Food identification timed out. Hold the item steadily and try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function lookupNutritionDatabase(
  query: string,
  options?: { region?: string; category?: string },
): Promise<LookupNutritionResponse> {
  const response = await fetch('/api/nutrition/lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query,
      ...(options?.region ? { region: options.region } : {}),
      ...(options?.category ? { category: options.category } : {}),
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as LookupNutritionResponse & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(payload.error || `Nutrition lookup failed (${response.status}).`);
  }
  return payload;
}

export async function browseIndianFoods(params?: {
  query?: string;
  region?: string;
  category?: string;
  limit?: number;
}): Promise<BrowseIndianFoodsResponse> {
  const qs = new URLSearchParams();
  if (params?.query) qs.set('q', params.query);
  if (params?.region) qs.set('region', params.region);
  if (params?.category) qs.set('category', params.category);
  if (params?.limit) qs.set('limit', String(params.limit));

  const suffix = qs.toString();
  const response = await fetch(`/api/nutrition/indian${suffix ? `?${suffix}` : ''}`);
  const payload = (await response.json().catch(() => ({}))) as BrowseIndianFoodsResponse & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(payload.error || `Indian food catalog failed (${response.status}).`);
  }
  return payload;
}

export interface SynthesizeSpeechResponse {
  mimeType: string;
  audioBase64: string;
}

export async function synthesizeSpeech(
  text: string,
  language: AppLanguage = 'en',
): Promise<SynthesizeSpeechResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 600), language }),
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => ({}))) as SynthesizeSpeechResponse & {
      error?: string;
    };
    if (!response.ok || !payload.audioBase64) {
      throw new Error(payload.error || `Audio synthesis failed (${response.status}).`);
    }
    return payload;
  } finally {
    window.clearTimeout(timer);
  }
}
