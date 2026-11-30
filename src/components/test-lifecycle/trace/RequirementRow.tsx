import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import {
  COVERAGE_LABEL,
  IMPORTANCE_LABEL,
  RESULT_LABEL,
  TEST_TYPES,
  TEST_TYPE_LABEL,
  coverageTone,
  formatPercent,
  resultTone,
  toneColors,
  type Tone,
} from "@/lib/traceability";
import type { TlTraceRequirement } from "@/types/test-lifecycle";
import { ChainGraph } from "./ChainGraph";

function Badge({ children, tone = "neutral", title }: { children: string; tone?: Tone; title?: string }) {
  const c = toneColors(tone);
  return (
    <span
      title={title}
      className="font-mono rounded-full whitespace-nowrap"
      style={{ fontSize: 11, padding: "2px 8px", color: c.color, background: c.bg }}
    >
      {children}
    </span>
  );
}

const RESULT_TEXT: Record<string, string> = { PASSED: "Superato", FAILED: "Fallito", BROKEN: "Rotto" };

export function RequirementRow({
  requirement: r,
  expanded,
  canEdit,
  showScope = false,
  envs,
  onToggle,
  onEdit,
}: {
  requirement: TlTraceRequirement;
  expanded: boolean;
  canEdit: boolean;
  /** Names the scope of each scenario: shown when several scopes are linked to the test object. */
  showScope?: boolean;
  /** Shows the result of each of these environments instead of the one chosen (the "Tutti" view). */
  envs?: string[];
  onToggle: () => void;
  onEdit?: (requirement: TlTraceRequirement) => void;
}) {
  const panelId = `req-${r.id}`;
  return (
    <div id={`row-${r.id}`} className="rounded-[var(--radius)] border border-border bg-surface">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-3 text-left hover:bg-subtle"
      >
        <ChevronRight size={14} aria-hidden className={`shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`} />
        <span className="font-mono text-[12px] font-semibold">{r.code}</span>
        <span className="min-w-0 flex-1 truncate text-[13px]">{r.title}</span>
        <Badge>{IMPORTANCE_LABEL[r.importance]}</Badge>
        {r.req_type && <Badge>{r.req_type}</Badge>}
        <Badge tone={coverageTone(r.coverage)}>{COVERAGE_LABEL[r.coverage]}</Badge>
        {envs ? (
          <span className="flex items-center gap-1 font-mono text-[12px]">
            {envs.map((env) => {
              const state = r.env_states?.[env] ?? "grey";
              return (
                <Badge key={env} tone={resultTone(state)}>{`${env} · ${RESULT_LABEL[state]}`}</Badge>
              );
            })}
          </span>
        ) : (
          <span className="flex items-center gap-1 font-mono text-[12px]">
            <span>{formatPercent(r.result.satisfaction)}</span>
            <Badge tone={resultTone(r.result.state)}>{RESULT_LABEL[r.result.state]}</Badge>
          </span>
        )}
        {r.doc_state === "missing_in_document" && <Badge tone="warning">Non presente nel documento</Badge>}
        {r.doc_state === "changed" && <Badge tone="warning">Cambiato nel documento</Badge>}
        {r.nonstandard_code && <Badge tone="warning">ID non standard</Badge>}
        {r.review_needed && <Badge tone="warning">Test da rivedere</Badge>}
        {!r.testable && <Badge title={r.waiver_reason ?? undefined}>Esclusa</Badge>}
      </button>
      {expanded && (
        <div id={panelId} className="flex flex-col gap-3 border-t border-border p-3 text-[13px]">
          <ChainGraph requirement={r} />
          {r.description && <p className="whitespace-pre-wrap">{r.description}</p>}
          {r.notes && <p className="whitespace-pre-wrap text-text-muted">{r.notes}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-text-muted">
            {r.jira_issue && <span>{`Jira ${r.jira_issue}`}</span>}
            {r.srs_total != null && <span>{`${r.srs_covered ?? 0} di ${r.srs_total} SRS coperti`}</span>}
            {!r.testable && r.waiver_reason && <span>{`Esclusa: ${r.waiver_reason}`}</span>}
            <span>
              {TEST_TYPES.filter((t) => r.test_types.includes(t))
                .map((t) => TEST_TYPE_LABEL[t])
                .join(", ") || "Nessun tipo di test"}
            </span>
          </div>
          {r.scenarios.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {r.scenarios.map((s) => (
                <li key={`${s.scenario_id}-${s.via_srs ?? ""}`} className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="font-mono">{s.scenario_tag}</span>
                  <span className="min-w-0 truncate">{s.title}</span>
                  <Link href={`/test-lifecycle/${s.feature_id}`} className="font-mono underline">
                    {s.feature_code}
                  </Link>
                  {showScope && s.scope_code && <Badge>{s.scope_code}</Badge>}
                  {s.status_tag !== "runnable" && <Badge tone="warning">{s.status_tag}</Badge>}
                  {!s.published && <Badge tone="info">Non ancora su Git</Badge>}
                  {s.via_srs && <Badge>{`via ${s.via_srs}`}</Badge>}
                  <Badge tone={s.result === "PASSED" ? "success" : s.result ? "danger" : "neutral"}>
                    {s.result ? RESULT_TEXT[s.result] : "Non eseguito"}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-text-muted text-[12px]">Nessun scenario collegato.</p>
          )}
          {r.result.external.length > 0 && (
            <ul className="flex flex-col gap-1 text-[12px]">
              {r.result.external.map((e, i) => (
                <li key={`${e.name}-${i}`} className="flex items-center gap-2">
                  <Badge>Fuori dall&apos;hub</Badge>
                  <span>{e.name ?? "Test senza nome"}</span>
                  <span className="text-text-muted">{e.status}</span>
                </li>
              ))}
            </ul>
          )}
          {canEdit && onEdit && (
            <div>
              <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={() => onEdit(r)}>
                Modifica
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
