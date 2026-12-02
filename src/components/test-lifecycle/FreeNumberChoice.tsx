"use client";

import { SELECT_CLASS } from "@/components/ui/formStyles";
import type { TlFreeNumbers } from "@/types/test-lifecycle";

/** True when the person has to choose: there are gaps and no number was picked yet. */
export function needsNumberChoice(numbers: TlFreeNumbers | undefined, picked: number | null): boolean {
  return !!numbers && numbers.free.length > 0 && picked === null;
}

/**
 * Asks whether a new feature or scenario fills a gap left by a deleted one or goes on in
 * sequence. Renders nothing when there are no gaps (the next number is then the only choice).
 */
export function FreeNumberChoice({
  numbers,
  value,
  onChange,
  digits,
  what,
  className = "",
}: {
  numbers: TlFreeNumbers | undefined;
  value: number | null;
  onChange: (number: number | null) => void;
  /** Zero padding of the number in codes and tags (3 for features, 2 for scenarios). */
  digits: number;
  /** "feature" or "scenario": used in the label and hint. */
  what: string;
  className?: string;
}) {
  if (!numbers || numbers.free.length === 0) return null;
  const pad = (n: number) => String(n).padStart(digits, "0");
  const plural = numbers.free.length > 1;
  return (
    <label className={`flex flex-col gap-1 text-xs text-text-dim ${className}`}>
      Numero {what}
      <select
        aria-label={`Numero ${what}`}
        className={SELECT_CLASS}
        value={value === null ? "" : String(value)}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">Scegli…</option>
        {numbers.free.map((n) => (
          <option key={n} value={n}>
            Riusa il numero libero {pad(n)}
          </option>
        ))}
        <option value={numbers.next}>Prosegui in sequenza ({pad(numbers.next)})</option>
      </select>
      <span className="text-[11px] text-text-muted">
        {plural ? "Ci sono numeri lasciati liberi" : "C'è un numero lasciato libero"} da{" "}
        {what === "feature" ? "feature eliminate" : "scenari rimossi"}: puoi riusarlo o
        proseguire in sequenza.
      </span>
    </label>
  );
}
