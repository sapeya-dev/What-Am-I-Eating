import { FormEvent, useMemo, useState } from 'react';
import {
  Apple,
  ArrowUpRight,
  ListOrdered,
  Loader2,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  UtensilsCrossed,
  Volume2,
  X,
} from 'lucide-react';
import basketSouthIndian from '../assets/images/basket_south_indian_1798306690339.jpg';
import basketFruitsSnacks from '../assets/images/basket_fruits_snacks_1798306691205.jpg';
import basketGroceriesPantry from '../assets/images/basket_groceries_pantry_1798306689990.jpg';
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
      return 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]';
    case 'moderate':
      return 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]';
    case 'limit':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
    case 'avoid':
      return 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]';
  }
}

function getTierDot(tier: RankedFoodItem['tier']): string {
  switch (tier) {
    case 'eat_first':
      return 'bg-[#10B981]';
    case 'moderate':
      return 'bg-[#F59E0B]';
    case 'limit':
      return 'bg-[#F97316]';
    case 'avoid':
      return 'bg-[#EF4444]';
  }
}

function getScoreColor(tier: RankedFoodItem['tier']): string {
  switch (tier) {
    case 'eat_first':
      return 'text-[#047857]';
    case 'moderate':
      return 'text-[#2563EB]';
    case 'limit':
      return 'text-[#B45309]';
    case 'avoid':
      return 'text-[#B91C1C]';
  }
}

