"use client";

import { useId, useState } from "react";
import { INPUT_CLASS } from "@/components/ui/formStyles";
import { useTlRequirements } from "@/hooks/useTestLifecycle";
import { addCustomTag } from "@/lib/test-lifecycle";
import { REQUIREMENT_TAG_RE } from "@/lib/traceability";

/**
 * Adds a requirement of the scope's test object to the scenario as a plain tag (the other tags are untouched)
 * and warns about requirement-shaped tags that match no requirement, which are usually typos.
 */
export function RequirementPicker({
  scopeId,
  value,
  readOnly,
  onChange,
}: {
  scopeId: string;
  value: string[];
  readOnly: boolean;
  onChange: (tags: string[]) => void;
}) {
  const listId = useId();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { data } = useTlRequirements(scopeId);
  if (!data || data.length === 0) return null;

  const byCode = new Map(data.map((r) => [r.code.toLowerCase(), r]));
  const carried = new Set(value.map((t) => t.toLowerCase()));
  const offered = data.filter((r) => !carried.has(r.code.toLowerCase()));
  const unknown = value.filter((t) => REQUIREMENT_TAG_RE.test(t) && !byCode.has(t.toLowerCase()));

  const commit = (found: { code: string }) => {
    setDraft("");
    if (carried.has(found.code.toLowerCase())) return;
    const out = addCustomTag(value, found.code);
    if (out.error) setError(out.error);
    else onChange(out.tags);
  };

  const handle = (raw: string) => {
    setError(null);
    setDraft(raw);
    const typed = raw.trim().replace(/^@+/, "").toLowerCase();
    const found = byCode.get(typed);
    // while another code starts with the same text the user may still be typing it (_10 / _100)
    const longer = data.some((r) => r.code.toLowerCase() !== typed && r.code.toLowerCase().startsWith(typed));
    if (found && !longer) commit(found);
  };

  const onEnter = () => {
    const found = byCode.get(draft.trim().replace(/^@+/, "").toLowerCase());
    if (found) commit(found);
  };

  return (
    <div className="flex flex-col gap-1 text-xs text-text-dim">
      {!readOnly && (
        <label className="flex flex-col gap-1">
          Requisiti coperti
          <input
            aria-label="Aggiungi requisito"
            list={listId}
            value={draft}
            placeholder="Codice del requisito"
            className={`${INPUT_CLASS} h-8 w-64 font-mono text-[12px]`}
            onChange={(e) => handle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onEnter();
              }
            }}
          />
          <datalist id={listId}>
            {offered.map((r) => (
              <option key={r.id} value={r.code} label={r.title} />
            ))}
          </datalist>
        </label>
      )}
      {error && (
        <p role="status" className="text-[12px]" style={{ color: "var(--danger)" }}>
          {error}
        </p>
      )}
      {unknown.length > 0 && (
        <p role="alert" className="text-[12px]" style={{ color: "var(--warning)" }}>
          {unknown.map((t) => `@${t}`).join(", ")}: nessun requisito con questo codice nell&apos;iniziativa.
        </p>
      )}
    </div>
  );
}
