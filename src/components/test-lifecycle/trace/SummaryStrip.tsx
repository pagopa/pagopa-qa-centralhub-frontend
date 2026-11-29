import {
  COVERAGE_ORDER,
  COVERAGE_PLURAL,
  IMPORTANCES,
  IMPORTANCE_LABEL,
  coverageTone,
  summarizeByImportance,
  toneColors,
} from "@/lib/traceability";
import type { TlTraceDetail } from "@/types/test-lifecycle";
import { ReadinessRing } from "./ReadinessRing";

/** Readiness ring and, per importance, a stacked bar of the coverage states with its text legend. */
export function SummaryStrip({ detail }: { detail: TlTraceDetail }) {
  const counts = summarizeByImportance(detail.requirements);
  const rows = IMPORTANCES.map((importance) => {
    const byState = counts[importance];
    const total = COVERAGE_ORDER.reduce((sum, state) => sum + byState[state], 0);
    return { importance, byState, total };
  }).filter((r) => r.total > 0);

  return (
    <div className="flex flex-wrap items-center gap-6 rounded-[var(--radius)] border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        <ReadinessRing value={detail.readiness} size={96} />
        <div className="flex flex-col text-[12px] text-text-muted">
          <span className="font-semibold text-text text-[13px]">Prontezza</span>
          <span>MUST coperti e superati</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 min-w-[260px]">
        {rows.map(({ importance, byState, total }) => (
          <div key={importance} role="group" aria-label={IMPORTANCE_LABEL[importance]} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold">{IMPORTANCE_LABEL[importance]}</span>
              <span className="font-mono text-[11px] text-text-muted">{total}</span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-subtle" aria-hidden>
              {COVERAGE_ORDER.filter((s) => byState[s] > 0).map((state) => (
                <span
                  key={state}
                  title={`${byState[state]} ${COVERAGE_PLURAL[state]}`}
                  style={{
                    width: `${(byState[state] / total) * 100}%`,
                    background: toneColors(coverageTone(state)).color,
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-3 text-[12px] text-text-muted">
              {COVERAGE_ORDER.filter((s) => byState[s] > 0).map((state) => (
                <span key={state}>{`${byState[state]} ${COVERAGE_PLURAL[state]}`}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
