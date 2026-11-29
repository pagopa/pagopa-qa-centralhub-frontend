import type { TlRadarFinding } from "@/types/test-lifecycle";

const TITLE: Record<string, string> = {
  orphan_tag: "Tag senza requisito",
  no_tests: "Requisiti senza test",
  hollow: "Copertura non valida",
  missing_in_document: "Non più nel documento",
  changed: "Modificati nel documento",
  review_needed: "Test da rivedere",
  srs_without_brd: "SRS senza BRD",
  nonstandard_code: "ID non standard",
};
const ORDER = Object.keys(TITLE);

/** The inconsistencies of an initiative, grouped by kind. */
export function RadarPanel({
  findings,
  onSelect,
}: {
  findings: TlRadarFinding[];
  /** Opens the requirement a finding is about. */
  onSelect?: (requirementId: string) => void;
}) {
  if (findings.length === 0) {
    return <p className="text-text-muted text-[13px]">Nessuna incoerenza</p>;
  }
  const kinds = [...new Set(findings.map((f) => f.kind))].sort((a, b) => {
    const ia = ORDER.indexOf(a);
    const ib = ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  return (
    <div className="flex flex-col gap-4 text-[13px]">
      {kinds.map((kind) => {
        const items = findings.filter((f) => f.kind === kind);
        const title = `${TITLE[kind] ?? kind} (${items.length})`;
        return (
          <section key={kind} role="group" aria-label={title} className="flex flex-col gap-1">
            <h3 className="font-semibold">{title}</h3>
            <ul className="flex flex-col gap-1">
              {items.map((f) => (
                <li key={`${f.kind}-${f.code}`} className="flex flex-wrap items-baseline gap-2">
                  {f.requirement_id && onSelect ? (
                    <button
                      type="button"
                      className="font-mono text-[12px] underline"
                      onClick={() => onSelect(f.requirement_id as string)}
                    >
                      {f.code}
                    </button>
                  ) : (
                    <span className="font-mono text-[12px]">{f.code}</span>
                  )}
                  <span className="text-text-muted">{f.message}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
