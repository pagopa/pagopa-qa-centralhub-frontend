"use client";

import { Spinner } from "@/components/ui/Spinner";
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
} from "@/components/ui/formStyles";
import { useCreateTlScope, useTlScopes, useUpdateTlScope } from "@/hooks/useTestLifecycle";
import { apiErrorBlocked, apiErrorCode, apiErrorMessage } from "@/lib/test-lifecycle";
import { QaEpicPicker } from "./QaEpicPicker";
import type { TlReferenceEnv, TlScope } from "@/types/test-lifecycle";

const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9]{1,19}$/;
const PREFIX_PATTERN = /^[A-Za-z0-9]+-\d+$/;
const NOT_DELETABLE_HINT = "Ambito con feature pubblicate o PR aperte: non eliminabile";

interface FormState {
  code: string;
  name: string;
  area: string;
  repo_folder: string;
  owner_team: string;
  jira_qa_epic_key: string;
  jira_component: string;
  requirement_prefix: string;
  reference_env: string;
  requirement_scope_id: string;
}

const EMPTY: FormState = {
  code: "", name: "", area: "", repo_folder: "", owner_team: "", jira_qa_epic_key: "", jira_component: "",
  requirement_prefix: "", reference_env: "", requirement_scope_id: "",
};

const EPIC_ERRORS = new Set(["jira_not_an_epic", "jira_issue_not_found"]);

function toForm(scope: TlScope): FormState {
  return {
    code: scope.code,
    name: scope.name,
    area: scope.area ?? "",
    repo_folder: scope.repo_folder ?? "",
    owner_team: scope.owner_team ?? "",
    jira_qa_epic_key: scope.jira_qa_epic_key ?? "",
    jira_component: scope.jira_component ?? "",
    requirement_prefix: scope.requirement_prefix ?? "",
    reference_env: scope.reference_env ?? "",
    requirement_scope_id: scope.requirement_scope_id ?? "",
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
  const createScope = useCreateTlScope();
  const updateScope = useUpdateTlScope();

  // null = list view, "new" = create form, otherwise the edited scope.
  const [editing, setEditing] = useState<TlScope | "new" | null>(initialEditScope ?? null);
  const [form, setForm] = useState<FormState>(initialEditScope ? toForm(initialEditScope) : EMPTY);

  const mutation = editing === "new" ? createScope : updateScope;
  const isPending = mutation.isPending;
  const hasFeatures = editing !== null && editing !== "new" && editing.feature_count > 0;
  const codeValid = CODE_PATTERN.test(form.code.trim());
  const prefixValid = !form.requirement_prefix.trim() || PREFIX_PATTERN.test(form.requirement_prefix.trim());
  const canSubmit = !!form.name.trim() && codeValid && prefixValid && !isPending;
  const blocked = apiErrorBlocked(mutation.error);

  const startEdit = (target: TlScope | "new") => {
    createScope.reset();
    updateScope.reset();
    setForm(target === "new" ? EMPTY : toForm(target));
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
      area: nullable(form.area),
      repo_folder: nullable(form.repo_folder),
      owner_team: nullable(form.owner_team),
      jira_qa_epic_key: nullable(form.jira_qa_epic_key)?.toUpperCase() ?? null,
      jira_component: nullable(form.jira_component),
      requirement_prefix: nullable(form.requirement_prefix),
      reference_env: (form.reference_env || null) as TlReferenceEnv | null,
      // a scope is an initiative (it has a prefix) or points to one, never both
      requirement_scope_id: form.requirement_prefix.trim() ? null : form.requirement_scope_id || null,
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
    mutation.error && !epicError ? apiErrorMessage(mutation.error) ?? "Salvataggio non riuscito." : null;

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
              <input className={INPUT_CLASS} value={form.area} onChange={set("area")} />
            </label>
            <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              Cartella repository
              <input className={INPUT_CLASS} value={form.repo_folder} onChange={set("repo_folder")} />
            </label>
            <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              Team owner
              <input className={INPUT_CLASS} value={form.owner_team} onChange={set("owner_team")} />
            </label>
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
            <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              <label htmlFor="tl-scope-prefix">Prefisso requisiti</label>
              <input
                id="tl-scope-prefix"
                className={INPUT_CLASS}
                value={form.requirement_prefix}
                onChange={set("requirement_prefix")}
                placeholder="Es. PFM-1"
                disabled={form.requirement_scope_id !== ""}
              />
              {!prefixValid && (
                <span className="text-danger normal-case font-sans">Formato non valido (es. PFM-1)</span>
              )}
              <span className="normal-case font-sans text-[12px] text-text-dim">
                Rende l&apos;ambito un&apos;iniziativa nella Tracciabilità: gli ID dei requisiti iniziano con
                questo prefisso.
              </span>
            </div>
            <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              <label htmlFor="tl-scope-initiative">Iniziativa di tracciabilità</label>
              <select
                id="tl-scope-initiative"
                className={INPUT_CLASS}
                value={form.requirement_scope_id}
                disabled={form.requirement_prefix.trim() !== ""}
                onChange={(e) => setForm((prev) => ({ ...prev, requirement_scope_id: e.target.value }))}
              >
                <option value="">Nessuna</option>
                {(scopes ?? [])
                  .filter((s) => s.requirement_prefix && (editing === "new" || s.id !== editing?.id))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {`${s.name} (${s.requirement_prefix})`}
                    </option>
                  ))}
              </select>
              <span className="normal-case font-sans text-[12px] text-text-dim">
                Gli scenari di questo ambito contano per i requisiti di quell&apos;iniziativa (ad esempio i test e2e
                dello stesso prodotto). Un ambito è un&apos;iniziativa o punta a una, non entrambe.
              </span>
            </div>
            <label className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
              Ambiente di riferimento
              <select
                className={INPUT_CLASS}
                value={form.reference_env}
                onChange={(e) => setForm((prev) => ({ ...prev, reference_env: e.target.value }))}
              >
                <option value="">Automatico</option>
                <option value="DEV">DEV</option>
                <option value="UAT">UAT</option>
                <option value="PROD">PROD</option>
              </select>
            </label>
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
