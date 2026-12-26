import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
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
    <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            Preventive food guidance · Saved locally on this device
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Genetic Awareness
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            List conditions that run in your family (for example, thyroid, diabetes, or high blood
            pressure). We highlight foods worth avoiding or limiting — and automatically check
            scanned products against these triggers.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenScanner}
          className="inline-flex min-h-[38px] w-fit shrink-0 items-center justify-center rounded-lg bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
        >
          Scan with awareness
        </button>
      </div>

      {/* Family history selector */}
      <section className="mt-6 rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">Select family conditions</h2>
          <span className="text-xs font-medium text-ink-muted">
            <span className="font-mono tabular-nums text-ink">{familyHistory.length}</span> selected
            {totalAvoidItems > 0 && (
              <>
                {' '}
                · <span className="font-mono tabular-nums text-ink">{totalAvoidItems}</span> trigger
                groups tracked
              </>
            )}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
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
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors sm:text-[13px] ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-canvas text-ink-muted hover:border-ink-muted/50 hover:text-ink'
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
              className="min-h-[40px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
            />
            {customError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                {customError}
              </p>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink"
                >
                  <span>{entry}</span>
                  <button
                    type="button"
                    onClick={() => removeItem(entry)}
                    aria-label={`Remove ${entry}`}
                    className="rounded p-0.5 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-danger"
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

      {/* Food keyword filter when at least one curated guide is active */}
      {matched.length > 0 && (
        <section className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              Foods to avoid or limit
            </h2>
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
                className="min-h-[40px] w-full rounded-lg border border-line bg-surface pr-4 pl-10 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
              />
            </div>
          </div>

          {filteredGuides.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
              <p className="text-sm font-medium text-ink">
                No matching trigger found for "{foodQuery.trim()}"
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                It is not flagged on your selected family condition lists. Still verify packaged
                labels for hidden ingredients.
              </p>
              <button
                type="button"
                onClick={() => setFoodQuery('')}
                className="mt-3 text-xs font-semibold text-accent hover:text-accent-hover"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="mt-4 grid items-start gap-5 lg:grid-cols-2">
              {filteredGuides.map((guide) => (
                <article
                  key={guide.id}
                  className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
                    <div>
                      <h3 className="text-base font-semibold text-ink">{guide.name}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{guide.summary}</p>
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
                      className="rounded-lg border border-line p-1.5 text-ink-muted transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-caution">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Limit or avoid to reduce triggers</span>
                    </p>
                    <ul className="mt-2.5 space-y-2.5">
                      {guide.avoidFoods.map((item) => (
                        <li
                          key={item.food}
                          className="rounded-xl border border-caution/25 bg-caution-soft/50 p-3.5"
                        >
                          <p className="text-sm font-semibold text-ink">{item.food}</p>
                          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                            {item.reason}
                          </p>
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-ok">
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

                  <div className="mt-4 rounded-xl border border-ok/25 bg-ok-soft/50 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-ok">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Supportive choices</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink">
                      {guide.helpfulFoods.join(' · ')}
                    </p>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                    <span className="font-semibold text-ink">Everyday tip:</span> {guide.smartTip}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Helpful empty state showing what guides are ready */}
      {matched.length === 0 && (
        <section className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-6 text-center sm:p-8">
          <p className="text-sm font-semibold text-ink">
            Select any family condition above to view foods to avoid
          </p>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-ink-muted">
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line bg-canvas px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent/50 hover:text-accent"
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
