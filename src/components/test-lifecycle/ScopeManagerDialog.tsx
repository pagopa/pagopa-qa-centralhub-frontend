"use client";

import { Spinner } from "@/components/ui/Spinner";
import Link from "next/link";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  INPUT_CLASS,
  PRIMARY_BUTTON_CLASS,
  ROW_ICON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SELECT_CLASS,
} from "@/components/ui/formStyles";
import { useCreateTlScope, useTlScopes, useTlTestObjects, useUpdateTlScope } from "@/hooks/useTestLifecycle";
import {
  apiErrorBlocked,
  apiErrorCode,
  apiErrorMessage,
  SCOPE_AREAS,
  validationMessages,
} from "@/lib/test-lifecycle";
import { QaEpicPicker } from "./QaEpicPicker";
import { NewTraceObjectForm } from "./trace/NewTraceObjectForm";
import type { TlScope } from "@/types/test-lifecycle";

const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9]{1,19}$/;
const NOT_DELETABLE_HINT = "Ambito con feature pubblicate o PR aperte: non eliminabile";

interface FormState {
  code: string;
  name: string;
  area: string;
  repo_folder: string;
  owner_team: string;
  jira_qa_epic_key: string;
  jira_component: string;
  test_object: string;
}

const EMPTY: FormState = {
  code: "", name: "", area: "", repo_folder: "", owner_team: "", jira_qa_epic_key: "", jira_component: "",
  test_object: "",
};

const EPIC_ERRORS = new Set(["jira_not_an_epic", "jira_issue_not_found"]);

function toForm(scope: TlScope): FormState {
  return {
    code: scope.code,
    name: scope.name,
    // an area outside the served ones (none expected) is asked again
    area: SCOPE_AREAS.find((a) => a === scope.area) ?? "",
    repo_folder: scope.repo_folder ?? "",
    // a team owner equal to the area is the default: shown empty
    owner_team: scope.owner_team && scope.owner_team !== scope.area ? scope.owner_team : "",
    jira_qa_epic_key: scope.jira_qa_epic_key ?? "",
    jira_component: scope.jira_component ?? "",
    test_object: scope.test_object ?? "",
  };
}

const nullable = (v: string) => v.trim() || null;

