"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { useDeleteTlTestObject, useTlScopes, useUpdateTlScope } from "@/hooks/useTestLifecycle";
import { apiErrorMessage } from "@/lib/test-lifecycle";
import type { TlContributingScope, TlTraceDetail } from "@/types/test-lifecycle";
import { TagPicker } from "./TagPicker";

function resultSource(scope: TlContributingScope) {
  if (!scope.result_suite) return `${scope.name}: nessuna suite (manca la cartella radice)`;
  return `${scope.name}: ${scope.result_suite}${scope.has_results ? "" : " (ancora nessun risultato)"}`;
}

/**
 * The scopes of a traceability object, edited as tags. Their scenarios cover the object's
 * requirements (which come from its documents); their suites, worked out from each scope's root
 * folder, give the outcomes.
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
  const updateScope = useUpdateTlScope();
  const remove = useDeleteTlTestObject();
  const [error, setError] = useState<string | null>(null);

  const linked = detail.contributing_scopes ?? [];
  const busy = updateScope.isPending || remove.isPending;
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

  const setScope = (scopeId: string, testObject: string | null) => {
    setError(null);
    updateScope.mutate({ id: scopeId, test_object: testObject }, { onError: fail("Collegamento non riuscito.") });
  };
  const empty = linked.length === 0 && detail.requirements.length === 0 && detail.documents.length === 0;

  return (
    <section
      aria-label="Ambiti dell'oggetto di tracciabilità"
      className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-surface p-4"
    >
      <TagPicker
        id="tl-trace-scopes"
        label="Ambiti collegati"
        description="I requisiti vengono dai documenti; gli scenari di questi ambiti li coprono e gli esiti delle loro suite ne danno lo stato."
        options={scopeOptions}
        selected={linked.map((s) => s.id)}
        onAdd={(id) => setScope(id, detail.name)}
        onRemove={(id) => setScope(id, null)}
        disabled={!canEdit || busy}
        placeholder="Collega un ambito…"
        empty="Nessun ambito collegato"
      />
      {linked.length > 0 && (
        <p className="text-[12px] text-text-dim">
          <span className="text-text-muted">Esiti da: </span>
          {linked.map(resultSource).join(" · ")}
        </p>
      )}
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
