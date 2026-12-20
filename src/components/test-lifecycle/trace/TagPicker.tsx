"use client";

import { X } from "lucide-react";
import { SELECT_CLASS } from "@/components/ui/formStyles";
import { ScopeBadge } from "./ScopeBadge";

export interface TagOption {
  value: string;
  label: string;
  /** Extra text shown after the label in the list (e.g. "collegato a FDR3"). */
  hint?: string;
}

/**
 * Multiple choice shown as tags: each chosen value is an accent chip with its own ×, the others
 * are offered by a select that adds the one picked.
 */
export function TagPicker({
  id,
  label,
  description,
  options,
  selected,
  onAdd,
  onRemove,
  disabled = false,
  placeholder = "Aggiungi…",
  empty = "Nessuno",
}: {
  id: string;
  label: string;
  description?: string;
  options: TagOption[];
  /** Values chosen, in the order shown. */
  selected: string[];
  onAdd: (value: string) => void;
  onRemove: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Shown when nothing is chosen. */
  empty?: string;
}) {
  const byValue = new Map(options.map((o) => [o.value, o]));
  const available = options.filter((o) => !selected.includes(o.value));
  const descriptionId = description ? `${id}-description` : undefined;

  return (
    <div className="flex flex-col gap-2" role="group" aria-labelledby={`${id}-label`} aria-describedby={descriptionId}>
      <span id={`${id}-label`} className="font-mono text-[11px] uppercase text-text-muted">
        {label}
      </span>
      {description && (
        <span id={descriptionId} className="text-[12px] text-text-dim">
          {description}
        </span>
      )}
      <ul className="flex flex-wrap items-center gap-2" aria-label={label}>
        {selected.length === 0 && <li className="text-[12px] text-text-muted">{empty}</li>}
        {selected.map((value) => {
          const text = byValue.get(value)?.label ?? value;
          return (
            <li key={value} className="flex max-w-full">
              <ScopeBadge label={text}>
                <button
                  type="button"
                  className="grid h-5 w-5 place-items-center rounded-full hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--accent)]"
                  aria-label={`Rimuovi ${text}`}
                  title={`Rimuovi ${text}`}
                  disabled={disabled}
                  onClick={() => onRemove(value)}
                >
                  <X size={12} aria-hidden />
                </button>
              </ScopeBadge>
            </li>
          );
        })}
      </ul>
      {available.length > 0 && (
        <select
          id={id}
          className={`${SELECT_CLASS} max-w-sm`}
          aria-label={`${label}: aggiungi`}
          value=""
          disabled={disabled}
          onChange={(e) => {
            if (e.target.value) onAdd(e.target.value);
          }}
        >
          <option value="">{placeholder}</option>
          {available.map((o) => (
            <option key={o.value} value={o.value}>
              {o.hint ? `${o.label} — ${o.hint}` : o.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
