import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PRIMARY_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { Spinner } from "@/components/ui/Spinner";
import type { TlRequirementSyncInfo } from "@/types/test-lifecycle";

const show = (value: unknown) => (value == null ? "—" : String(value));

/** The changes of every synchronisation nobody has acknowledged yet, merged in one list. */
export function SyncDiffDialog({
  syncs,
  open,
  canEdit,
  onClose,
  onAcknowledge,
  pending = false,
}: {
  syncs: TlRequirementSyncInfo[];
  open: boolean;
  /** Everybody can read the changes; only editors can mark them as seen. */
  canEdit: boolean;
  onClose: () => void;
  onAcknowledge: (syncIds: string[]) => void;
  pending?: boolean;
}) {
  const added = syncs.flatMap((s) => s.diff.added);
  const changed = syncs.flatMap((s) => s.diff.changed);
  const removed = syncs.flatMap((s) => s.diff.removed);
  const warnings = syncs.flatMap((s) => s.warnings);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Modifiche dal documento</DialogTitle>
        </DialogHeader>
        <div className="flex max-h-96 flex-col gap-4 overflow-y-auto text-[13px]">
          {added.length > 0 && (
            <section aria-label="Aggiunti">
              <h3 className="font-semibold">Aggiunti</h3>
              <ul className="font-mono text-[12px]">
                {added.map((code) => (
                  <li key={code}>{code}</li>
                ))}
              </ul>
            </section>
          )}
          {changed.length > 0 && (
            <section aria-label="Modificati">
              <h3 className="font-semibold">Modificati</h3>
              <ul className="flex flex-col gap-2">
                {changed.map((c) => (
                  <li key={c.code}>
                    <span className="font-mono text-[12px]">{c.code}</span>
                    {Object.keys(c.after).map((field) => (
                      <div key={field} className="grid grid-cols-[90px_1fr_1fr] gap-2 text-[12px]">
                        <span className="text-text-dim">{field}</span>
                        <span className="text-text-muted line-through">{show(c.before[field])}</span>
                        <span>{show(c.after[field])}</span>
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {removed.length > 0 && (
            <section aria-label="Non più nel documento">
              <h3 className="font-semibold">Non più nel documento</h3>
              <ul className="font-mono text-[12px]">
                {removed.map((code) => (
                  <li key={code}>{code}</li>
                ))}
              </ul>
            </section>
          )}
          {warnings.length > 0 && (
            <section aria-label="Avvisi">
              <h3 className="font-semibold">Avvisi</h3>
              <ul className="text-text-muted">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <DialogFooter>
          <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={onClose}>
            Chiudi
          </button>
          {canEdit && (
            <button
              type="button"
              className={PRIMARY_BUTTON_CLASS}
              disabled={pending}
              onClick={() => onAcknowledge(syncs.map((s) => s.id))}
            >
              {pending && <Spinner />}
              Segna come visto
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
