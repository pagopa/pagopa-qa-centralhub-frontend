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
import {
  useAckTlRequirement,
  useCreateTlRequirement,
  useDeleteTlRequirement,
  useSetTlRequirementLinks,
  useUpdateTlRequirement,
  useWaiveTlRequirement,
} from "@/hooks/useTestLifecycle";
import { apiErrorMessage } from "@/lib/test-lifecycle";
import { IMPORTANCES, IMPORTANCE_LABEL, initiativeOf } from "@/lib/traceability";
import type {
  TlImportance,
  TlRequirementKind,
  TlTraceRequirement,
} from "@/types/test-lifecycle";

const prefixFor = (prefix: string, kind: TlRequirementKind) =>
  prefix ? `${prefix}_${kind.toUpperCase()}_` : "";
const nullable = (v: string) => v.trim() || null;

export function RequirementFormDialog({
  testObjectId,
  prefix,
  brds,
  requirement,
  open,
  onClose,
}: {
  testObjectId: string;
  /** The initiative suggested for the code of a new requirement (the one being looked at). */
  prefix: string;
  /** BRD requirements of the test object, for the links of an SRS. */
  brds: TlTraceRequirement[];
  requirement?: TlTraceRequirement;
  open: boolean;
  onClose: () => void;
}) {
  const create = useCreateTlRequirement();
  const update = useUpdateTlRequirement();
  const remove = useDeleteTlRequirement();
  const setLinks = useSetTlRequirementLinks();
  const waive = useWaiveTlRequirement();
  const ack = useAckTlRequirement();

  const isNew = !requirement;
  const fromDoc = requirement?.origin === "document";
  const [kind, setKind] = useState<TlRequirementKind>(requirement?.kind ?? "brd");
  const [code, setCode] = useState(requirement?.code ?? prefixFor(prefix, "brd"));
  const [title, setTitle] = useState(requirement?.title ?? "");
  const [description, setDescription] = useState(requirement?.description ?? "");
  const [importance, setImportance] = useState<TlImportance>(requirement?.importance ?? "must");
  const [reqType, setReqType] = useState<"F" | "NF" | "">(requirement?.req_type ?? "");
  const [jira, setJira] = useState(requirement?.jira_issue ?? "");
  const [excluded, setExcluded] = useState(requirement ? !requirement.testable : false);
  const [reason, setReason] = useState(requirement?.waiver_reason ?? "");
  const [linked, setLinked] = useState<string[]>(requirement?.brd_ids ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const codeEditable = !fromDoc || !!requirement?.nonstandard_code;
  const codeMatch = /^([A-Za-z0-9]+-\d+)_(BRD|SRS)_\d{2,}$/i.exec(code.trim());
  // shown while typing too, as soon as the initiative part is there (`PFM-1_BRD_`)
  const codeInitiative = initiativeOf(code) ?? /^([A-Za-z0-9]+-\d+)_(?:BRD|SRS)_/i.exec(code.trim())?.[1] ?? null;
  const codeError = !codeEditable
    ? null
    : !codeMatch || codeMatch[2].toLowerCase() !== kind
      ? `Formato: <INIZIATIVA>_${kind.toUpperCase()}_NN, ad esempio PFM-1_${kind.toUpperCase()}_01`
      : null;
  const canSave =
    !busy && (fromDoc ? !requirement?.nonstandard_code || !codeError : !codeError && !!title.trim());

  const guard = async (action: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
      onClose();
    } catch (e) {
      setError(apiErrorMessage(e) ?? "Salvataggio non riuscito.");
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    guard(async () => {
      if (isNew) {
        await create.mutateAsync({
          testObjectId,
          data: {
            kind,
            code: code.trim(),
            title: title.trim(),
            description,
            importance,
            req_type: kind === "srs" ? reqType || null : null,
            jira_issue: nullable(jira),
          },
        });
      } else {
        if (!fromDoc) {
          await update.mutateAsync({
            id: requirement.id,
            data: {
              ...(code.trim() !== requirement.code ? { code: code.trim() } : {}),
              title: title.trim(),
              description,
              importance,
              ...(requirement.kind === "srs" ? { req_type: reqType || null } : {}),
              jira_issue: nullable(jira),
            },
          });
        } else if (requirement.nonstandard_code && code.trim() !== requirement.code) {
          await update.mutateAsync({ id: requirement.id, data: { code: code.trim() } });
        }
        if (excluded === requirement.testable || (excluded && reason !== (requirement.waiver_reason ?? ""))) {
          await waive.mutateAsync({
            id: requirement.id,
            testable: !excluded,
            reason: excluded ? reason.trim() || null : null,
          });
        }
        if (requirement.kind === "srs") {
          const ids = brds.filter((b) => linked.includes(b.id)).map((b) => b.id);
          if (ids.join() !== requirement.brd_ids.join()) {
            await setLinks.mutateAsync({ id: requirement.id, ids });
          }
        }
      }
    });

  const toggleLink = (id: string) =>
    setLinked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? "Nuovo requisito" : `Requisito ${requirement.code}`}</DialogTitle>
        </DialogHeader>
        <div className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto text-[13px]">
          {fromDoc && (
            <p className="text-text-muted">
              Il requisito viene dal documento: per cambiarne titolo e testo modificalo nel documento e sincronizza.
            </p>
          )}
          {isNew && (
            <label className="flex flex-col gap-1 text-xs text-text-dim">
              Tipo
              <select
                className={INPUT_CLASS}
                value={kind}
                onChange={(e) => {
                  const next = e.target.value as TlRequirementKind;
                  setKind(next);
                  // keep the initiative and the number the user already typed, change the kind
                  setCode((prev) => {
                    const m = /^(.*)_(BRD|SRS)_(.*)$/i.exec(prev);
                    return m ? `${m[1]}_${next.toUpperCase()}_${m[3]}` : prefixFor(prefix, next);
                  });
                }}
              >
                <option value="brd">BRD</option>
                <option value="srs">SRS</option>
              </select>
            </label>
          )}
          {(codeEditable || isNew) && (
            <div className="flex flex-col gap-1 text-xs text-text-dim">
              <label htmlFor="req-code">Codice</label>
              <input
                id="req-code"
                className={INPUT_CLASS}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={`PFM-1_${kind.toUpperCase()}_01`}
              />
              {codeInitiative && <span>{`Iniziativa: ${codeInitiative}`}</span>}
              {codeError && <span className="text-danger">{codeError}</span>}
            </div>
          )}
          {!fromDoc && (
            <>
              <label className="flex flex-col gap-1 text-xs text-text-dim">
                Titolo
                <input className={INPUT_CLASS} value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1 text-xs text-text-dim">
                Descrizione
                <textarea
                  className={`${INPUT_CLASS} min-h-20`}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-text-dim">
                Importanza
                <select
                  className={INPUT_CLASS}
                  value={importance}
                  onChange={(e) => setImportance(e.target.value as TlImportance)}
                >
                  {IMPORTANCES.map((i) => (
                    <option key={i} value={i}>
                      {IMPORTANCE_LABEL[i]}
                    </option>
                  ))}
                </select>
              </label>
              {(kind === "srs" || requirement?.kind === "srs") && (
                <label className="flex flex-col gap-1 text-xs text-text-dim">
                  Funzionale / non funzionale
                  <select
                    className={INPUT_CLASS}
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value as "F" | "NF" | "")}
                  >
                    <option value="">Non indicato</option>
                    <option value="F">Funzionale</option>
                    <option value="NF">Non funzionale</option>
                  </select>
                </label>
              )}
              <label className="flex flex-col gap-1 text-xs text-text-dim">
                Jira issue
                <input className={INPUT_CLASS} value={jira} onChange={(e) => setJira(e.target.value)} />
              </label>
            </>
          )}
          {!isNew && (
            <>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={excluded} onChange={(e) => setExcluded(e.target.checked)} />
                Escludi dalla copertura
              </label>
              {excluded && (
                <label className="flex flex-col gap-1 text-xs text-text-dim">
                  Motivo
                  <input className={INPUT_CLASS} value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
              )}
              {requirement.kind === "srs" && (
                <fieldset className="flex flex-col gap-1">
                  <legend className="text-xs text-text-dim">BRD collegati</legend>
                  {brds.map((b) => (
                    <label key={b.id} className="flex items-center gap-2 font-mono text-[12px]">
                      <input type="checkbox" checked={linked.includes(b.id)} onChange={() => toggleLink(b.id)} />
                      {b.code}
                    </label>
                  ))}
                </fieldset>
              )}
              {fromDoc && (requirement.review_needed || requirement.doc_state === "changed") && (
                <div>
                  <button
                    type="button"
                    className={SECONDARY_BUTTON_CLASS}
                    disabled={busy}
                    onClick={() => guard(() => ack.mutateAsync({ id: requirement.id }))}
                  >
                    Segna come visto
                  </button>
                </div>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          {!isNew && (
            <button
              type="button"
              className={SECONDARY_BUTTON_CLASS}
              disabled={busy}
              onClick={() => guard(() => remove.mutateAsync({ id: requirement.id }))}
            >
              Elimina
            </button>
          )}
          <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={onClose}>
            Annulla
          </button>
          <button type="button" className={PRIMARY_BUTTON_CLASS} disabled={!canSave} onClick={save}>
            {busy && <Spinner />}
            Salva
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
