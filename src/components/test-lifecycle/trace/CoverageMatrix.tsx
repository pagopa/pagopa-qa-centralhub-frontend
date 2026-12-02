import { Check, Minus } from "lucide-react";
import { TEST_TYPES, TEST_TYPE_LABEL } from "@/lib/traceability";
import type { TlTraceRequirement } from "@/types/test-lifecycle";

/** Heat matrix: which requirement is covered by which kind of test (a type counts only when covered). */
export function CoverageMatrix({ requirements }: { requirements: TlTraceRequirement[] }) {
  if (requirements.length === 0) {
    return <p className="text-text-muted text-[13px]">Nessun requisito</p>;
  }
  return (
    <div className="overflow-x-auto rounded-[var(--radius)] border border-border bg-surface">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-left text-text-muted">
            <th scope="col" className="px-3 py-2 font-medium">Requisito</th>
            {TEST_TYPES.map((t) => (
              <th key={t} scope="col" className="px-3 py-2 text-center font-medium">
                {TEST_TYPE_LABEL[t]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {requirements.map((r) => (
            <tr key={r.id} className="border-t border-border">
              <th scope="row" className="px-3 py-1.5 text-left font-mono font-normal">{r.code}</th>
              {TEST_TYPES.map((t) => {
                const on = r.coverage === "covered" && r.test_types.includes(t);
                return (
                  <td key={t} className="px-3 py-1.5 text-center">
                    <span
                      aria-label={`${r.code} ${TEST_TYPE_LABEL[t]}: ${on ? "coperto" : "non coperto"}`}
                      className="inline-flex h-5 w-8 items-center justify-center rounded-sm"
                      style={{
                        color: on ? "var(--success)" : "var(--text-dim)",
                        background: on ? "var(--success-soft)" : "var(--neutral-soft)",
                      }}
                    >
                      {on ? <Check size={14} aria-hidden /> : <Minus size={14} aria-hidden />}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