export function ScopeManagerDialog({
  open,
  onOpenChange,
  onDeleteScope,
  initialEditScope,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, each scope row shows a delete icon; the caller owns the confirmation flow. */
  onDeleteScope?: (scope: TlScope) => void;
  /** Opens directly in edit mode for this scope (the caller remounts via `key` to change it). */
  initialEditScope?: TlScope;
}) {
  const { data: scopes, isLoading } = useTlScopes();
  const { data: testObjects } = useTlTestObjects();
  const createScope = useCreateTlScope();
  const updateScope = useUpdateTlScope();

  // null = list view, "new" = create form, otherwise the edited scope.
  const [editing, setEditing] = useState<TlScope | "new" | null>(initialEditScope ?? null);
  const [form, setForm] = useState<FormState>(initialEditScope ? toForm(initialEditScope) : EMPTY);

  const mutation = editing === "new" ? createScope : updateScope;
  const isPending = mutation.isPending;
  const hasFeatures = editing !== null && editing !== "new" && editing.feature_count > 0;
  const codeValid = CODE_PATTERN.test(form.code.trim());
  const canSubmit = !!form.name.trim() && codeValid && !!form.area && !isPending;
  // only traceability objects (with an id); the current value stays selectable even if it is
  // not one any more
  const traceObjects = (testObjects ?? []).filter((o) => o.id);
  const testObjectNames = Array.from(
    new Set([...traceObjects.map((o) => o.name), ...(form.test_object ? [form.test_object] : [])]),
  ).sort((a, b) => a.localeCompare(b));
  const [creatingObject, setCreatingObject] = useState(false);
  const chosenObject = traceObjects.find((o) => o.name.toLowerCase() === form.test_object.toLowerCase());
  const editingId = editing !== null && editing !== "new" ? editing.id : null;
  // the other scopes whose scenarios count for the same object
  const siblings = chosenObject
    ? (scopes ?? []).filter((s) => s.test_object_id === chosenObject.id && s.id !== editingId)
    : [];
  const blocked = apiErrorBlocked(mutation.error);

  const startEdit = (target: TlScope | "new") => {
    createScope.reset();
    updateScope.reset();
    setForm(target === "new" ? EMPTY : toForm(target));
    setCreatingObject(false);
    setEditing(target);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) setEditing(null);
    onOpenChange(next);
  };

  const handleSubmit = () => {
    if (!canSubmit || editing === null) return;
    const done = { onSuccess: () => setEditing(null) };
    const common = {
      name: form.name.trim(),
      area: form.area,
      repo_folder: nullable(form.repo_folder),
      owner_team: nullable(form.owner_team),
      jira_qa_epic_key: nullable(form.jira_qa_epic_key)?.toUpperCase() ?? null,
      jira_component: nullable(form.jira_component),
      test_object: nullable(form.test_object),
    };
    if (editing === "new") {
      createScope.mutate({ code: form.code.trim(), ...common }, done);
    } else {
      updateScope.mutate(
        {
          id: editing.id,
          ...(form.code.trim() === editing.code ? {} : { code: form.code.trim() }),
          ...common,
        },
        done,
      );
    }
  };

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const epicError =
    mutation.error && EPIC_ERRORS.has(apiErrorCode(mutation.error) ?? "")
      ? apiErrorMessage(mutation.error)
      : null;
  const errorText =
    mutation.error && !epicError
      ? (apiErrorMessage(mutation.error) ??
        (validationMessages(mutation.error).join(" ") || "Salvataggio non riuscito."))
      : null;

  const codeInput = (
    <input
      id="tl-scope-code"
      className={`${INPUT_CLASS} w-full`}
      value={form.code}
      onChange={set("code")}
      placeholder="Es. FdR3"
    />
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing === null ? "Gestisci ambiti" : editing === "new" ? "Nuovo ambito" : `Modifica ambito ${editing.code}`}
          </DialogTitle>
        </DialogHeader>

        {editing === null ? (
          <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
            {isLoading && <p className="text-text-muted text-[13px]">Caricamento…</p>}
            {scopes?.length === 0 && <p className="text-text-muted text-[13px]">Nessun ambito definito</p>}
            {scopes?.map((s) => (
              <div key={s.id} className="flex items-center gap-2 text-[13px]">
                <span className="flex-1 font-semibold truncate">{s.name}</span>
                <span className="font-mono text-text-dim text-[12px] shrink-0">{s.code}</span>
                <span className="font-mono text-text-muted text-[12px]">{s.feature_count} feature</span>
                <button
                  type="button"
                  onClick={() => startEdit(s)}
                  className={ROW_ICON_CLASS}
                  aria-label={`Modifica ambito ${s.code}`}
                  title="Modifica"
                >
                  <Pencil size={16} aria-hidden />
                </button>
                {onDeleteScope && (
                  <button
                    type="button"
                    onClick={() => onDeleteScope(s)}
                    disabled={!s.deletable}
                    className={`${ROW_ICON_CLASS} hover:!text-danger disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:!text-text-muted`}
                    aria-label={`Elimina ambito ${s.code}`}
                    title={s.deletable ? "Elimina" : NOT_DELETABLE_HINT}
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              <label htmlFor="tl-scope-code">Codice</label>
              {codeInput}
              {form.code && !codeValid && (
                <span className="text-danger">2-20 caratteri alfanumerici, il primo è una lettera</span>
              )}
              {hasFeatures && (
                <span className="normal-case font-sans text-[12px] text-text-dim">
                  Cambiando il codice cambiano anche codici e tag delle feature dell&apos;ambito, se si
                  possono adeguare; altrimenti la modifica è bloccata.
                </span>
              )}
            </div>
            <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              Nome
              <input className={INPUT_CLASS} value={form.name} onChange={set("name")} />
            </label>
            <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              Area
              <select
                className={SELECT_CLASS}
                value={form.area}
                onChange={(e) => setForm((prev) => ({ ...prev, area: e.target.value }))}
              >
                <option value="">Scegli un&apos;area…</option>
                {SCOPE_AREAS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              <label htmlFor="tl-scope-repo-folder">Cartella radice sul repository</label>
              <input
                id="tl-scope-repo-folder"
                className={INPUT_CLASS}
                value={form.repo_folder}
                onChange={set("repo_folder")}
                placeholder="Es. src/integration/wisp/features"
              />
              <span className="normal-case font-sans text-[12px] text-text-dim">
                Comprende le sottocartelle: ogni feature può stare in una sottocartella, scelta nel suo
                percorso. Le nuove feature partono da qui.
              </span>
            </div>
            <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              <label htmlFor="tl-scope-owner-team">Team owner</label>
              <input
                id="tl-scope-owner-team"
                className={INPUT_CLASS}
                value={form.owner_team}
                onChange={set("owner_team")}
                placeholder={form.area || undefined}
              />
              <span className="normal-case font-sans text-[12px] text-text-dim">
                Compilalo solo se il team non coincide con l&apos;area: se resta vuoto vale l&apos;area.
              </span>
            </div>
            <QaEpicPicker
              value={form.jira_qa_epic_key}
              onChange={(key) => setForm((prev) => ({ ...prev, jira_qa_epic_key: key }))}
              scopeId={editing === "new" ? null : editing.id}
              error={epicError}
            />
            <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              Componente Jira
              <input className={INPUT_CLASS} value={form.jira_component} onChange={set("jira_component")} placeholder="Es. FDR" />
            </label>
            <fieldset className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-border bg-subtle p-3">
              <legend className="px-1 font-mono text-[11px] uppercase text-text-muted">Tracciabilità</legend>
              <label htmlFor="tl-scope-test-object" className="text-[13px] text-text">
                Oggetto di tracciabilità
              </label>
              <select
                id="tl-scope-test-object"
                className={INPUT_CLASS}
                value={creatingObject ? "__new__" : form.test_object}
                onChange={(e) => {
                  if (e.target.value === "__new__") {
                    setCreatingObject(true);
                    return;
                  }
                  setCreatingObject(false);
                  setForm((prev) => ({ ...prev, test_object: e.target.value }));
                }}
              >
                <option value="">Nessuno: gli scenari non contano in Tracciabilità</option>
                {testObjectNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value="__new__">+ Nuovo oggetto di tracciabilità…</option>
              </select>
              {creatingObject && (
                <NewTraceObjectForm
                  onCreated={(created) => {
                    setCreatingObject(false);
                    setForm((prev) => ({ ...prev, test_object: created.name }));
                  }}
                  onCancel={() => setCreatingObject(false)}
                />
              )}
              <span className="text-[12px] text-text-dim">
                {chosenObject ? (
                  <>
                    Gli scenari di questo ambito contano per la copertura dei requisiti di{" "}
                    <strong>{chosenObject.name}</strong>.{" "}
                    {siblings.length > 0
                      ? `Vi contano anche: ${siblings.map((s) => s.name).join(", ")}. `
                      : ""}
                    <Link href={`/test-lifecycle/tracciabilita/${chosenObject.id}`} className="underline">
                      Apri in Tracciabilità
                    </Link>
                  </>
                ) : (
                  "Collega l'ambito a un oggetto di tracciabilità per far contare i suoi scenari nella copertura dei requisiti. Più ambiti possono contare per lo stesso oggetto."
                )}
              </span>
            </fieldset>
            {errorText && (
              <p role="alert" className="text-danger text-[13px]">{errorText}</p>
            )}
            {blocked.length > 0 && (
              <ul
                aria-label="Feature che impediscono la modifica"
                className="flex flex-col gap-1 rounded-[var(--radius-sm)] border border-border bg-subtle p-2 text-[12px]"
              >
                {blocked.map((b) => (
                  <li key={b.feature_id}>
                    <span className="font-mono font-semibold">{b.code}</span>: {b.reasons.join(" ")}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <DialogFooter>
          {editing === null ? (
            <button type="button" className={PRIMARY_BUTTON_CLASS} onClick={() => startEdit("new")}>
              Nuovo ambito
            </button>
          ) : (
            <>
              <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={() => setEditing(null)}>
                Indietro
              </button>
              <button type="button" className={PRIMARY_BUTTON_CLASS} disabled={!canSubmit} aria-busy={isPending || undefined} onClick={handleSubmit}>
                {isPending && <Spinner />}
                {isPending ? "Salvataggio…" : "Salva"}
              </button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
