import { useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Search, Trash2 } from 'lucide-react';
import { FoodEvaluationRecord, GuidanceLevel } from '../types/health';
import { FoodCategoryIcon } from './FoodCategoryIcon';

interface HistoryViewProps {
  history: FoodEvaluationRecord[];
  onOpenEvaluation: (record: FoodEvaluationRecord) => void;
  onDeleteItem: (id: string) => void;
  onStartScan: () => void;
}

type HistoryFilter = 'all' | GuidanceLevel;

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function GuidancePill({ verdict, label }: { verdict: FoodEvaluationRecord['verdict']; label: string }) {
  if (verdict === 'suitable') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857] whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (verdict === 'caution') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-semibold text-[#B45309] whitespace-nowrap">
        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (verdict === 'avoid') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-semibold text-[#B91C1C] whitespace-nowrap">
        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-secondary whitespace-nowrap">
      {label}
    </span>
  );
}

function SourcePill({ source, label }: { source: FoodEvaluationRecord['provenance']['source']; label: string }) {
  if (source === 'ai_estimate') {
    return (
      <span className="inline-flex items-center rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 py-0.5 text-xs font-medium text-[#6D28D9] whitespace-nowrap">
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-medium text-[#1D4ED8] whitespace-nowrap">
      {label}
    </span>
  );
}

export function HistoryView({
  history,
  onOpenEvaluation,
  onDeleteItem,
  onStartScan,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const q = searchQuery.trim().toLowerCase();
  const filtered = history.filter((item) => {
    if (filter !== 'all' && item.verdict !== filter) return false;
    if (!q) return true;
    return (
      item.product.productName.toLowerCase().includes(q) ||
      (item.product.brand ?? '').toLowerCase().includes(q) ||
      item.provenance.label.toLowerCase().includes(q)
    );
  });

  const countAll = history.length;
  const countAligned = history.filter((i) => i.verdict === 'suitable').length;
  const countReview = history.filter((i) => i.verdict === 'caution').length;
  const countAlert = history.filter((i) => i.verdict === 'avoid').length;

  return (
    <main className="mx-auto w-full max-w-7xl bg-white px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">Evaluation History</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            <span className="font-mono font-semibold tabular-nums text-ink">{history.length}</span>{' '}
            saved {history.length === 1 ? 'evaluation' : 'evaluations'} · Stored locally in this
            browser
          </p>
        </div>

        <button
          type="button"
          onClick={onStartScan}
          className="inline-flex min-h-[40px] w-fit items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#4F46E5] px-4 text-[13px] font-semibold text-white shadow-[0_2px_10px_rgba(37,99,235,0.28)] transition-all hover:from-[#1D4ED8] hover:to-[#4338CA] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Scan</span>
        </button>
      </div>

      {/* Colored Pill Filters + Live Search */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter scan history"
          className="flex flex-wrap items-center gap-2"
        >
        <button
          type="button"
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            filter === 'all'
              ? 'border-[#2563EB] bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white shadow-xs'
              : 'border-line bg-white text-ink-secondary hover:bg-sidebar'
          }`}
        >
          <span>All</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
              filter === 'all' ? 'bg-white/25 text-white' : 'bg-[#F3F4F6] text-ink-secondary'
            }`}
          >
            {countAll}
          </span>
        </button>

        <button
          type="button"
          aria-pressed={filter === 'suitable'}
          onClick={() => setFilter('suitable')}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            filter === 'suitable'
              ? 'border-[#10B981] bg-[#10B981] text-white shadow-xs'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Aligned</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
              filter === 'suitable' ? 'bg-white/25 text-white' : 'bg-white/80 text-[#047857]'
            }`}
          >
            {countAligned}
          </span>
        </button>

        <button
          type="button"
          aria-pressed={filter === 'caution'}
          onClick={() => setFilter('caution')}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            filter === 'caution'
              ? 'border-[#F59E0B] bg-[#F59E0B] text-white shadow-xs'
              : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]'
          }`}
        >
          <span>Review</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
              filter === 'caution' ? 'bg-white/25 text-white' : 'bg-white/80 text-[#B45309]'
            }`}
          >
            {countReview}
          </span>
        </button>

        <button
          type="button"
          aria-pressed={filter === 'avoid'}
          onClick={() => setFilter('avoid')}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            filter === 'avoid'
              ? 'border-[#EF4444] bg-[#EF4444] text-white shadow-xs'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
          }`}
        >
          <span>Alerts</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
              filter === 'avoid' ? 'bg-white/25 text-white' : 'bg-white/80 text-[#B91C1C]'
            }`}
          >
            {countAlert}
          </span>
        </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products or sources..."
            aria-label="Search evaluation history"
            className="min-h-[38px] w-full rounded-xl border border-line bg-white pr-3 pl-9 text-xs text-ink placeholder:text-ink-muted/80 focus:border-accent sm:text-[13px]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-[#F8FAFC] p-10 text-center">
          <p className="text-sm font-bold text-ink">
            {history.length === 0
              ? 'Your evaluation history is empty'
              : 'No evaluations match this filter'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-ink-muted">
            {history.length === 0
              ? 'Every food you scan or look up from the nutrition database will be saved here for easy reference.'
              : 'Try clearing your search or switching back to "All".'}
          </p>
          {history.length === 0 ? (
            <button
              type="button"
              onClick={onStartScan}
              className="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] px-5 text-[13px] font-semibold text-white shadow-xs transition-all active:scale-[0.98]"
            >
              Start Food Scanner
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearchQuery('');
              }}
              className="mt-5 inline-flex min-h-[38px] items-center justify-center rounded-xl border border-line bg-white px-4 text-xs font-semibold text-ink transition-colors hover:bg-sidebar"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="ui-card mt-5 overflow-hidden rounded-2xl">
          {/* Compact Mobile List */}
          <ul className="divide-y divide-line md:hidden">
            {filtered.map((record) => {
              const conf = Math.round(record.product.confidence * 100);
              return (
                <li key={record.id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onOpenEvaluation(record)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <FoodCategoryIcon
                      name={record.product.productName}
                      category={record.product.category}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {record.product.productName}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <GuidancePill verdict={record.verdict} label={record.verdictLabel} />
                        <span className="font-mono text-xs font-semibold tabular-nums text-ink-secondary">
                          {conf}%
                        </span>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(record.id)}
                    aria-label={`Delete '${record.product.productName}' from scan history`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Desktop Brand-Kit Data Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-[#F8FAFC] text-xs font-semibold text-ink-muted">
                  <th className="px-5 py-3">Product</th>
                  <th className="px-4 py-3">Guidance</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Confidence</th>
                  <th className="px-4 py-3 text-right">Evaluated</th>
                  <th className="px-4 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((record) => {
                  const conf = Math.round(record.product.confidence * 100);
                  return (
                    <tr
                      key={record.id}
                      onClick={() => onOpenEvaluation(record)}
                      className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenEvaluation(record);
                          }}
                          className="flex items-center gap-3 text-left font-semibold text-ink hover:text-accent"
                        >
                          <FoodCategoryIcon
                            name={record.product.productName}
                            category={record.product.category}
                          />
                          <span>{record.product.productName}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <GuidancePill verdict={record.verdict} label={record.verdictLabel} />
                      </td>
                      <td className="px-4 py-3">
                        <SourcePill source={record.provenance.source} label={record.provenance.label} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 font-mono text-xs font-semibold tabular-nums text-ink">
                            {conf}%
                          </span>
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E5E7EB]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#10B981] transition-all duration-300 ease-out"
                              style={{ width: `${Math.min(100, Math.max(8, conf))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-ink-muted">
                        {formatDate(record.createdAt)}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteItem(record.id);
                          }}
                          aria-label={`Delete '${record.product.productName}' from scan history`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}
