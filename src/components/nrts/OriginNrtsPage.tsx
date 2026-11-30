"use client";

import { useState, type ReactNode } from "react";
import { useNrts, useNrtDetailsScenarios, useNrtsSuites, useFlakyScenarios, useRefreshTicketStatuses } from "@/hooks/useNrts";
import { useSuites } from "@/hooks/useSuites";
import NrtsTable from "@/components/nrts/NrtsTable";
import type { NrtsListObject } from "@/types";
import { SuiteCard } from "@/components/nrts/SuiteCard";
import {
  NRT_PAGE_SIZE,
  NRT_REVISION_RESULT_OPTIONS,
  NRT_TICKET_FILTER_ANY_STATUS,
  NRT_TICKET_STATUS_FILTER_OPTIONS,
  QG_REVISION_RESULT_OPTIONS,
} from "@/utils/nrtsCostants";
import type { RunOrigin } from "@/utils/nrtUtils";
import { ApiError } from "@/lib/api";
import { SELECT_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { RefreshCw } from "lucide-react";

export interface OriginNrtsPageProps {
  origin: RunOrigin;
  title: string;
  /** Rendered between the title and the suite cards (e.g. the Quality Gate launch form). */
  children?: ReactNode;
}

// The backend answers 404 when no run matches: that is an empty list, not a failure.
function isEmptyResult(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export default function OriginNrtsPage({ origin, title, children }: OriginNrtsPageProps) {
  // NRT runs are the ones that belong to neither TAS nor QG: the backend lists them without an origin.
  const isNrt = origin === "NRT";
  const queryOrigin = isNrt ? undefined : origin;
  const [page, setPage] = useState(1);
  const [selectedNrtId, setSelectedNrtId] = useState<string | undefined>();
  const {
    data: selectedNrtDetails,
    isLoading: isDetailsLoading,
    isError: hasDetailsError,
  } = useNrtDetailsScenarios(selectedNrtId);
  const [selectedSuite, setSelectedSuite] = useState<string | undefined>("");
  const [selectedOutcome, setSelectedOutcome] = useState("");
  const [selectedTicketStatus, setSelectedTicketStatus] = useState("");
  // The Quality Gate list has no ticket columns, so the ticket status filter is not offered there.
  const isQualityGate = origin === "QG";
  const outcomeOptions = isQualityGate ? QG_REVISION_RESULT_OPTIONS : NRT_REVISION_RESULT_OPTIONS;
  const { data: nrtsData, isLoading, error, refetch: refetchNrts, isFetching: isFetchingNrts } = useNrts({
        origin: queryOrigin,
        test_object: selectedSuite,
        revision_result: selectedOutcome || undefined,
        // "" = filter off; "any status" = only runs with a ticket; otherwise a Jira status.
        ticket_status: selectedTicketStatus && selectedTicketStatus !== NRT_TICKET_FILTER_ANY_STATUS
          ? selectedTicketStatus
          : undefined,
        with_tickets: selectedTicketStatus === NRT_TICKET_FILTER_ANY_STATUS ? true : undefined,
        page: page
    });
  const { data: suitesList, isLoading: isLoadingSuites } = useSuites(
    { origin: queryOrigin }
  );
  // Flaky scenarios are only tracked for NRT runs.
  const { data: flakyScenariosData } = useFlakyScenarios({ enabled: isNrt });
  // The backend answers 404 for an empty list, and React Query keeps the previous data when a
  // refetch fails: without this a deleted last run would stay on screen.
  const isEmpty = isEmptyResult(error);
  // A page past the end (e.g. the last run of a filtered page was just moved out of the filter) is
  // empty although earlier pages match: go back to the first page instead of showing an empty list.
  if (isEmpty && page > 1) setPage(1);
  const total = isEmpty ? 0 : nrtsData?.total ?? 0;
  const totalPages = Math.ceil(total / NRT_PAGE_SIZE);
  const [modified, setIsModified] = useState(false);
  const { data: suitesData, isLoading: suitesLoading, refetch: refetchSuites, isFetching: isFetchingSuites } = useNrtsSuites({
    origin: queryOrigin
  });
  const [nrtsWithSelectedDetails, setNrtsWithSelectedDetails] = useState<NrtsListObject[]>([]);
    
  const refreshTicketStatuses = useRefreshTicketStatuses();
  const isRefreshing = isFetchingNrts || isFetchingSuites || refreshTicketStatuses.isPending;

  async function handleRefresh() {
    // Drop locally cached row edits so the refreshed rows are shown as returned by the backend.
    setNrtsWithSelectedDetails([]);
    setIsModified(false);
    // Align the ticket statuses with Jira first; a failure (e.g. Jira unavailable) must not block the reload.
    await refreshTicketStatuses.mutateAsync().catch(() => undefined);
    await Promise.all([refetchNrts(), refetchSuites()]);
  }

  function handleNrtsChange(nrts: NrtsListObject[]) {
      setNrtsWithSelectedDetails(nrts);
  
    }
  
  function resetListSelection() {
      setPage(1);
      setSelectedNrtId(undefined);
      setIsModified(false);
      setNrtsWithSelectedDetails([]);
  }

  function handleSuiteCardClick(testObject: string) {
      setSelectedSuite((prev) => prev !== testObject ? testObject : undefined);
      resetListSelection();
  }

  function handleOutcomeChange(value: string) {
      setSelectedOutcome(value);
      resetListSelection();
  }

  function handleTicketStatusChange(value: string) {
      setSelectedTicketStatus(value);
      resetListSelection();
  }
    
    let nrtsToUse =  nrtsWithSelectedDetails.length === 0 ? (isEmpty ? [] : nrtsData?.items ?? []) : nrtsWithSelectedDetails;
    if (selectedNrtId !== undefined && selectedNrtDetails !== undefined) {
      nrtsToUse = nrtsToUse.map((nrt) => {
        if (nrt.test_run.id !== selectedNrtId) return nrt;
        const localScenarios = nrtsWithSelectedDetails.find(
          (run) => run.test_run.id === selectedNrtId,
        )?.test_execution;
        return {
          ...nrt,
          test_execution: selectedNrtDetails.map((scenario) => {
            const localScenario = localScenarios?.find((local) => local.id === scenario.id);
            return localScenario
              ? { ...scenario, revision_note: localScenario.revision_note }
              : scenario;
          }),
        };
      });
    }


  // Filter and refresh act on the list: they live in the toolbar of the list card.
  const listToolbar = (
    <div className="flex items-start gap-2">
      <select
        aria-label="Filtra per suite"
        className={`${SELECT_CLASS} w-52`}
        value={selectedSuite ?? ""}
        onChange={(e) => handleSuiteCardClick(e.target.value)}
      >
        <option value="">Tutte le suite</option>
        {suitesList?.map((s) => (
          <option key={s} value={s}>{s.toUpperCase()}</option>
        ))}
      </select>
      <select
        aria-label="Filtra per esito"
        className={`${SELECT_CLASS} w-44`}
        value={selectedOutcome}
        onChange={(e) => handleOutcomeChange(e.target.value)}
      >
        <option value="">Tutti gli esiti</option>
        {outcomeOptions.map(({ value, label }) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      {!isQualityGate && (
        <div className="flex flex-col gap-1">
          <select
            aria-label="Filtra per stato ticket"
            className={`${SELECT_CLASS} w-52`}
            value={selectedTicketStatus}
            onChange={(e) => handleTicketStatusChange(e.target.value)}
          >
            <option value="">-</option>
            <option value={NRT_TICKET_FILTER_ANY_STATUS}>Tutti gli stati</option>
            {NRT_TICKET_STATUS_FILTER_OPTIONS.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <span className="px-1 font-mono text-[10px] uppercase tracking-wide text-text-dim">
            Run collegate a ticket Jira
          </span>
        </div>
      )}
      <button
        type="button"
        onClick={() => void handleRefresh()}
        disabled={isRefreshing}
        aria-label="Aggiorna elenco"
        title="Aggiorna elenco"
        className={`${SECONDARY_BUTTON_CLASS} px-2.5`}
      >
        <RefreshCw className={`size-4 ${isRefreshing ? "animate-spin" : ""}`} aria-hidden />
      </button>
    </div>
  );

  if (isLoading || isLoadingSuites) return <p className="text-text-muted text-[13px]">Caricamento...</p>;

  return (
    <div className="flex flex-col gap-6"> 
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold text-text">{title}</h1>
        <span className="text-[13px] text-text-muted font-mono">({total} totali)</span>
      </div>
      <div>
        <p
          className="font-mono uppercase text-text-muted mb-3"
          style={{ fontSize: 10, letterSpacing: ".06em" }}
        >
          Suite — ultimo run
        </p>
        {suitesLoading ? (
          <p className="text-text-muted text-[13px]">Caricamento…</p>
        ) : (
          <div className="flex gap-3 flex-wrap">
            {suitesData
              ?.filter(({ suite }) => suitesList?.includes(suite.test_object))
              .map(({ suite, trend }) => (
                <SuiteCard
                  key={suite.test_object}
                  suite={suite}
                  trend={trend}
                  onClick={() => handleSuiteCardClick(suite.test_object)}
                />
              ))}
            {isNrt && suitesData?.length === 0 && (
              <p className="text-text-muted text-[13px]">
                Nessuna suite configurata. Vai in Settings → Integrations.
              </p>
            )}
          </div>
        )}
      </div>
      {children}
      <section aria-labelledby="runs-list-title">
        <p
          id="runs-list-title"
          className="font-mono uppercase text-text-muted mb-3"
          style={{ fontSize: 10, letterSpacing: ".06em" }}
        >
          Elenco run
        </p>
        {error != null && !isEmptyResult(error) ? (
          <div className="rounded-[var(--radius)] border border-border bg-surface">
            <div className="border-b border-border p-3">{listToolbar}</div>
            <p className="p-4 text-text-muted text-[13px]">Errore nel caricamento degli NRT</p>
          </div>
        ) : (
          <NrtsTable
            toolbar={listToolbar}
            runs={nrtsToUse}
            onNrtsChange={handleNrtsChange}
            totalPages={totalPages}
            onRowClick={setSelectedNrtId}
            selectedNrt={selectedNrtId}
            isDetailsLoading={isDetailsLoading}
            hasDetailsError={hasDetailsError}
            modified={modified}
            onModifiedChange={setIsModified}
            flakyScenariosData={isNrt ? flakyScenariosData ?? [] : []}
            page={page}
            setPage={setPage}
            isTasOnly={!isNrt}
            origin={origin}
          />
        )}
      </section>
    </div>
  );
}