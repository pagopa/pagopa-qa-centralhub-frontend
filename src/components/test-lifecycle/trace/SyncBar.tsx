import { useState } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";
import { SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { Spinner } from "@/components/ui/Spinner";
import { InitiativeRetry } from "./InitiativeRetry";
import type { TlRequirementDocument, TlRequirementSyncInfo } from "@/types/test-lifecycle";

/** Synchronisations nobody has acknowledged and that actually changed something. */
export function openSyncs(syncs: TlRequirementSyncInfo[] | undefined): TlRequirementSyncInfo[] {
  return (syncs ?? []).filter(
    (s) => !s.acknowledged_at && s.diff.added.length + s.diff.changed.length + s.diff.removed.length > 0,
  );
}

export function pendingChanges(syncs: TlRequirementSyncInfo[]): number {
  return syncs.reduce((n, s) => n + s.diff.added.length + s.diff.changed.length + s.diff.removed.length, 0);
}

export function SyncBar({
  documents,
  pending,
  canEdit,
  syncingId,
  error,
  initiativeNeeded,
  onSync,
  onSyncAll,
  onRetryWithInitiative,
  onOpenDiff,
}: {
  documents: TlRequirementDocument[];
  /** Changes of the synchronisations nobody has looked at yet. */
  pending: number;
  canEdit: boolean;
  syncingId: string | null;
  error: string | null;
  /** The document that could not be placed in an initiative: asks the user for it. */
  initiativeNeeded: string | null;
  onSync: (documentId: string) => void;
  onSyncAll: () => void;
  onRetryWithInitiative: (documentId: string, initiative: string) => void;
  onOpenDiff: () => void;
}) {
  const [open, setOpen] = useState(false);
  const count = documents.length;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {count === 0 ? (
          <span className="text-[13px] text-text-muted">Nessun documento collegato</span>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className={SECONDARY_BUTTON_CLASS}
          >
            <ChevronDown size={14} aria-hidden className={open ? "rotate-180" : ""} />
            {count === 1 ? "1 documento" : `${count} documenti`}
          </button>
        )}
        {canEdit && count > 0 && (
          <button type="button" className={SECONDARY_BUTTON_CLASS} disabled={syncingId !== null} onClick={onSyncAll}>
            {syncingId !== null ? <Spinner /> : <RefreshCw size={14} aria-hidden />}
            Sincronizza tutti
          </button>
        )}
        {pending > 0 && (
          <button
            type="button"
            onClick={onOpenDiff}
            className="font-mono rounded-full"
            style={{ fontSize: 11, padding: "3px 10px", color: "var(--warning)", background: "var(--warning-soft)" }}
          >
            {pending === 1 ? "1 modifica da rivedere" : `${pending} modifiche da rivedere`}
          </button>
        )}
      </div>
      {open && count > 0 && (
        <ul className="flex flex-col divide-y divide-border rounded-[var(--radius)] border border-border bg-surface text-[12px]">
          {documents.map((doc) => {
            const name = doc.title ?? doc.kind.toUpperCase();
            return (
              <li key={doc.id} aria-label={name} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-2">
                <a href={doc.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-mono underline">
                  {name}
                </a>
                <span className="font-mono text-text-muted">{doc.kind.toUpperCase()}</span>
                {doc.initiative && <span className="font-mono">{doc.initiative}</span>}
                <span className="text-text-muted">{`${doc.requirement_count} requisiti`}</span>
                <span className="text-text-muted">
                  {doc.last_synced_at
                    ? `sincronizzato il ${new Date(doc.last_synced_at).toLocaleString("it-IT")}`
                    : "mai sincronizzato"}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    className={SECONDARY_BUTTON_CLASS}
                    disabled={syncingId !== null}
                    aria-label={`Sincronizza ${name}`}
                    onClick={() => onSync(doc.id)}
                  >
                    {syncingId === doc.id ? <Spinner /> : <RefreshCw size={14} aria-hidden />}
                    Sincronizza
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && initiativeNeeded && canEdit ? (
        <InitiativeRetry
          message={error}
          busy={syncingId !== null}
          onSubmit={(initiative) => onRetryWithInitiative(initiativeNeeded, initiative)}
        />
      ) : (
        error && (
          <p role="alert" className="text-danger text-[13px]">
            {error}
          </p>
        )
      )}
    </div>
  );
}
