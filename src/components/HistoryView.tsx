import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { FoodEvaluationRecord, GuidanceLevel } from '../types/health';

interface HistoryViewProps {
  history: FoodEvaluationRecord[];
  onOpenEvaluation: (record: FoodEvaluationRecord) => void;
  onDeleteItem: (id: string) => void;
  onStartScan: () => void;
}

type HistoryFilter = 'all' | GuidanceLevel;

const FILTERS: Array<{ id: HistoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'suitable', label: 'Aligned' },
  { id: 'caution', label: 'Review' },
  { id: 'avoid', label: 'Alerts' },
];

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

export function HistoryView({
  history,
  onOpenEvaluation,
  onDeleteItem,
  onStartScan,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const filtered =
    filter === 'all' ? history : history.filter((item) => item.verdict === filter);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Evaluation History</h1>
          <p className="mt-1 text-sm text-ink-muted">
            <span className="font-mono tabular-nums text-ink">{history.length}</span> saved{' '}
            {history.length === 1 ? 'evaluation' : 'evaluations'} · Stored locally in this browser
          </p>
        </div>

        <button
          type="button"
          onClick={onStartScan}
          className="inline-flex min-h-[38px] w-fit items-center justify-center rounded-lg bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
        >
          New Scan
        </button>
      </div>

      {/* Underline Filter Tabs */}
      <div
        role="group"
        aria-label="Filter scan history"
        className="mt-4 flex items-center gap-6 border-b border-line"
      >
        {FILTERS.map((item) => {
          const active = filter === item.id;
          const count =
            item.id === 'all'
              ? history.length
              : history.filter((record) => record.verdict === item.id).length;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(item.id)}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-[13px] transition-colors whitespace-nowrap ${
                active
                  ? 'border-accent font-semibold text-accent'
                  : 'border-transparent font-medium text-ink-muted hover:text-ink'
              }`}
            >
              <span>{item.label}</span>
              <span className="font-mono text-xs tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-sm font-semibold text-ink">
            {history.length === 0 ? 'Your evaluation history is empty' : 'No evaluations match this filter'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-ink-muted">
            {history.length === 0
              ? 'Every food you scan or look up from the nutrition database will be saved here for easy reference.'
              : 'Try switching to "All" or scan another food item.'}
          </p>
          <button
            type="button"
            onClick={onStartScan}
            className="mt-5 inline-flex min-h-[38px] items-center justify-center rounded-lg bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Start Food Scanner
          </button>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-canvas/70 text-xs font-medium text-ink-muted">
                  <th className="px-5 py-2.5 font-medium">Product</th>
                  <th className="px-4 py-2.5 font-medium">Guidance</th>
                  <th className="px-4 py-2.5 font-medium">Source</th>
                  <th className="px-4 py-2.5 text-right font-medium">Confidence</th>
                  <th className="px-4 py-2.5 text-right font-medium">Evaluated</th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((record) => {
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
                      <td className="px-5 py-3">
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
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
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