function getSampleCardTheme(index: number) {
  if (index === 0) {
    return {
      card: 'border-[#FED7AA] bg-[#FFF7ED] hover:border-[#FDBA74] hover:bg-[#FFEDD5]/80',
      ring: 'ring-2 ring-[#F97316]/60',
      badge: 'border-[#FED7AA] bg-white text-[#C2410C]',
      image: basketSouthIndian,
      alt: 'South Indian breakfast with idli, ragi dosa, sambar, and fresh chutneys',
      Icon: UtensilsCrossed,
    };
  }
  if (index === 1) {
    return {
      card: 'border-[#A7F3D0] bg-[#ECFDF5] hover:border-[#6EE7B7] hover:bg-[#D1FAE5]/75',
      ring: 'ring-2 ring-[#10B981]/60',
      badge: 'border-[#A7F3D0] bg-white text-[#047857]',
      image: basketFruitsSnacks,
      alt: 'Bowls of pink guava, apple wedges, blueberries, jamun, makhana, and almonds',
      Icon: Apple,
    };
  }
  return {
    card: 'border-[#BFDBFE] bg-[#EFF6FF] hover:border-[#93C5FD] hover:bg-[#DBEAFE]/75',
    ring: 'ring-2 ring-[#2563EB]/60',
    badge: 'border-[#BFDBFE] bg-white text-[#1D4ED8]',
    image: basketGroceriesPantry,
    alt: 'Glass pantry jars of moong dal, rolled oats, ragi flour, almonds, and chia seeds',
    Icon: ShoppingBasket,
  };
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
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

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
    setActiveSampleId(basketId);
    setSearchResults(null);
    setSearchError(null);
  };

  return (
    <main className="mx-auto w-full max-w-7xl bg-white px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
            Ranked for {profile.name} ·{' '}
            <span className="mx-1 font-mono tabular-nums">
              {basket.length}/{MAX_BASKET_ITEMS}
            </span>{' '}
            items
          </span>
          <h1 className="mt-2 text-[28px] font-bold tracking-tight text-ink">Food Ranker</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-secondary">
            Add 8 or more groceries, fruits, or cooked foods to sort them from best to avoid for
            your health profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Voice language"
            className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-[#F3F4F6] p-1"
          >
            <button
              type="button"
              aria-pressed={language === 'en'}
              onClick={() => onChangeLanguage('en')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                language === 'en'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              aria-pressed={language === 'ta'}
              onClick={() => onChangeLanguage('ta')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                language === 'ta'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              தமிழ்
            </button>
          </div>

          <div
            role="group"
            aria-label="Voice tone"
            className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-[#F3F4F6] p-1"
          >
            <button
              type="button"
              aria-pressed={voiceTone === 'professional'}
              onClick={() => onChangeVoiceTone('professional')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                voiceTone === 'professional'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Professional
            </button>
            <button
              type="button"
              aria-pressed={voiceTone === 'funny'}
              onClick={() => onChangeVoiceTone('funny')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                voiceTone === 'funny'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Funny
            </button>
          </div>
        </div>
      </div>

      {/* Search + Added Chips + Colored Sample Baskets */}
      <section className="mt-6 grid gap-5 lg:grid-cols-12">
        <div className="ui-card rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <h2 className="text-base font-bold text-ink">
            Add groceries, fruits, meals, or snacks
          </h2>
          <form onSubmit={(e) => void handleSearch(e)} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 8,000+ foods e.g. guava, idli, amul, broccoli, oats..."
                className="min-h-[44px] w-full rounded-xl border border-line bg-white pr-3 pl-10 text-sm text-ink placeholder:text-ink-muted/75 focus:border-accent"
              />
            </div>
            <button
              type="submit"
              disabled={searching || basket.length >= MAX_BASKET_ITEMS}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] px-5 text-xs font-semibold text-white shadow-xs transition-all hover:from-[#1D4ED8] hover:to-[#2563EB] disabled:opacity-50"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </button>
          </form>

          {searchError && (
            <p role="alert" className="mt-2.5 text-xs font-medium text-[#DC2626]">
              {searchError}
            </p>
          )}

          {searchResults && (
            <div className="mt-4">
              {searchResults.length === 0 ? (
                <p className="text-xs text-ink-muted">No matching foods found. Try another term.</p>
              ) : (
                <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-[#F8FAFC]">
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
                          <p className="truncate text-sm font-semibold text-ink">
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
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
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

          {ranked.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs font-semibold text-ink-secondary">
                Added items (<span className="font-mono tabular-nums">{ranked.length}</span>)
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {ranked.map((entry) => {
                  const originalIndex = basket.findIndex(
                    (i) =>
                      i.barcode === entry.item.barcode &&
                      i.productName === entry.item.productName,
                  );
                  return (
                    <span
                      key={`chip-${entry.item.barcode}-${entry.item.productName}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-ink"
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${getTierDot(entry.tier)}`}
                        aria-hidden="true"
                      />
                      <span className="max-w-[160px] truncate">{entry.item.productName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (originalIndex >= 0) onRemoveItem(originalIndex);
                        }}
                        aria-label={`Remove ${entry.item.productName}`}
                        className="rounded-full p-0.5 text-ink-muted hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="ui-card rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Try a sample 8-item basket</h2>
          <p className="mt-1 text-xs text-ink-muted">
            One tap loads 8 real foods and ranks them immediately.
          </p>
          <div className="mt-3.5 flex flex-col gap-3">
            {SAMPLE_BASKETS.map((sample, idx) => {
              const theme = getSampleCardTheme(idx);
              const isActive = activeSampleId === sample.id && basket.length > 0;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample.id)}
                  className={`group flex items-center gap-3.5 rounded-2xl border p-2.5 text-left transition-all active:scale-[0.99] ${theme.card} ${
                    isActive ? theme.ring : ''
                  }`}
                >
                  <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-white shadow-xs">
                    <img
                      src={theme.image}
                      alt={theme.alt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0 flex-1 pr-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-bold text-ink">
                        {sample.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${theme.badge}`}
                      >
                        8 items
                      </span>
                    </div>
                    <span className="mt-1 line-clamp-2 block text-xs leading-snug text-ink-secondary">
                      {sample.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Spoken Recommendation Summary Banner */}
      {ranked.length > 0 && (
        <section className="ui-card mt-6 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[#047857]">
                  <span className="font-mono tabular-nums">{eatFirstCount}</span> eat first
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[#B45309]">
                  <span className="font-mono tabular-nums">{moderateCount}</span> moderate
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-[#B91C1C]">
                  <span className="font-mono tabular-nums">{cautionCount}</span> limit/avoid
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink">{spokenSummary}</p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSpeakRanking(spokenSummary)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#4F46E5] px-4 text-xs font-semibold text-white shadow-xs transition-all hover:from-[#1D4ED8] hover:to-[#4338CA]"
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 text-xs font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]"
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
          <div className="rounded-2xl border border-dashed border-line bg-[#F8FAFC] p-10 text-center">
            <ListOrdered className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-ink">Your comparison basket is empty</h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
              Search and add items above, or pick one of the 8-item sample baskets to see which
              foods to eat first and which ones to skip.
            </p>
          </div>
        ) : (
          <ol className="ui-card divide-y divide-line overflow-hidden rounded-2xl">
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
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-[#F8FAFC] font-mono text-sm font-bold tabular-nums text-ink">
                      #{rank}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-ink sm:text-base">
                          {item.productName}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTierStyles(tier)}`}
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
                        <p className="mt-1 text-xs text-ink-secondary">{reasons.join(' · ')}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <span className={`font-mono text-lg font-bold tabular-nums ${getScoreColor(tier)}`}>
                        {score}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">/100</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEvaluateItem(item)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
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
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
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
