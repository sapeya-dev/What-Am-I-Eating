import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronRight,
  ListOrdered,
  Play,
} from 'lucide-react';
import heroFoodScan from '../assets/images/hero_food_scan_1798089109131.jpg';
import { resolveFamilyConditionGuides } from '../data/geneticGuidance';
import { classifyVitals } from '../lib/vitalsGuidance';
import { AppScreen, FoodEvaluationRecord, HealthProfile } from '../types/health';

interface HomeViewProps {
  profile: HealthProfile;
  history: FoodEvaluationRecord[];
  onNavigate: (screen: AppScreen) => void;
  onOpenEvaluation: (record: FoodEvaluationRecord) => void;
}

type SnapshotTab = 'vitals' | 'conditions' | 'genetic';

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HomeView({ profile, history, onNavigate, onOpenEvaluation }: HomeViewProps) {
  const [activeTab, setActiveTab] = useState<SnapshotTab>('vitals');
  const [imgFailed, setImgFailed] = useState(false);

  const recentScans = history.slice(0, 6);
  const alignedCount = history.filter((item) => item.verdict === 'suitable').length;
  const cautionCount = history.filter((item) => item.verdict === 'caution').length;
  const avoidCount = history.filter((item) => item.verdict === 'avoid').length;
  const alignedPct = history.length > 0 ? Math.round((alignedCount / history.length) * 100) : null;

  const vitalBadges = classifyVitals(profile.vitals);
  const elevatedVitalsCount = vitalBadges.filter(
    (b) => b.status === 'high' || b.status === 'elevated' || b.status === 'low',
  ).length;

  const familyHistory = profile.familyHistory ?? [];
  const { matched: matchedGuides } = resolveFamilyConditionGuides(familyHistory);
  const topAvoidItems = matchedGuides
    .flatMap((guide) =>
      guide.avoidFoods.slice(0, 2).map((item) => ({
        condition: guide.shortLabel,
        food: item.food,
        swap: item.swap,
      })),
    )
    .slice(0, 4);

  const lastScan = history[0] ?? null;

  const alignedWidth = history.length > 0 ? (alignedCount / history.length) * 100 : 0;
  const cautionWidth = history.length > 0 ? (cautionCount / history.length) * 100 : 0;
  const avoidWidth = history.length > 0 ? (avoidCount / history.length) * 100 : 0;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      {/* Page Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Overview</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {profile.name} · Age <span className="font-mono tabular-nums">{profile.age}</span>
            {profile.vitals?.measuredAt ? ` · Latest readings ${profile.vitals.measuredAt}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-line bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-subtle whitespace-nowrap"
          >
            <ListOrdered className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <span>Rank 8+ Foods</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Start Live Scan</span>
          </button>
        </div>
      </div>

      {/* Unified Enterprise 4-Column KPI Strip */}
      <section
        aria-label="Health summary"
        className="mt-6 grid divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x"
      >
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="group flex flex-col justify-between px-5 py-4 text-left transition-colors hover:bg-surface-subtle/60 sm:border-r sm:border-b sm:border-line xl:border-r-0 xl:border-b-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Total evaluations</span>
            <ChevronRight
              className="h-4 w-4 text-line-strong transition-colors group-hover:text-accent"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              {history.length}
            </span>
            <span className="text-xs text-ink-muted">
              {history.length === 0
                ? 'Ready to scan'
                : avoidCount > 0
                  ? `${avoidCount} alert${avoidCount === 1 ? '' : 's'}`
                  : 'No alerts'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="group flex flex-col justify-between px-5 py-4 text-left transition-colors hover:bg-surface-subtle/60 sm:border-b sm:border-line xl:border-b-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Aligned choices</span>
            <ChevronRight
              className="h-4 w-4 text-line-strong transition-colors group-hover:text-accent"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              {alignedPct !== null ? `${alignedPct}%` : '—'}
            </span>
            <span className="text-xs text-ink-muted">
              {history.length > 0 ? `${alignedCount} of ${history.length}` : 'No scans yet'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('genetic')}
          className="group flex flex-col justify-between px-5 py-4 text-left transition-colors hover:bg-surface-subtle/60 sm:border-r sm:border-line xl:border-r-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Family conditions</span>
            <ChevronRight
              className="h-4 w-4 text-line-strong transition-colors group-hover:text-accent"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              {familyHistory.length}
            </span>
            <span className="text-xs text-ink-muted">
              {familyHistory.length === 0 ? 'Add family history' : 'tracked for triggers'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="group flex flex-col justify-between px-5 py-4 text-left transition-colors hover:bg-surface-subtle/60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Health readings</span>
            <ChevronRight
              className="h-4 w-4 text-line-strong transition-colors group-hover:text-accent"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              {vitalBadges.length}
            </span>
            <span
              className={`text-xs ${
                elevatedVitalsCount > 0 ? 'font-medium text-caution' : 'text-ink-muted'
              }`}
            >
              {vitalBadges.length === 0
                ? 'Add readings'
                : elevatedVitalsCount > 0
                  ? `${elevatedVitalsCount} outside typical`
                  : 'All in range'}
            </span>
          </div>
        </button>
      </section>

      {/* Main 2-Column Enterprise Grid */}
      <section className="mt-6 grid items-stretch gap-6 lg:grid-cols-12">
        {/* Left: Personal Health Snapshot with Underline Tabs & Tables */}
        <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 pt-3 sm:px-5 sm:pt-4">
              <div
                role="tablist"
                aria-label="Personal health snapshot"
                className="flex max-w-full items-center gap-4 overflow-x-auto sm:gap-5"
              >
                {(
                  [
                    { id: 'vitals', label: 'Vitals', count: vitalBadges.length },
                    {
                      id: 'conditions',
                      label: 'Conditions',
                      count: profile.conditions.length + profile.allergies.length,
                    },
                    { id: 'genetic', label: 'Genetic', count: familyHistory.length },
                  ] as Array<{ id: SnapshotTab; label: string; count: number }>
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 pb-2.5 text-[13px] transition-colors whitespace-nowrap sm:pb-3 ${
                        active
                          ? 'border-accent font-semibold text-accent'
                          : 'border-transparent font-medium text-ink-muted hover:text-ink'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          active ? 'text-accent' : 'text-ink-muted'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onNavigate(activeTab === 'genetic' ? 'genetic' : 'profile')}
                className="mb-2.5 inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent hover:text-accent-hover whitespace-nowrap sm:mb-3"
              >
                <span>
                  {activeTab === 'genetic'
                    ? 'Manage list'
                    : activeTab === 'vitals'
                      ? vitalBadges.length > 0
                        ? 'Update'
                        : 'Add readings'
                      : 'Edit profile'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {activeTab === 'vitals' && (
              <div className="p-5">
                {vitalBadges.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-line bg-canvas px-5 py-6">
                    <p className="text-sm font-semibold text-ink">No health readings recorded yet</p>
                    <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-ink-muted">
                      Record optional HbA1c, fasting or post-meal sugar, blood pressure, cholesterol,
                      TSH, or uric acid so food evaluations adjust to your numbers automatically.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('profile')}
                      className="mt-3 text-[13px] font-semibold text-accent hover:text-accent-hover"
                    >
                      Add health readings
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-line text-xs font-medium text-ink-muted">
                          <th className="py-2 pr-4 font-medium">Reading</th>
                          <th className="py-2 pr-4 text-right font-medium">Value</th>
                          <th className="py-2 text-right font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {vitalBadges.map((badge) => {
                          const stateClass =
                            badge.status === 'high'
                              ? 'text-danger'
                              : badge.status === 'elevated' || badge.status === 'low'
                                ? 'text-caution'
                                : 'text-ok';
                          return (
                            <tr key={badge.id}>
                              <td className="py-2.5 pr-4 font-medium text-ink">{badge.label}</td>
                              <td className="py-2.5 pr-4 text-right font-mono font-medium tabular-nums text-ink">
                                {badge.valueText}
                              </td>
                              <td className={`py-2.5 text-right text-xs font-semibold ${stateClass}`}>
                                {badge.statusLabel}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'conditions' && (
              <dl className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Conditions</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {profile.conditions.length > 0 ? profile.conditions.join(', ') : 'None selected'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Health goals</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {profile.goals.length > 0 ? profile.goals.join(', ') : 'None selected'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Allergies</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {profile.allergies.length > 0 ? profile.allergies.join(', ') : 'None selected'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Dietary preferences</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {profile.dietaryPreferences.length > 0
                      ? profile.dietaryPreferences.join(', ')
                      : 'None selected'}
                  </dd>
                </div>
              </dl>
            )}

            {activeTab === 'genetic' && (
              <div className="p-5">
                {familyHistory.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-line bg-canvas px-5 py-6">
                    <p className="text-sm font-semibold text-ink">
                      Track inherited health conditions
                    </p>
                    <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-ink-muted">
                      Add conditions that run in your family — such as thyroid, diabetes, or high
                      blood pressure — to see trigger foods to avoid and automatic scan alerts.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('genetic')}
                      className="mt-3 text-[13px] font-semibold text-accent hover:text-accent-hover"
                    >
                      Configure Genetic Awareness
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-[13px] text-ink-muted">
                      Tracked:{' '}
                      <span className="font-medium text-ink">{familyHistory.join(', ')}</span>
                    </p>
                    {topAvoidItems.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-[13px]">
                          <thead>
                            <tr className="border-b border-line text-xs font-medium text-ink-muted">
                              <th className="py-2 pr-4 font-medium">Trigger food</th>
                              <th className="py-2 pr-4 font-medium">Condition</th>
                              <th className="py-2 font-medium">Suggested swap</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {topAvoidItems.map((entry) => (
                              <tr key={`${entry.condition}-${entry.food}`}>
                                <td className="py-2.5 pr-4 font-medium text-ink">{entry.food}</td>
                                <td className="py-2.5 pr-4 text-ink-muted">{entry.condition}</td>
                                <td className="py-2.5 text-ok">{entry.swap}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Clean Horizontal Proportional Alignment Bar */}
          <div className="border-t border-line bg-canvas/50 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">Evaluation breakdown</span>
              <div className="flex flex-wrap items-center gap-4 text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-ok" aria-hidden="true" />
                  <span>
                    Aligned{' '}
                    <span className="font-mono font-semibold tabular-nums text-ink">
                      {alignedCount}
                    </span>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-caution" aria-hidden="true" />
                  <span>
                    Review{' '}
                    <span className="font-mono font-semibold tabular-nums text-ink">
                      {cautionCount}
                    </span>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-danger" aria-hidden="true" />
                  <span>
                    Alert{' '}
                    <span className="font-mono font-semibold tabular-nums text-ink">
                      {avoidCount}
                    </span>
                  </span>
                </span>
              </div>
            </div>
            <div
              className="mt-2.5 flex h-2 w-full overflow-hidden rounded bg-line/70"
              role="img"
              aria-label={`Evaluations: ${alignedCount} aligned, ${cautionCount} review, ${avoidCount} alert`}
            >
              {alignedWidth > 0 && (
                <div className="h-full bg-ok transition-all" style={{ width: `${alignedWidth}%` }} />
              )}
              {cautionWidth > 0 && (
                <div
                  className="h-full bg-caution transition-all"
                  style={{ width: `${cautionWidth}%` }}
                />
              )}
              {avoidWidth > 0 && (
                <div
                  className="h-full bg-danger transition-all"
                  style={{ width: `${avoidWidth}%` }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right: Clean Scanner Quick-Launch Card */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-5">
          <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-line bg-surface-subtle">
            {!imgFailed ? (
              <img
                src={heroFoodScan}
                alt="Fresh produce and packaged groceries ready for nutrition evaluation"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-surface-subtle">
                <Camera className="h-10 w-10 text-ink-muted" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <h2 className="text-base font-semibold text-ink">Food Scanner</h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                Scan a live item, ingredient label, or barcode across{' '}
                <span className="font-mono font-medium tabular-nums text-ink">8,105</span> indexed
                foods. Get instant spoken guidance in English or Tamil tailored to your vitals and
                family history.
              </p>

              {lastScan && (
                <div className="mt-4 rounded-lg border border-line bg-canvas px-3.5 py-2.5">
                  <p className="text-xs font-medium text-ink-muted">
                    Latest scan · {formatShortDate(lastScan.createdAt)}
                  </p>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {lastScan.product.productName}
                    </p>
                    <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-ink-muted">
                      {Math.round(lastScan.product.confidence * 100)}%
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Open Food Scanner</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface-subtle whitespace-nowrap"
              >
                Compare Basket
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Lower Full-Width Enterprise Data Table */}
      <section className="mt-6 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Recent evaluations</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Saved locally in this browser for quick review
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-accent hover:text-accent-hover whitespace-nowrap"
            >
              View all ({history.length})
            </button>
          )}
        </div>

        {recentScans.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-semibold text-ink">No foods evaluated yet</p>
            <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-ink-muted">
              Scan a packaged product, upload a nutrition label photo, or look up a food by barcode
              to see your personalized evaluation table here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="mt-4 inline-flex min-h-[38px] items-center justify-center rounded-lg bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              Open scanner
            </button>
          </div>
        ) : (
          <>
            {/* Compact mobile list without horizontal clipping */}
            <ul className="divide-y divide-line md:hidden">
              {recentScans.map((record) => {
                const toneClass =
                  record.verdict === 'avoid'
                    ? 'text-danger'
                    : record.verdict === 'caution'
                      ? 'text-caution'
                      : record.verdict === 'suitable'
                        ? 'text-ok'
                        : 'text-ink-muted';

                return (
                  <li key={record.id}>
                    <button
                      type="button"
                      onClick={() => onOpenEvaluation(record)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-subtle/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {record.product.productName}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">
                          <span className={`font-semibold ${toneClass}`}>{record.verdictLabel}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{record.provenance.label}</span>
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-xs font-semibold tabular-nums text-ink">
                          {Math.round(record.product.confidence * 100)}%
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                          {formatShortDate(record.createdAt)}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Full enterprise table for tablet/desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-xs font-medium text-ink-muted">
                    <th className="px-5 py-2.5 font-medium">Product</th>
                    <th className="px-4 py-2.5 font-medium">Guidance</th>
                    <th className="px-4 py-2.5 font-medium">Source</th>
                    <th className="px-4 py-2.5 text-right font-medium">Confidence</th>
                    <th className="px-5 py-2.5 text-right font-medium">Evaluated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recentScans.map((record) => {
                    const toneClass =
                      record.verdict === 'avoid'
                        ? 'text-danger'
                        : record.verdict === 'caution'
                          ? 'text-caution'
                          : record.verdict === 'suitable'
                            ? 'text-ok'
                            : 'text-ink-muted';

                    return (
                      <tr
                        key={record.id}
                        onClick={() => onOpenEvaluation(record)}
                        className="cursor-pointer transition-colors hover:bg-surface-subtle/70"
                      >
                        <td className="px-5 py-3 font-medium text-ink">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenEvaluation(record);
                            }}
                            className="text-left font-medium text-ink hover:text-accent"
                          >
                            {record.product.productName}
                          </button>
                        </td>
                        <td className={`px-4 py-3 text-xs font-semibold ${toneClass}`}>
                          {record.verdictLabel}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{record.provenance.label}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                          {Math.round(record.product.confidence * 100)}%
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-ink-muted">
                          {formatShortDate(record.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
