"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Download, FileText, Plus } from "lucide-react";
import { SECONDARY_BUTTON_CLASS, INPUT_CLASS } from "@/components/ui/formStyles";
import type { TlTraceRequirement } from "@/types/test-lifecycle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocumentsDialog } from "@/components/test-lifecycle/trace/DocumentsDialog";
import { LinkSuggestions } from "@/components/test-lifecycle/trace/LinkSuggestions";
import { RequirementFormDialog } from "@/components/test-lifecycle/trace/RequirementFormDialog";
import { RadarPanel } from "@/components/test-lifecycle/trace/RadarPanel";
import { RequirementTable } from "@/components/test-lifecycle/trace/RequirementTable";
import { CoverageMatrix } from "@/components/test-lifecycle/trace/CoverageMatrix";
import { SummaryStrip } from "@/components/test-lifecycle/trace/SummaryStrip";
import { SyncBar, openSyncs, pendingChanges } from "@/components/test-lifecycle/trace/SyncBar";
import { SyncDiffDialog } from "@/components/test-lifecycle/trace/SyncDiffDialog";
import { usePermissions } from "@/hooks/usePermissions";
import { useAckTlSync, useSyncTlDocument, useTlSyncs, useTlTraceDetail } from "@/hooks/useTestLifecycle";
import { apiErrorMessage } from "@/lib/test-lifecycle";
import { traceCsvUrl } from "@/lib/traceability";

export default function TraceabilityDetailPage() {
  const { scopeId } = useParams<{ scopeId: string }>();
  const [env, setEnv] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [diffOpen, setDiffOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  // undefined = closed, null = new requirement, otherwise the edited one
  const [tab, setTab] = useState("brd");
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [form, setForm] = useState<TlTraceRequirement | null | undefined>(undefined);
  const { data: detail, isLoading, isError } = useTlTraceDetail(scopeId, env);
  const syncs = useTlSyncs(scopeId);
  const sync = useSyncTlDocument();
  const ack = useAckTlSync();
  const { can } = usePermissions();
  const canEdit = can("edit:tl_feature");

  if (isError) {
    return <p role="alert" className="text-danger text-[13px]">Impossibile caricare la tracciabilità.</p>;
  }
  if (isLoading || !detail) return <p className="text-text-muted text-[13px]">Caricamento…</p>;

  const shownEnv = env ?? detail.env;
  const contributing = detail.contributing_scopes ?? [];
  const brds = detail.requirements.filter((r) => r.kind === "brd");
  const srs = detail.requirements.filter((r) => r.kind === "srs");

  const handleSync = async (documentId: string) => {
    setSyncError(null);
    setSyncingId(documentId);
    try {
      await sync.mutateAsync({ documentId });
    } catch (error) {
      setSyncError(apiErrorMessage(error) ?? "Sincronizzazione non riuscita.");
    } finally {
      setSyncingId(null);
    }
  };

  const open = openSyncs(syncs.data);
  const handleAck = async (syncIds: string[]) => {
    for (const syncId of syncIds) await ack.mutateAsync({ syncId });
    setDiffOpen(false);
  };
  const showRequirement = (id: string) => {
    const target = detail.requirements.find((r) => r.id === id);
    if (!target) return;
    setTab(target.kind);
    setFocus((prev) => ({ id, n: (prev?.n ?? 0) + 1 }));
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link href="/test-lifecycle/tracciabilita" className="flex items-center gap-1 text-[12px] text-text-muted hover:underline">
            <ArrowLeft size={14} aria-hidden /> Tracciabilità
          </Link>
          <h1 className="text-xl font-semibold text-text">{detail.name}</h1>
          <span className="font-mono text-[12px] text-text-dim">{detail.prefix}</span>
          {contributing.length > 0 && (
            <span className="text-[12px] text-text-muted">
              {`Include gli scenari di: ${contributing.map((c) => c.name).join(", ")}`}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-[12px] text-text-dim">
            Ambiente
            <select
              className={INPUT_CLASS}
              value={shownEnv ?? ""}
              disabled={detail.environments_available.length === 0}
              onChange={(e) => setEnv(e.target.value || null)}
            >
              {detail.environments_available.length === 0 && <option value="">Nessun risultato</option>}
              {detail.environments_available.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </label>
          {canEdit && (
            <>
              <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={() => setDocsOpen(true)}>
                <FileText size={14} aria-hidden /> Documenti
              </button>
              <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={() => setForm(null)}>
                <Plus size={14} aria-hidden /> Nuovo requisito
              </button>
            </>
          )}
          <a href={traceCsvUrl(scopeId, shownEnv)} className={SECONDARY_BUTTON_CLASS}>
            <Download size={14} aria-hidden /> Esporta CSV
          </a>
        </div>
      </div>

      <SyncBar
        documents={detail.documents}
        pending={pendingChanges(open)}
        canEdit={canEdit}
        syncingId={syncingId}
        error={syncError}
        onSync={handleSync}
        onOpenDiff={() => setDiffOpen(true)}
      />
      {open.length > 0 && (
        <SyncDiffDialog
          syncs={open}
          canEdit={canEdit}
          open={diffOpen}
          onClose={() => setDiffOpen(false)}
          onAcknowledge={handleAck}
          pending={ack.isPending}
        />
      )}

      {canEdit && <LinkSuggestions scopeId={scopeId} requirements={detail.requirements} />}
      {docsOpen && (
        <DocumentsDialog scopeId={scopeId} documents={detail.documents} open onClose={() => setDocsOpen(false)} />
      )}
      {form !== undefined && (
        <RequirementFormDialog
          key={form?.id ?? "new"}
          scopeId={scopeId}
          prefix={detail.prefix}
          brds={brds}
          requirement={form ?? undefined}
          open
          onClose={() => setForm(undefined)}
        />
      )}

      <SummaryStrip detail={detail} />
      <CoverageMatrix requirements={detail.requirements} />

      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <TabsList>
          <TabsTrigger value="brd">{`BRD (${brds.length})`}</TabsTrigger>
          <TabsTrigger value="srs">{`SRS (${srs.length})`}</TabsTrigger>
          <TabsTrigger value="radar">{`Radar (${detail.radar.length})`}</TabsTrigger>
        </TabsList>
        <TabsContent value="brd">
          <RequirementTable requirements={brds} kind="brd" canEdit={canEdit} onEdit={setForm} focus={focus} showScope={contributing.length > 0} />
        </TabsContent>
        <TabsContent value="srs">
          <RequirementTable requirements={srs} kind="srs" canEdit={canEdit} onEdit={setForm} focus={focus} showScope={contributing.length > 0} />
        </TabsContent>
        <TabsContent value="radar">
          <RadarPanel findings={detail.radar} onSelect={showRequirement} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
