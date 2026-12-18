"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import {
  useDeleteTlTestObject,
  usePatchTlTestObject,
  useTlResultSuites,
  useTlScopes,
  useUpdateTlScope,
} from "@/hooks/useTestLifecycle";
import { apiErrorMessage } from "@/lib/test-lifecycle";
import type { TlTraceDetail } from "@/types/test-lifecycle";
import { TagPicker } from "./TagPicker";

/**
 * What a traceability object is made of: the scopes whose scenarios count for its coverage and
 * the test suites whose results count for its outcomes. Both are edited as tags.
 */
export function TraceLinksPanel({
  detail,
  testObjectId,
  canEdit,
}: {
  detail: TlTraceDetail;
  testObjectId: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const { data: scopes } = useTlScopes();
  const { data: suites } = useTlResultSuites(canEdit);
  const updateScope = useUpdateTlScope();
  const patch = usePatchTlTestObject();
  const remove = useDeleteTlTestObject();
  const [error, setError] = useState<string | null>(null);

  const linked = detail.contributing_scopes ?? [];
  const sources = detail.result_sources ?? [];
  const busy = updateScope.isPending || patch.isPending || remove.isPending;
  const fail = (fallback: string) => (e: unknown) => setError(apiErrorMessage(e) ?? fallback);

  const scopeOptions = (scopes ?? [])
    .map((s) => ({
      value: s.id,
      label: `${s.name} (${s.code})`,
      // linking a scope that belongs to another object moves it here
      hint: s.test_object && s.test_object_id !== testObjectId ? `ora collegato a ${s.test_object}` : undefined,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  // a linked scope is always shown, even before the scope list is loaded
  for (const s of linked) {
    if (!scopeOptions.some((o) => o.value === s.id)) scopeOptions.push({ value: s.id, label: `${s.name} (${s.code})`, hint: undefined });
  }
  const suiteOptions = Array.from(new Set([...(suites ?? []), ...sources])).map((name) => ({ value: name, label: name }));

  const setScope = (scopeId: string, testObject: string | null) => {
    setError(null);
    updateScope.mutate({ id: scopeId, test_object: testObject }, { onError: fail("Collegamento non riuscito.") });
  };
  const setSources = (next: string[]) => {
    setError(null);
    patch.mutate({ id: testObjectId, result_sources: next }, { onError: fail("Salvataggio non riuscito.") });
  };
  const empty = linked.length === 0 && detail.requirements.length === 0 && detail.documents.length === 0;

  return (
    <section
      aria-label="Collegamenti dell'oggetto di tracciabilità"
      className="flex flex-col gap-4 rounded-[var(--radius)] border border-border bg-surface p-4"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <TagPicker
          id="tl-trace-scopes"
          label="Ambiti collegati"
          description="Gli scenari di questi ambiti contano per la copertura dei requisiti."
          options={scopeOptions}
          selected={linked.map((s) => s.id)}
          onAdd={(id) => setScope(id, detail.name)}
          onRemove={(id) => setScope(id, null)}
          disabled={!canEdit || busy}
          placeholder="Collega un ambito…"
          empty="Nessun ambito collegato"
        />
        <TagPicker
          id="tl-trace-suites"
          label="Suite dei risultati"
          description="Gli esiti dei requisiti vengono dalle ultime esecuzioni di queste suite, come le riportano i risultati dei test."
          options={suiteOptions}
          selected={sources}
          onAdd={(name) => setSources([...sources, name])}
          onRemove={(name) => setSources(sources.filter((s) => s !== name))}
          disabled={!canEdit || busy}
          placeholder="Aggiungi una suite…"
          empty="Nessuna suite: i requisiti non hanno esiti"
        />
      </div>
      {error && (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      )}
      {canEdit && empty && (
        <div className="flex items-center gap-2 text-[12px] text-text-dim">
          <span>L&apos;oggetto è vuoto: se non serve, puoi eliminarlo.</span>
          <button
            type="button"
            className={SECONDARY_BUTTON_CLASS}
            disabled={busy}
            onClick={() =>
              remove.mutate(testObjectId, {
                onSuccess: () => router.push("/test-lifecycle/tracciabilita"),
                onError: fail("Eliminazione non riuscita."),
              })
            }
          >
            <Trash2 size={14} aria-hidden /> Elimina oggetto
          </button>
        </div>
      )}
    </section>
  );
}
