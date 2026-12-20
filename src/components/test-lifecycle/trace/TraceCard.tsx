import Link from "next/link";
import type { TlTraceCard } from "@/types/test-lifecycle";
import { ReadinessRing } from "./ReadinessRing";
import { ScopeBadge } from "./ScopeBadge";
import { TestTypeChips } from "./TestTypeChips";

export function TraceCard({ card }: { card: TlTraceCard }) {
  const needsLook = card.radar_count > 0 || card.unacknowledged_sync;
  return (
    <Link
      href={`/test-lifecycle/tracciabilita/${card.test_object_id}`}
      className="rounded-[var(--radius)] border border-border bg-surface p-4 flex flex-col gap-3 transition-colors hover:bg-subtle"
    >
      <div className="flex items-start gap-3">
        <ReadinessRing value={card.readiness} />
        <div className="flex flex-col gap-1 min-w-0">
          <span className="font-semibold text-[14px] truncate">{card.name}</span>
          {card.initiatives.length > 0 && (
            <span className="flex flex-wrap gap-x-2 font-mono text-[12px] text-text-dim">
              {card.initiatives.slice(0, 3).map((initiative) => (
                <span key={initiative}>{initiative}</span>
              ))}
              {card.initiatives.length > 3 && <span>{`+${card.initiatives.length - 3}`}</span>}
            </span>
          )}
          <span className="font-mono text-[12px] text-text-muted">
            {`BRD ${card.brd_count} · SRS ${card.srs_count}`}
          </span>
        </div>
      </div>
      {(card.contributing_scopes ?? []).length > 0 && (
        <ul aria-label="Ambiti collegati" className="flex flex-wrap gap-1.5">
          {(card.contributing_scopes ?? []).map((s) => (
            <li key={s.id} className="flex max-w-full">
              <ScopeBadge label={s.name} title={s.code} />
            </li>
          ))}
        </ul>
      )}
      <TestTypeChips counts={card.test_types} />
      {needsLook && (
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span
            className="font-mono rounded-full"
            style={{ fontSize: 11, padding: "2px 8px", color: "var(--warning)", background: "var(--warning-soft)" }}
          >
            Da rivedere
          </span>
          {card.radar_count > 0 && <span className="text-text-muted">{`${card.radar_count} segnalazioni`}</span>}
          {card.unacknowledged_sync && <span className="text-text-muted">Documento aggiornato</span>}
        </div>
      )}
    </Link>
  );
}
