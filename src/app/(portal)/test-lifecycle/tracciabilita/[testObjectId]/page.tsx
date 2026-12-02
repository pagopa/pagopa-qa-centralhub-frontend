"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Download, FileText, Plus } from "lucide-react";
import { SECONDARY_BUTTON_CLASS, INPUT_CLASS } from "@/components/ui/formStyles";
import type { TlReferenceEnv, TlTraceRequirement } from "@/types/test-lifecycle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocumentsDialog } from "@/components/test-lifecycle/trace/DocumentsDialog";
import { LinkSuggestions } from "@/components/test-lifecycle/trace/LinkSuggestions";
import { RequirementFormDialog } from "@/components/test-lifecycle/trace/RequirementFormDialog";
import { InitiativeStrip } from "@/components/test-lifecycle/trace/InitiativeStrip";
import { RadarPanel } from "@/components/test-lifecycle/trace/RadarPanel";
import { RequirementTable } from "@/components/test-lifecycle/trace/RequirementTable";
import { CoverageMatrix } from "@/components/test-lifecycle/trace/CoverageMatrix";
import { SummaryStrip } from "@/components/test-lifecycle/trace/SummaryStrip";
import { SyncBar, openSyncs, pendingChanges } from "@/components/test-lifecycle/trace/SyncBar";
import { SyncDiffDialog } from "@/components/test-lifecycle/trace/SyncDiffDialog";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useAckTlSync,
  usePatchTlTestObject,
  useSyncTlDocument,
  useTlSyncs,
  useTlTraceDetail,
} from "@/hooks/useTestLifecycle";
import { apiErrorCode, apiErrorMessage } from "@/lib/test-lifecycle";
import { traceCsvUrl } from "@/lib/traceability";

