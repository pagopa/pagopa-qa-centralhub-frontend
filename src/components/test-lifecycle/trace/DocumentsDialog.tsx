"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { INPUT_CLASS, PRIMARY_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { Spinner } from "@/components/ui/Spinner";
import { useAddTlDocument, useDeleteTlDocument, useSyncTlDocument } from "@/hooks/useTestLifecycle";
import { apiErrorCode, apiErrorMessage } from "@/lib/test-lifecycle";
import { InitiativeRetry } from "./InitiativeRetry";
import type { TlRequirementDocument } from "@/types/test-lifecycle";

export function DocumentsDialog({
  testObjectId,
  documents,
  open,
  onClose,
}: {
  testObjectId: string;
  documents: TlRequirementDocument[];
  open: boolean;
  onClose: () => void;
}) {
  const add = useAddTlDocument();
  const sync = useSyncTlDocument();
  const remove = useDeleteTlDocument();
  const [kind, setKind] = useState<"brd" | "srs">("brd");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // a registered document the backend could not place in an initiative: asks for it
  const [needsInitiative, setNeedsInitiative] = useState<{ documentId: string; message: string } | null>(null);

  const run = async (key: string, action: () => Promise<unknown>) => {
    setError(null);
    setBusy(key);
    try {
      await action();
      return true;
    } catch (e) {
      setError(apiErrorMessage(e) ?? "Operazione non riuscita.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const asksForInitiative = (e: unknown) =>
    ["initiative_required", "initiative_mismatch"].includes(apiErrorCode(e) ?? "");

  const handleImport = async () => {
    setNeedsInitiative(null);
    setError(null);
    setBusy("import");
    let documentId: string | null = null;
    try {
      const doc = await add.mutateAsync({ testObjectId, kind, url: url.trim() });
      documentId = doc.id;
      await sync.mutateAsync({ documentId: doc.id });
      setUrl("");
    } catch (e) {
      const message = apiErrorMessage(e) ?? "Operazione non riuscita.";
      if (documentId && asksForInitiative(e)) setNeedsInitiative({ documentId, message });
      else setError(message);
    } finally {
      setBusy(null);
    }
  };

  const retryWithInitiative = async (initiative: string) => {
    if (!needsInitiative) return;
    setBusy("import");
    try {
      await sync.mutateAsync({ documentId: needsInitiative.documentId, initiative });
      setNeedsInitiative(null);
      setUrl("");
    } catch (e) {
      setNeedsInitiative({ documentId: needsInitiative.documentId, message: apiErrorMessage(e) ?? "Operazione non riuscita." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Documenti dei requisiti</DialogTitle>
        </DialogHeader>
        <div data-testid="documents-body" className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto text-[13px]">
          <div className="flex flex-col gap-2">
            {documents.length === 0 && <p className="text-text-muted">Nessun documento collegato.</p>}
            {documents.map((doc) => {
              const name = doc.title ?? doc.kind.toUpperCase();
              return (
                <div key={doc.id} className="flex items-center gap-2">
                  <a href={doc.url} target="_blank" rel="noreferrer" className="flex-1 truncate font-mono underline">
                    {name}
                  </a>
                  {doc.initiative && <span className="font-mono text-[12px]">{doc.initiative}</span>}
                  <span className="font-mono text-[12px] text-text-muted">{`${doc.requirement_count} requisiti`}</span>
                  <button
                    type="button"
                    className={SECONDARY_BUTTON_CLASS}
                    aria-label={`Sincronizza ${name}`}
                    disabled={busy !== null}
                    onClick={() => run(doc.id, () => sync.mutateAsync({ documentId: doc.id }))}
                  >
                    Sincronizza
                  </button>
                  <button
                    type="button"
                    className={SECONDARY_BUTTON_CLASS}
                    aria-label={`Rimuovi ${name}`}
                    disabled={busy !== null}
                    onClick={() => run(doc.id, () => remove.mutateAsync({ documentId: doc.id }))}
                  >
                    Rimuovi
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <label className="flex flex-col gap-1 text-xs text-text-dim">
              Tipo di documento
              <select
                className={INPUT_CLASS}
                value={kind}
                onChange={(e) => setKind(e.target.value as "brd" | "srs")}
              >
                <option value="brd">BRD</option>
                <option value="srs">SRS</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-text-dim">
              Link alla pagina Confluence
              <input
                className={INPUT_CLASS}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://…/wiki/spaces/…/pages/123/…"
              />
            </label>
            <p className="text-[12px] text-text-dim">
              Un solo BRD per iniziativa; gli SRS possono essere più di uno. L&apos;iniziativa si ricava dai codici del
              documento.
            </p>
            {needsInitiative && (
              <InitiativeRetry
                message={needsInitiative.message}
                busy={busy !== null}
                onSubmit={retryWithInitiative}
              />
            )}
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
          </div>
        </div>
        <DialogFooter>
          <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={onClose}>
            Chiudi
          </button>
          <button
            type="button"
            className={PRIMARY_BUTTON_CLASS}
            disabled={!url.trim() || busy !== null}
            onClick={handleImport}
          >
            {busy === "import" && <Spinner />}
            Importa
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
