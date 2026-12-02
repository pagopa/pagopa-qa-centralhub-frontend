"use client";

import { useState } from "react";
import { SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { useSetTlRequirementLinks, useTlLinkSuggestions } from "@/hooks/useTestLifecycle";
import { apiErrorMessage } from "@/lib/test-lifecycle";
import type { TlTraceRequirement } from "@/types/test-lifecycle";

/** SRS that quote a BRD in their text: the user confirms each link, nothing is linked on its own. */
export function LinkSuggestions({
  testObjectId,
  requirements,
}: {
  testObjectId: string;
  requirements: TlTraceRequirement[];
}) {
  const { data } = useTlLinkSuggestions(testObjectId);
  const link = useSetTlRequirementLinks();
  const [error, setError] = useState<string | null>(null);
  if (!data || data.length === 0) return null;

  const currentIds = (srsId: string) => requirements.find((r) => r.id === srsId)?.brd_ids ?? [];

  const apply = async (items: typeof data) => {
    setError(null);
    const bySrs = new Map<string, string[]>();
    for (const s of items) {
      const ids = bySrs.get(s.srs_id) ?? [...currentIds(s.srs_id)];
      if (!ids.includes(s.brd_id)) ids.push(s.brd_id);
      bySrs.set(s.srs_id, ids);
    }
    try {
      for (const [id, ids] of bySrs) await link.mutateAsync({ id, ids });
    } catch (e) {
      setError(apiErrorMessage(e) ?? "Collegamento non riuscito.");
    }
  };

  return (
    <section
      aria-label="Collegamenti suggeriti"
      className="flex flex-col gap-2 rounded-[var(--radius)] border border-border bg-subtle p-3 text-[13px]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Collegamenti suggeriti SRS → BRD</h2>
        <button type="button" className={SECONDARY_BUTTON_CLASS} disabled={link.isPending} onClick={() => apply(data)}>
          Collega tutti
        </button>
      </div>
      <ul className="flex flex-col gap-1">
        {data.map((s) => (
          <li key={`${s.srs_id}-${s.brd_id}`} className="flex items-center gap-2">
            <span className="flex-1 font-mono text-[12px]">{`${s.srs_code} cita ${s.brd_code}`}</span>
            <button
              type="button"
              className={SECONDARY_BUTTON_CLASS}
              aria-label={`Collega ${s.srs_code} a ${s.brd_code}`}
              disabled={link.isPending}
              onClick={() => apply([s])}
            >
              Collega
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
