"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { useTlCategoryTags } from "@/hooks/useTestLifecycle";

/** Wait after the last key before the text being typed filters the list. */
export const TAG_FILTER_DELAY_MS = 300;

const clean = (tag: string) => tag.trim().replace(/^@+/, "").trim();

/** Tags of the filter value ("a,b"), without `@`, empties and repeats. */
export function parseTags(value: string | undefined): string[] {
  return [...new Set((value ?? "").split(",").map(clean).filter(Boolean))];
}

/**
 * Tag filter of the feature list: each tag is a removable chip (Enter or comma adds the one being
 * typed, Backspace on the empty field removes the last), suggestions come from the tags in use,
 * and the text being typed already filters, a moment after the last key. Every tag must match.
 */
export function TagFilterInput({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (tags: string | undefined) => void;
}) {
  const listId = useId();
  const inputId = useId();
  const [chips, setChips] = useState<string[]>(() => parseTags(value));
  const [draft, setDraft] = useState("");
  const suggestions = useTlCategoryTags().data ?? [];
  const sent = useRef(parseTags(value).join(","));

  const apply = (tags: string[]) => {
    const next = [...new Set(tags)].join(",");
    if (next === sent.current) return;
    sent.current = next;
    onChange(next || undefined);
  };

  // what is being typed filters too, once the typing pauses
  useEffect(() => {
    const typed = clean(draft);
    const timer = setTimeout(() => apply(typed ? [...chips, typed] : chips), TAG_FILTER_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply only reads the latest props
  }, [draft, chips]);

  const commit = (raw: string) => {
    const added = raw.split(",").map(clean).filter((t) => t && !chips.includes(t));
    const next = [...chips, ...added];
    setDraft("");
    setChips(next);
    apply(next); // a chip filters at once
  };

  const remove = (tag: string) => {
    const next = chips.filter((t) => t !== tag);
    setChips(next);
    const typed = clean(draft);
    apply(typed ? [...next, typed] : next);
  };

  const clearAll = () => {
    setChips([]);
    setDraft("");
    apply([]);
  };

  const offered = suggestions.filter((s) => !chips.includes(s));

  return (
    <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-muted">
      <label htmlFor={inputId}>Tag</label>
      <div className="flex min-h-9 w-72 max-w-full flex-wrap items-center gap-1 rounded-[var(--radius)] border border-border bg-surface px-2 py-1 normal-case focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
        {chips.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[12px] text-[var(--accent)]"
          >
            @{tag}
            <button
              type="button"
              aria-label={`Togli il filtro @${tag}`}
              className="grid place-items-center hover:text-text"
              onClick={() => remove(tag)}
            >
              <X size={12} aria-hidden />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          type="text"
          list={listId}
          value={draft}
          autoComplete="off"
          placeholder={chips.length ? "" : "e2e, smoke, runnable…"}
          aria-describedby={`${inputId}-hint`}
          className="min-w-20 flex-1 bg-transparent py-1 text-[13px] text-text outline-none placeholder:text-text-muted"
          onChange={(e) => {
            const text = e.target.value;
            // a comma (typed or pasted) closes the tags before it
            if (text.includes(",")) {
              const parts = text.split(",");
              const rest = parts.pop() ?? "";
              commit(parts.join(","));
              setDraft(rest);
            } else {
              setDraft(text);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && clean(draft)) {
              e.preventDefault();
              commit(draft);
            } else if (e.key === "Backspace" && !draft && chips.length) {
              remove(chips[chips.length - 1]);
            } else if (e.key === "Escape" && draft) {
              setDraft("");
            }
          }}
        />
        {(chips.length > 0 || draft) && (
          <button
            type="button"
            aria-label="Togli tutti i filtri sui tag"
            title="Togli tutti"
            className="grid place-items-center text-text-muted hover:text-text"
            onClick={clearAll}
          >
            <X size={14} aria-hidden />
          </button>
        )}
        <datalist id={listId}>
          {offered.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <span id={`${inputId}-hint`} className="sr-only">
        Filtra mentre scrivi; Invio o virgola aggiunge il tag. Uno scenario della feature deve avere tutti i tag.
      </span>
    </div>
  );
}
