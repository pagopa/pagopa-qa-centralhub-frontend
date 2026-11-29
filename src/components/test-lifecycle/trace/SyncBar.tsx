import { RefreshCw } from "lucide-react";
import { SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { Spinner } from "@/components/ui/Spinner";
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
  onSync,
  onOpenDiff,
}: {
  documents: TlRequirementDocument[];
  /** Changes of the synchronisations nobody has looked at yet. */
  pending: number;
  canEdit: boolean;
  syncingId: string | null;
  error: string | null;
  onSync: (documentId: string) => void;
  onOpenDiff: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {documents.length === 0 && (
          <span className="text-[13px] text-text-muted">Nessun documento collegato</span>
        )}
        {documents.map((doc) => {
          const name = doc.title ?? doc.kind.toUpperCase();
          return (
            <div key={doc.id} className="flex items-center gap-2 text-[12px] text-text-muted">
              <a href={doc.url} target="_blank" rel="noreferrer" className="font-mono underline">
                {name}
              </a>
              {doc.last_synced_at && (
                <span>{`sincronizzato il ${new Date(doc.last_synced_at).toLocaleString("it-IT")}`}</span>
              )}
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
            </div>
          );
        })}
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
      {error && (
        <p role="alert" className="text-danger text-[13px]">
          {error}
        </p>
      )}
    </div>
  );
}
