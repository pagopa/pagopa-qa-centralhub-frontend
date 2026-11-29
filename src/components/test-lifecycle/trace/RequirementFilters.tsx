import { INPUT_CLASS } from "@/components/ui/formStyles";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { IMPORTANCES, IMPORTANCE_LABEL } from "@/lib/traceability";
import type { TlImportance, TlTraceRequirement } from "@/types/test-lifecycle";

export type CoverageFilter = "all" | "covered" | "uncovered" | "review";

export interface RequirementFilterState {
  importance: TlImportance[];
  coverage: CoverageFilter;
  q: string;
}

export const NO_FILTERS: RequirementFilterState = { importance: [], coverage: "all", q: "" };

const needsReview = (r: TlTraceRequirement) =>
  r.review_needed || r.doc_state === "changed" || r.doc_state === "missing_in_document";

export function applyFilters(
  requirements: TlTraceRequirement[],
  f: RequirementFilterState,
): TlTraceRequirement[] {
  const q = f.q.trim().toLowerCase();
  return requirements.filter((r) => {
    if (f.importance.length && !f.importance.includes(r.importance)) return false;
    if (f.coverage === "covered" && r.coverage !== "covered") return false;
    if (f.coverage === "uncovered" && r.coverage === "covered") return false;
    if (f.coverage === "review" && !needsReview(r)) return false;
    return !q || r.code.toLowerCase().includes(q) || r.title.toLowerCase().includes(q);
  });
}

export function RequirementFilters({
  value,
  onChange,
}: {
  value: RequirementFilterState;
  onChange: (next: RequirementFilterState) => void;
}) {
  const toggle = (importance: TlImportance) =>
    onChange({
      ...value,
      importance: value.importance.includes(importance)
        ? value.importance.filter((i) => i !== importance)
        : [...value.importance, importance],
    });
  return (
    <div className="flex flex-wrap items-end gap-4">
      <fieldset className="flex flex-col gap-1">
        <legend className="text-xs text-text-dim">Importanza</legend>
        <div className="flex gap-3 text-[13px]">
          {IMPORTANCES.map((importance) => (
            <label key={importance} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={value.importance.includes(importance)}
                onChange={() => toggle(importance)}
              />
              {IMPORTANCE_LABEL[importance]}
            </label>
          ))}
        </div>
      </fieldset>
      <SegmentedControl<CoverageFilter>
        label="Copertura"
        value={value.coverage}
        onChange={(coverage) => onChange({ ...value, coverage })}
        options={[
          { value: "all", label: "Tutti" },
          { value: "covered", label: "Coperti" },
          { value: "uncovered", label: "Non coperti" },
          { value: "review", label: "Da rivedere" },
        ]}
      />
      <label className="flex flex-col gap-1 text-xs text-text-dim">
        Cerca
        <input
          className={INPUT_CLASS}
          value={value.q}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
          placeholder="Codice o titolo"
        />
      </label>
    </div>
  );
}