export default function TraceabilityDetailPage() {
  const { testObjectId } = useParams<{ testObjectId: string }>();
  const [initiative, setInitiative] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  // the document whose last sync needs an initiative from the user
  const [initiativeNeeded, setInitiativeNeeded] = useState<string | null>(null);
  const [diffOpen, setDiffOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  // undefined = closed, null = new requirement, otherwise the edited one
  const [tab, setTab] = useState("brd");
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [form, setForm] = useState<TlTraceRequirement | null | undefined>(undefined);
  const { data: detail, isLoading, isError } = useTlTraceDetail(testObjectId);
  const patchTestObject = usePatchTlTestObject();
  const syncs = useTlSyncs(testObjectId);
  const sync = useSyncTlDocument();
  const ack = useAckTlSync();
  const { can } = usePermissions();
  const canEdit = can("edit:tl_feature");

  if (isError) {
    return <p role="alert" className="text-danger text-[13px]">Impossibile caricare la tracciabilità.</p>;
  }
  if (isLoading || !detail) return <p className="text-text-muted text-[13px]">Caricamento…</p>;

  const contributing = detail.contributing_scopes ?? [];
  // the chosen initiative only counts while it is still one of several (a refresh can remove it)
  const activeInitiative =
    detail.initiative_summaries.length > 1 &&
    detail.initiative_summaries.some((s) => s.initiative === initiative)
      ? initiative
      : null;
  const inScope = activeInitiative
    ? detail.requirements.filter((r) => r.initiative === activeInitiative)
    : detail.requirements;
  // the links of an SRS can reach BRDs of any initiative of the test object
  const allBrds = detail.requirements.filter((r) => r.kind === "brd");
  // while a change is being saved the select shows it, instead of snapping back to the old value
  const shownEnv = patchTestObject.isPending
    ? (patchTestObject.variables?.reference_env ?? null)
    : detail.reference_env;
  const brds = inScope.filter((r) => r.kind === "brd");
  const srs = inScope.filter((r) => r.kind === "srs");
  // "Tutti" shows the result of each environment, when there is more than one to compare
  const allEnvs =
    detail.reference_env === "ALL" && detail.environments_available.length > 1
      ? detail.environments_available
      : undefined;

  const handleSync = async (documentId: string, initiative?: string): Promise<boolean> => {
    setSyncError(null);
    setInitiativeNeeded(null);
    setSyncingId(documentId);
    try {
      await sync.mutateAsync({ documentId, ...(initiative ? { initiative } : {}) });
      return true;
    } catch (error) {
      setSyncError(apiErrorMessage(error) ?? "Sincronizzazione non riuscita.");
      if (["initiative_required", "initiative_mismatch"].includes(apiErrorCode(error) ?? "")) {
        setInitiativeNeeded(documentId);
      }
      return false;
    } finally {
      setSyncingId(null);
    }
  };

  const handleSyncAll = async () => {
    for (const doc of detail.documents) {
      if (!(await handleSync(doc.id))) break; // the error stays on screen for the document that failed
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
    setInitiative(null); // the requirement may belong to an initiative that is filtered out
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
          {contributing.length > 0 && (
            <span className="text-[12px] text-text-muted">
              {`Ambiti collegati: ${contributing.map((c) => c.name).join(", ")}`}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-[12px] text-text-dim">
            Ambiente
            <select
              className={INPUT_CLASS}
              value={shownEnv ?? ""}
              disabled={!canEdit || patchTestObject.isPending}
              onChange={(e) =>
                patchTestObject.mutate({
                  id: testObjectId,
                  reference_env: (e.target.value || null) as TlReferenceEnv | null,
                })
              }
            >
              <option value="">Automatico</option>
              <option value="DEV">DEV</option>
              <option value="UAT">UAT</option>
              <option value="PROD">PROD</option>
              <option value="ALL">Tutti</option>
            </select>
          </label>
          {patchTestObject.error && (
            <span role="alert" className="max-w-[220px] text-[12px] text-danger">
              {apiErrorMessage(patchTestObject.error) ?? "Impossibile cambiare l'ambiente."}
            </span>
          )}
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
          <a href={traceCsvUrl(testObjectId)} className={SECONDARY_BUTTON_CLASS}>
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
        initiativeNeeded={initiativeNeeded}
        onSync={(id) => void handleSync(id)}
        onSyncAll={() => void handleSyncAll()}
        onRetryWithInitiative={(id, initiative) => void handleSync(id, initiative)}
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

      {canEdit && <LinkSuggestions testObjectId={testObjectId} requirements={detail.requirements} />}
      {docsOpen && (
        <DocumentsDialog testObjectId={testObjectId} documents={detail.documents} open onClose={() => setDocsOpen(false)} />
      )}
      {form !== undefined && (
        <RequirementFormDialog
          key={form?.id ?? "new"}
          testObjectId={testObjectId}
          prefix={activeInitiative ?? detail.initiatives[0] ?? ""}
          brds={allBrds}
          requirement={form ?? undefined}
          open
          onClose={() => setForm(undefined)}
        />
      )}

      <InitiativeStrip initiatives={detail.initiative_summaries} selected={activeInitiative} onSelect={setInitiative} />
      <SummaryStrip detail={detail} />
      <CoverageMatrix requirements={detail.requirements} />

      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <TabsList>
          <TabsTrigger value="brd">{`BRD (${brds.length})`}</TabsTrigger>
          <TabsTrigger value="srs">{`SRS (${srs.length})`}</TabsTrigger>
          <TabsTrigger value="radar">{`Radar (${detail.radar.length})`}</TabsTrigger>
        </TabsList>
        <TabsContent value="brd">
          <RequirementTable requirements={brds} kind="brd" canEdit={canEdit} onEdit={setForm} focus={focus} showScope={contributing.length > 1} envs={allEnvs} />
        </TabsContent>
        <TabsContent value="srs">
          <RequirementTable requirements={srs} kind="srs" canEdit={canEdit} onEdit={setForm} focus={focus} showScope={contributing.length > 1} envs={allEnvs} />
        </TabsContent>
        <TabsContent value="radar">
          <RadarPanel findings={detail.radar} onSelect={showRequirement} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
