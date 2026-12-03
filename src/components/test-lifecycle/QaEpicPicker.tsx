"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { INPUT_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { useCreateTlScopeEpic, useTlJiraEpic } from "@/hooks/useTestLifecycle";
import { apiErrorMessage, safeHttpUrl } from "@/lib/test-lifecycle";
import { parseJiraIssueKey } from "@/utils/jiraIssue";

const INVALID_KEY = "Scrivi la chiave dell'Epic (es. PQ-495) o incolla il suo link Jira.";

/**
 * Epic QA dell'ambito: la chiave o il link Jira, verificati quando il campo perde il focus (come
 * gli altri campi Jira). Con il campo vuoto e l'ambito già salvato, "Crea Epic QA" la crea su Jira.
 */
export function QaEpicPicker({
  value,
  onChange,
  scopeId,
  error,
}: {
  value: string;
  onChange: (key: string) => void;
  scopeId: string | null;
  error?: string | null;
}) {
  // the key last checked on Jira: the saved one at first, then the one typed when leaving the field
  const [checked, setChecked] = useState<string | null>(parseJiraIssueKey(value));
  const [invalid, setInvalid] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const createEpic = useCreateTlScopeEpic();
  const epic = useTlJiraEpic(checked);

  const check = () => {
    const raw = value.trim();
    const key = parseJiraIssueKey(raw);
    setInvalid(!!raw && !key);
    setChecked(key);
    if (key && key !== raw) onChange(key);
  };

  const create = async () => {
    if (!scopeId) return;
    setCreateError(null);
    try {
      const scope = await createEpic.mutateAsync({ scopeId });
      if (scope.jira_qa_epic_key) {
        onChange(scope.jira_qa_epic_key);
        setChecked(scope.jira_qa_epic_key);
        setInvalid(false);
        setCreated(scope.jira_qa_epic_key);
      }
    } catch (err) {
      setCreateError(apiErrorMessage(err) ?? "Creazione dell'Epic non riuscita.");
    }
  };

  // what the field holds now is what was checked: a result for another key is not shown
  const current = parseJiraIssueKey(value) === checked && !!checked;
  const checkError =
    current && epic.isError ? (apiErrorMessage(epic.error) ?? "Verifica su Jira non riuscita.") : null;
  const message = error ?? createError ?? (invalid ? INVALID_KEY : checkError);
  const link = current && !message ? epic.data : undefined;
  const url = safeHttpUrl(link?.url ?? null);

  return (
    <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
      <label htmlFor="tl-scope-epic">Epic QA</label>
      <div className="flex gap-2">
        <input
          id="tl-scope-epic"
          className={`${INPUT_CLASS} w-full`}
          value={value}
          placeholder="Chiave o link Jira (es. PQ-495)"
          autoComplete="off"
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? "tl-scope-epic-error" : undefined}
          onChange={(e) => {
            setCreated(null);
            setInvalid(false);
            onChange(e.target.value);
          }}
          onBlur={check}
        />
        {!value.trim() && scopeId && (
          <button type="button" className={SECONDARY_BUTTON_CLASS} disabled={createEpic.isPending} onClick={() => void create()}>
            Crea Epic QA
          </button>
        )}
      </div>
      <div className="normal-case font-sans text-[12px]">
        {current && epic.isFetching && <span className="text-text-muted">Verifica su Jira…</span>}
        {link && link.verified && (
          <span className="flex min-w-0 items-center gap-2 text-text-dim">
            {url ? (
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 font-mono text-[var(--accent)] underline">
                {link.key} <ExternalLink size={12} aria-hidden />
              </a>
            ) : (
              <span className="font-mono">{link.key}</span>
            )}
            {link.summary && <span className="truncate">{link.summary}</span>}
          </span>
        )}
        {link && !link.verified && (
          <span className="text-text-muted">Jira non raggiungibile: l&apos;Epic {link.key} non è stata verificata.</span>
        )}
        {created && <span style={{ color: "var(--success)" }}>Epic {created} creata su Jira</span>}
        {message && (
          <span id="tl-scope-epic-error" className="text-danger">{message}</span>
        )}
      </div>
    </div>
  );
}
