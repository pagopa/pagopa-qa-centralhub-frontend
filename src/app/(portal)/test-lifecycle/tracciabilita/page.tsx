"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { PRIMARY_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { NewTraceObjectForm } from "@/components/test-lifecycle/trace/NewTraceObjectForm";
import { TraceCard } from "@/components/test-lifecycle/trace/TraceCard";
import { usePermissions } from "@/hooks/usePermissions";
import { useTlTraceCards } from "@/hooks/useTestLifecycle";

export default function TraceabilityPage() {
  const { data, isLoading, isError } = useTlTraceCards();
  const { can } = usePermissions();
  const canEdit = can("edit:tl_feature");
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-text">Tracciabilità requisiti</h1>
          <p className="text-[13px] text-text-muted">
            Dai requisiti di business (BRD e SRS) agli scenari di test e ai loro esiti. Ogni oggetto di
            tracciabilità raccoglie i requisiti, gli ambiti i cui scenari li coprono e le suite da cui
            arrivano gli esiti.
          </p>
        </div>
        {canEdit && !creating && (
          <button type="button" className={PRIMARY_BUTTON_CLASS} onClick={() => setCreating(true)}>
            <Plus size={14} aria-hidden /> Nuovo oggetto
          </button>
        )}
      </div>
      {creating && (
        <div className="flex flex-col gap-2 rounded-[var(--radius)] border border-border bg-surface p-4">
          <span className="text-[13px] text-text">
            Nome del nuovo oggetto di tracciabilità: poi collega gli ambiti e le suite dei risultati.
          </span>
          <NewTraceObjectForm
            onCreated={(created) => router.push(`/test-lifecycle/tracciabilita/${created.id}`)}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}
      {isError ? (
        <p role="alert" className="text-danger text-[13px]">Impossibile caricare la tracciabilità.</p>
      ) : isLoading ? (
        <p className="text-text-muted text-[13px]">Caricamento…</p>
      ) : !data || data.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-text-muted text-[13px]">
            Nessun oggetto di tracciabilità. Creane uno, oppure collega un ambito dal suo form in Test Lifecycle.
          </p>
          <Link href="/test-lifecycle" className={SECONDARY_BUTTON_CLASS}>
            Vai a Test Lifecycle
          </Link>
        </div>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
          {data.map((card) => (
            <TraceCard key={card.test_object_id} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
