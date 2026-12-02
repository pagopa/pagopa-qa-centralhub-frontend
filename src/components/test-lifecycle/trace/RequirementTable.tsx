"use client";

import { useEffect, useMemo, useState } from "react";
import type { TlRequirementKind, TlTraceRequirement } from "@/types/test-lifecycle";
import {
  NO_FILTERS,
  RequirementFilters,
  applyFilters,
  type RequirementFilterState,
} from "./RequirementFilters";
import { RequirementRow } from "./RequirementRow";

export function RequirementTable({
  requirements,
  canEdit,
  onEdit,
  focus,
  showScope = false,
  envs,
}: {
  requirements: TlTraceRequirement[];
  kind: TlRequirementKind;
  canEdit: boolean;
  onEdit?: (requirement: TlTraceRequirement) => void;
  /** Opens a requirement and scrolls to it; `n` changes on every request so the same row can be asked twice. */
  focus?: { id: string; n: number } | null;
  /** Several scopes feed the test object: name the scope of each scenario. */
  showScope?: boolean;
  /** Environments to show one result badge each for (the "Tutti" view). */
  envs?: string[];
}) {
  const [filters, setFilters] = useState<RequirementFilterState>(NO_FILTERS);
  const [open, setOpen] = useState<Set<string>>(new Set());
  // A new focus request opens the row and drops the filters that would hide it. Adjusting the state
  // while rendering (guarded by the request number) avoids an extra render pass through an effect.
  const [handledFocus, setHandledFocus] = useState<number | null>(null);
  if (focus && focus.n !== handledFocus && requirements.some((r) => r.id === focus.id)) {
    setHandledFocus(focus.n);
    setFilters(NO_FILTERS);
    setOpen(new Set(open).add(focus.id));
  }
  useEffect(() => {
    if (!focus) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(`row-${focus.id}`)?.scrollIntoView?.({ block: "center" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [focus]);
  const shown = useMemo(() => applyFilters(requirements, filters), [requirements, filters]);
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (requirements.length === 0) {
    return <p className="text-text-muted text-[13px]">Nessun requisito</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <RequirementFilters value={filters} onChange={setFilters} />
      {shown.length === 0 ? (
        <p className="text-text-muted text-[13px]">Nessun requisito corrisponde ai filtri</p>
      ) : (
        <div className="flex flex-col gap-2">
          {shown.map((r) => (
            <RequirementRow
              key={r.id}
              requirement={r}
              expanded={open.has(r.id)}
              canEdit={canEdit}
              showScope={showScope}
              envs={envs}
              onToggle={() => toggle(r.id)}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
    </div>
  );
}
