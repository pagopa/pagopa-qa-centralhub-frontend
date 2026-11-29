"use client";

import Link from "next/link";
import { SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { TraceCard } from "@/components/test-lifecycle/trace/TraceCard";
import { useTlTraceCards } from "@/hooks/useTestLifecycle";

export default function TraceabilityPage() {
  const { data, isLoading, isError } = useTlTraceCards();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-text">Tracciabilità requisiti</h1>
        <p className="text-[13px] text-text-muted">
          Dai requisiti di business (BRD e SRS) agli scenari di test e ai loro esiti, per iniziativa.
        </p>
      </div>
      {isError ? (
        <p role="alert" className="text-danger text-[13px]">Impossibile caricare la tracciabilità.</p>
      ) : isLoading ? (
        <p className="text-text-muted text-[13px]">Caricamento…</p>
      ) : !data || data.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-text-muted text-[13px]">
            Nessuna iniziativa. Imposta il prefisso requisiti su un ambito per iniziare.
          </p>
          <Link href="/test-lifecycle" className={SECONDARY_BUTTON_CLASS}>
            Vai a Test Lifecycle
          </Link>
        </div>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
          {data.map((card) => (
            <TraceCard key={card.scope_id} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
