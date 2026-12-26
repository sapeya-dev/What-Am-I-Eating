import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Dna,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import geneticWellnessBanner from '../assets/images/genetic_wellness_banner_1798306692337.jpg';
import {
  GENETIC_CONDITION_GUIDES,
  resolveFamilyConditionGuides,
} from '../data/geneticGuidance';
import { FAMILY_DISEASE_OPTIONS, GUIDANCE_DISCLAIMER } from '../lib/constants';
import { HealthProfile } from '../types/health';

interface GeneticAwarenessViewProps {
  profile: HealthProfile;
  onUpdateFamilyHistory: (next: string[]) => void;
  onOpenScanner: () => void;
}

const MAX_CUSTOM_LENGTH = 60;
const MAX_FAMILY_ITEMS = 25;

export function GeneticAwarenessView({
  profile,
  onUpdateFamilyHistory,
  onOpenScanner,
}: GeneticAwarenessViewProps) {
  const familyHistory = profile.familyHistory ?? [];
  const [customCondition, setCustomCondition] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const [foodQuery, setFoodQuery] = useState('');

  const { matched, customEntries } = useMemo(
    () => resolveFamilyConditionGuides(familyHistory),
    [familyHistory],
  );

  const normalizedQuery = foodQuery.trim().toLowerCase();

  const toggleCondition = (label: string) => {
    const exists = familyHistory.some((item) => item.toLowerCase() === label.toLowerCase());
    if (exists) {
      onUpdateFamilyHistory(
        familyHistory.filter((item) => item.toLowerCase() !== label.toLowerCase()),
      );
      return;
    }
    if (familyHistory.length >= MAX_FAMILY_ITEMS) {
      setCustomError(`You can track up to ${MAX_FAMILY_ITEMS} family conditions.`);
      return;
    }
    setCustomError(null);
    onUpdateFamilyHistory([...familyHistory, label]);
  };

  const handleAddCustom = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = customCondition.replace(/[\r\n\t]+/g, ' ').trim();
    if (!cleaned) {
      setCustomError('Enter a family condition name (for example, Anemia or Eczema).');
      return;
    }
    if (cleaned.length > MAX_CUSTOM_LENGTH) {
      setCustomError(`Keep condition names under ${MAX_CUSTOM_LENGTH} characters.`);
      return;
    }
    if (familyHistory.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      setCustomError(`"${cleaned}" is already in your family history list.`);
      return;
    }
    if (familyHistory.length >= MAX_FAMILY_ITEMS) {
      setCustomError(`You can track up to ${MAX_FAMILY_ITEMS} family conditions.`);
      return;
    }
    setCustomError(null);
    setCustomCondition('');
    onUpdateFamilyHistory([...familyHistory, cleaned]);
  };

  const removeItem = (target: string) => {
    onUpdateFamilyHistory(familyHistory.filter((item) => item !== target));
  };

  const filteredGuides = useMemo(() => {
    if (!normalizedQuery) return matched;
    return matched
      .map((guide) => {
        const filteredAvoid = guide.avoidFoods.filter(
          (item) =>
            item.food.toLowerCase().includes(normalizedQuery) ||
            item.reason.toLowerCase().includes(normalizedQuery) ||
            item.swap.toLowerCase().includes(normalizedQuery) ||
            item.keywords.some((kw) => kw.toLowerCase().includes(normalizedQuery)),
        );
        const guideMatches =
          guide.name.toLowerCase().includes(normalizedQuery) ||
          guide.shortLabel.toLowerCase().includes(normalizedQuery) ||
          guide.helpfulFoods.some((f) => f.toLowerCase().includes(normalizedQuery));
        if (filteredAvoid.length === 0 && !guideMatches) return null;
        return {
          ...guide,
          avoidFoods: filteredAvoid.length > 0 ? filteredAvoid : guide.avoidFoods,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [matched, normalizedQuery]);

  const totalAvoidItems = matched.reduce((sum, g) => sum + g.avoidFoods.length, 0);

  return (
    <main className="mx-auto w-full max-w-7xl bg-white px-4 py-6 pb-24 sm:px-6 lg:px-8">
      {/* Pure-white editorial hero banner with crisp glass DNA illustration on right */}
      <section className="ui-card relative overflow-hidden rounded-2xl bg-white p-6 sm:p-7">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] overflow-hidden sm:block"
          aria-hidden="true"
        >
          <img
            src={geneticWellnessBanner}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-right"
          />
          <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-white to-transparent" />
        </div>

        <div className="relative z-10 max-w-2xl">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-[#7C3AED]">
            <Dna className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preventive food guidance · Saved locally</span>
          </p>
          <h1 className="mt-3 text-[28px] font-bold tracking-tight text-ink">Genetic Awareness</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-secondary">
            List conditions that run in your family (for example, thyroid, diabetes, or high blood
            pressure). We highlight foods worth avoiding or limiting — and automatically check
            scanned products against these triggers.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex min-h-[40px] w-fit shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] px-4 text-[13px] font-semibold text-white shadow-[0_2px_10px_rgba(139,92,246,0.3)] transition-all hover:from-[#7C3AED] hover:to-[#4F46E5] active:scale-[0.98] whitespace-nowrap"
            >
              <Dna className="h-4 w-4" aria-hidden="true" />
              <span>Scan with awareness</span>
            </button>
            <span className="text-xs font-medium text-ink-muted">
              <span className="font-mono font-semibold tabular-nums text-ink">
                {familyHistory.length}
              </span>{' '}
              active ·{' '}
              <span className="font-mono font-semibold tabular-nums text-ink">
                {totalAvoidItems}
              </span>{' '}
              trigger groups monitored
            </span>
          </div>
        </div>
      </section>

      {/* Family history selector */}
      <section className="ui-card mt-6 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Select family conditions</h2>
          <span className="rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-[#6D28D9]">
            <span className="font-mono tabular-nums">{familyHistory.length}</span> selected
            {totalAvoidItems > 0 && (
              <>
                {' '}
                · <span className="font-mono tabular-nums">{totalAvoidItems}</span> trigger groups
                tracked
              </>
            )}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {FAMILY_DISEASE_OPTIONS.map((option) => {
            const active = familyHistory.some(
              (item) => item.toLowerCase() === option.toLowerCase(),
            );
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCondition(option)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all sm:text-[13px] ${
                  active
                    ? 'border-[#7C3AED] bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow-xs'
                    : 'border-line bg-[#F8FAFC] text-ink-secondary hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                <span>{option}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleAddCustom} className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <label htmlFor="custom-family-condition" className="sr-only">
              Add another family condition
            </label>
            <input
              id="custom-family-condition"
              type="text"
              maxLength={MAX_CUSTOM_LENGTH}
              value={customCondition}
              onChange={(e) => {
                setCustomCondition(e.target.value);
                if (customError) setCustomError(null);
              }}
              placeholder="Add another family condition (e.g. Hashimoto thyroid, Cholesterol, Anemia)"
              className="min-h-[42px] w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink placeholder:text-ink-muted/75 focus:border-[#8B5CF6]"
            />
            {customError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#DC2626]">
                {customError}
              </p>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 text-xs font-semibold text-[#6D28D9] transition-colors hover:bg-[#EDE9FE]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add condition</span>
          </button>
        </form>

        {customEntries.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-xs font-semibold text-ink-muted">Custom entries saved</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {customEntries.map((entry) => (
                <span
                  key={entry}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-[#6D28D9]"
                >
                  <span>{entry}</span>
                  <button
                    type="button"
                    onClick={() => removeItem(entry)}
                    aria-label={`Remove ${entry}`}
                    className="rounded-full p-0.5 text-[#7C3AED] transition-colors hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Custom conditions without a built-in trigger guide are saved on your profile and
              shared during live camera scans for context.
            </p>
          </div>
        )}
      </section>

      {matched.length > 0 && (
        <section className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold tracking-tight text-ink">Foods to avoid or limit</h2>
              {normalizedQuery.length > 0 &&
                (filteredGuides.length > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Trigger match found ({filteredGuides.length})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
                    <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                    No listed trigger
                  </span>
                ))}
            </div>
            <div className="relative w-full sm:w-96">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={foodQuery}
                onChange={(e) => setFoodQuery(e.target.value)}
                placeholder="Check a food (cabbage, soy, pickles)"
                aria-label="Filter foods to avoid"
                className="min-h-[40px] w-full rounded-xl border border-line bg-white pr-4 pl-10 text-sm text-ink placeholder:text-ink-muted/75 focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          {filteredGuides.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-line bg-[#F8FAFC] p-8 text-center">
              <p className="text-sm font-semibold text-ink">
                No matching trigger found for "{foodQuery.trim()}"
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                It is not flagged on your selected family condition lists. Still verify packaged
                labels for hidden ingredients.
              </p>
              <button
                type="button"
                onClick={() => setFoodQuery('')}
                className="mt-3 text-xs font-semibold text-[#7C3AED] hover:text-[#6D28D9]"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="mt-4 grid items-start gap-5 lg:grid-cols-2">
              {filteredGuides.map((guide) => (
                <article key={guide.id} className="ui-card flex flex-col rounded-2xl p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#7C3AED]" aria-hidden="true">
                        <Dna className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-ink">{guide.name}</h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                          {guide.summary}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const match = familyHistory.find(
                          (item) =>
                            item.toLowerCase() === guide.shortLabel.toLowerCase() ||
                            item.toLowerCase() === guide.name.toLowerCase() ||
                            guide.matchTerms.some((t) => item.toLowerCase().includes(t)),
                        );
                        if (match) removeItem(match);
                      }}
                      aria-label={`Remove ${guide.shortLabel}`}
                      className="rounded-lg border border-line p-1.5 text-ink-muted transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Limit or avoid to reduce triggers</span>
                    </p>
                    <ul className="mt-2.5 space-y-2.5">
                      {guide.avoidFoods.map((item) => (
                        <li
                          key={item.food}
                          className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3.5"
                        >
                          <p className="text-sm font-semibold text-ink">{item.food}</p>
                          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                            {item.reason}
                          </p>
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-[#047857]">
                            <ArrowLeftRight
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Swap: {item.swap}</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#047857]">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Supportive choices</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink">
                      {guide.helpfulFoods.join(' · ')}
                    </p>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
                    <span className="font-semibold text-ink">Everyday tip:</span> {guide.smartTip}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {matched.length === 0 && (
        <section className="mt-6 rounded-2xl border border-dashed border-[#DDD6FE] bg-[#F5F3FF]/50 p-6 text-center sm:p-8">
          <p className="text-sm font-bold text-ink">
            Select any family condition above to view foods to avoid
          </p>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-ink-secondary">
            Built-in trigger checklists cover{' '}
            {GENETIC_CONDITION_GUIDES.map((g) => g.shortLabel).join(', ')}. Once selected, every
            camera scan and barcode lookup automatically flags matching ingredients.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {['Thyroid', 'Type 2 diabetes', 'High blood pressure'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => toggleCondition(preset)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-white px-3.5 text-xs font-semibold text-[#6D28D9] transition-colors hover:bg-[#F5F3FF]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add {preset}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <p className="mt-8 text-xs leading-relaxed text-ink-muted">{GUIDANCE_DISCLAIMER}</p>
    </main>
  );
}
