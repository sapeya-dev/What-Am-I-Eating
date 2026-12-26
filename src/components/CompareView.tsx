import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ListOrdered,
  Loader2,
  Plus,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { browseIndianFoods, lookupNutritionDatabase } from '../lib/api';
import {
  buildRankingSpokenSummary,
  getSampleBasketItems,
  RankedFoodItem,
  rankFoodsForProfile,
  SAMPLE_BASKETS,
} from '../lib/foodRanker';
import {
  AppLanguage,
  HealthProfile,
  LookupResultItem,
  VoiceTone,
} from '../types/health';

interface CompareViewProps {
  profile: HealthProfile;
  basket: LookupResultItem[];
  language: AppLanguage;
  voiceTone: VoiceTone;
  isSpeaking: boolean;
  onChangeLanguage: (language: AppLanguage) => void;
  onChangeVoiceTone: (tone: VoiceTone) => void;
  onAddItem: (item: LookupResultItem) => void;
  onReplaceBasket: (items: LookupResultItem[]) => void;
  onRemoveItem: (index: number) => void;
  onClearBasket: () => void;
  onEvaluateItem: (item: LookupResultItem) => void;
  onSpeakRanking: (text: string) => void;
}

const MAX_BASKET_ITEMS = 12;

function getTierStyles(tier: RankedFoodItem['tier']): string {
  switch (tier) {
    case 'eat_first':
      return 'bg-ok-soft text-ok border-ok/20';
    case 'moderate':
      return 'bg-accent-soft text-accent border-accent/20';
    case 'limit':
      return 'bg-caution-soft text-caution border-caution/20';
    case 'avoid':
      return 'bg-danger-soft text-danger border-danger/20';
  }
}

function getScoreBadgeStyles(tier: RankedFoodItem['tier']): string {
  switch (tier) {
    case 'eat_first':
      return 'text-ok';
    case 'moderate':
      return 'text-accent';
    case 'limit':
      return 'text-caution';
    case 'avoid':
      return 'text-danger';
  }
}

function formatMacro(value: number | null, unit: string): string {
  return value === null ? '—' : `${Math.round(value * 10) / 10}${unit}`;
}

