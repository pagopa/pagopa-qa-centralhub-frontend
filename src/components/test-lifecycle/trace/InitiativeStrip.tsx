import { formatPercent } from "@/lib/traceability";
import type { TlInitiativeSummary } from "@/types/test-lifecycle";

const CHIP = "rounded-full border px-3 py-1 text-[12px] font-mono transition-colors";

/** Filter chips for the initiatives of a test object; nothing to choose from with fewer than two. */
export function InitiativeStrip({
  initiatives,
  selected,
  onSelect,
}: {
  initiatives: TlInitiativeSummary[];
  selected: string | null;
  onSelect: (initiative: string | null) => void;
}) {
  if (initiatives.length < 2) return null;
  const chip = (active: boolean) =>
    `${CHIP} ${active ? "border-text bg-subtle text-text" : "border-border text-text-muted hover:bg-subtle"}`;
  return (
    <div role="group" aria-label="Iniziativa" className="flex flex-wrap items-center gap-2">
      <button type="button" aria-pressed={selected === null} className={chip(selected === null)} onClick={() => onSelect(null)}>
        Tutte
      </button>
      {initiatives.map((i) => (
        <button
          key={i.initiative}
          type="button"
          aria-pressed={selected === i.initiative}
          className={chip(selected === i.initiative)}
          onClick={() => onSelect(i.initiative)}
        >
          {`${i.initiative} · ${i.readiness == null ? "—" : formatPercent(i.readiness)}`}
        </button>
      ))}
    </div>
  );
}