export function CompareView({
  profile,
  basket,
  language,
  voiceTone,
  isSpeaking,
  onChangeLanguage,
  onChangeVoiceTone,
  onAddItem,
  onReplaceBasket,
  onRemoveItem,
  onClearBasket,
  onEvaluateItem,
  onSpeakRanking,
}: CompareViewProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<LookupResultItem[] | null>(null);

  const ranked = useMemo(() => rankFoodsForProfile(basket, profile), [basket, profile]);
  const spokenSummary = useMemo(
    () => buildRankingSpokenSummary(ranked, profile, language, voiceTone),
    [ranked, profile, language, voiceTone],
  );

  const eatFirstCount = ranked.filter((r) => r.tier === 'eat_first').length;
  const moderateCount = ranked.filter((r) => r.tier === 'moderate').length;
  const cautionCount = ranked.filter((r) => r.tier === 'limit' || r.tier === 'avoid').length;

  const basketKeys = useMemo(
    () => new Set(basket.map((i) => `${i.barcode}|${i.productName.toLowerCase()}`)),
    [basket],
  );

  const handleSearch = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchError('Enter a food, fruit, snack, or grocery name to add.');
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      if (/^\d{6,18}$/.test(trimmed.replace(/\s+/g, ''))) {
        const res = await lookupNutritionDatabase(trimmed);
        setSearchResults(res.results);
      } else {
        const indianRes = await browseIndianFoods({ query: trimmed, limit: 12 });
        if (indianRes.results.length >= 4) {
          setSearchResults(indianRes.results);
        } else {
          const globalRes = await lookupNutritionDatabase(trimmed);
          const merged = [...indianRes.results];
          const seen = new Set(merged.map((m) => m.productName.toLowerCase()));
          for (const g of globalRes.results) {
            if (!seen.has(g.productName.toLowerCase())) {
              seen.add(g.productName.toLowerCase());
              merged.push(g);
            }
          }
          setSearchResults(merged.slice(0, 12));
        }
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to search foods right now.');
    } finally {
      setSearching(false);
    }
  };

  const handleLoadSample = (basketId: string) => {
    const sample = getSampleBasketItems(basketId);
    onReplaceBasket(sample);
    setSearchResults(null);
    setSearchError(null);
  };

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            Ranked for {profile.name} ·{' '}
            <span className="font-mono tabular-nums">
              {basket.length}/{MAX_BASKET_ITEMS}
            </span>{' '}
            items
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Food Ranker
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
            Add 8 or more groceries, fruits, or cooked foods to sort them from best to avoid for
            your health profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Voice language"
            className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5"
          >
            <button
              type="button"
              aria-pressed={language === 'en'}
              onClick={() => onChangeLanguage('en')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                language === 'en' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              aria-pressed={language === 'ta'}
              onClick={() => onChangeLanguage('ta')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                language === 'ta' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              தமிழ்
            </button>
          </div>

          <div
            role="group"
            aria-label="Voice tone"
            className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5"
          >
            <button
              type="button"
              aria-pressed={voiceTone === 'professional'}
              onClick={() => onChangeVoiceTone('professional')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                voiceTone === 'professional'
                  ? 'bg-accent-soft text-accent'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Professional
            </button>
            <button
              type="button"
              aria-pressed={voiceTone === 'funny'}
              onClick={() => onChangeVoiceTone('funny')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                voiceTone === 'funny'
                  ? 'bg-accent text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Funny
            </button>
          </div>
        </div>
      </div>

      {/* Search + 1-click 8-item baskets */}
      <section className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6 lg:col-span-7">
          <h2 className="text-sm font-semibold text-ink">Add groceries, fruits, meals, or snacks</h2>
          <form onSubmit={(e) => void handleSearch(e)} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 8,000+ foods e.g. guava, idli, amul, broccoli, oats..."
                className="min-h-[44px] w-full rounded-xl border border-line bg-canvas pr-3 pl-9 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching || basket.length >= MAX_BASKET_ITEMS}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </button>
          </form>

          {searchError && (
            <p role="alert" className="mt-2.5 text-xs text-danger">
              {searchError}
            </p>
          )}

          {searchResults && (
            <div className="mt-4">
              {searchResults.length === 0 ? (
                <p className="text-xs text-ink-muted">No matching foods found. Try another term.</p>
              ) : (
                <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-canvas">
                  {searchResults.map((item) => {
                    const key = `${item.barcode}|${item.productName.toLowerCase()}`;
                    const alreadyAdded = basketKeys.has(key);
                    const full = basket.length >= MAX_BASKET_ITEMS;
                    return (
                      <li
                        key={`${key}-${item.sourceName ?? ''}`}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {item.productName}
                          </p>
                          <p className="truncate font-mono text-[11px] tabular-nums text-ink-muted">
                            {formatMacro(item.nutrition.caloriesKcal, ' kcal')} ·{' '}
                            {formatMacro(item.nutrition.sugarsG, 'g sugar')} ·{' '}
                            {formatMacro(item.nutrition.sodiumMg, 'mg Na')}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyAdded || full}
                          onClick={() => onAddItem(item)}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{alreadyAdded ? 'Added' : 'Add'}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6 lg:col-span-5">
          <h2 className="text-sm font-semibold text-ink">Try a sample 8-item basket</h2>
          <p className="mt-1 text-xs text-ink-muted">
            One tap loads 8 real foods and ranks them immediately.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {SAMPLE_BASKETS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample.id)}
                className="flex flex-col rounded-xl border border-line bg-canvas px-4 py-3 text-left transition-colors hover:border-accent/60 hover:bg-surface-subtle"
              >
                <span className="text-xs font-semibold text-ink">{sample.label}</span>
                <span className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                  {sample.description}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Spoken Recommendation Summary */}
      {ranked.length > 0 && (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="text-ok">
                  <span className="font-mono tabular-nums">{eatFirstCount}</span> eat first
                </span>
                <span className="text-ink-muted">·</span>
                <span className="text-accent">
                  <span className="font-mono tabular-nums">{moderateCount}</span> moderate
                </span>
                <span className="text-ink-muted">·</span>
                <span className={cautionCount > 0 ? 'text-danger' : 'text-ink-muted'}>
                  <span className="font-mono tabular-nums">{cautionCount}</span> limit/avoid
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-ink">{spokenSummary}</p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSpeakRanking(spokenSummary)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSpeaking
                    ? language === 'ta'
                      ? 'பேசுகிறது...'
                      : 'Speaking...'
                    : language === 'ta'
                      ? 'வரிசையைக் கேட்க'
                      : 'Read ranking aloud'}
                </span>
              </button>
              <button
                type="button"
                onClick={onClearBasket}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-medium text-ink transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Ranked List */}
      <section className="mt-6">
        {ranked.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
            <ListOrdered className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">Your comparison basket is empty</h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
              Search and add items above, or pick one of the 8-item sample baskets to see which
              foods to eat first and which ones to skip.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {ranked.map((entry) => {
              const originalIndex = basket.findIndex(
                (i) =>
                  i.barcode === entry.item.barcode &&
                  i.productName === entry.item.productName,
              );
              const { item, rank, score, tier, tierLabel, reasons } = entry;
              return (
                <li
                  key={`${item.barcode}-${item.productName}-${rank}`}
                  className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas font-mono text-sm font-bold tabular-nums text-ink">
                      #{rank}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink sm:text-base">
                          {item.productName}
                        </h3>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${getTierStyles(tier)}`}
                        >
                          {tierLabel}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-muted">
                        {formatMacro(item.nutrition.caloriesKcal, ' kcal')} ·{' '}
                        {formatMacro(item.nutrition.sugarsG, 'g sugar')} ·{' '}
                        {formatMacro(item.nutrition.sodiumMg, 'mg Na')} ·{' '}
                        {formatMacro(item.nutrition.fiberG, 'g fiber')} ·{' '}
                        {formatMacro(item.nutrition.proteinG, 'g pro')}
                      </p>
                      {reasons.length > 0 && (
                        <p className="mt-1 text-xs text-ink-muted">{reasons.join(' · ')}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <span
                        className={`font-mono text-lg font-bold tabular-nums ${getScoreBadgeStyles(tier)}`}
                      >
                        {score}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">/100</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEvaluateItem(item)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-line bg-canvas px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
                      >
                        <span>Evaluate</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${item.productName}`}
                        onClick={() => {
                          if (originalIndex >= 0) onRemoveItem(originalIndex);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </main>
  );
}
