import { API_BASE_URL } from "@/lib/api";
import type {
  TlCoverageState,
  TlImportance,
  TlResultState,
  TlTraceRequirement,
} from "@/types/test-lifecycle";

export type Tone = "success" | "info" | "warning" | "danger" | "neutral";

export const COVERAGE_LABEL: Record<TlCoverageState, string> = {
  covered: "Coperto",
  planned: "Pianificato",
  hollow: "Copertura non valida",
  none: "Non coperto",
};

export const RESULT_LABEL: Record<TlResultState, string> = {
  green: "Superato",
  amber: "Parziale",
  red: "Fallito",
  grey: "Non eseguito",
};

export const IMPORTANCE_LABEL: Record<TlImportance, string> = {
  must: "MUST",
  should: "SHOULD",
  could: "COULD",
  wont: "WON'T",
};

export const TEST_TYPE_LABEL: Record<string, string> = {
  api: "API",
  integration: "Integration",
  e2e: "E2E",
};

export const TEST_TYPES = ["api", "integration", "e2e"] as const;

const TONE_COLORS: Record<Tone, { color: string; bg: string }> = {
  success: { color: "var(--success)", bg: "var(--success-soft)" },
  info: { color: "var(--info)", bg: "var(--info-soft)" },
  warning: { color: "var(--warning)", bg: "var(--warning-soft)" },
  danger: { color: "var(--danger)", bg: "var(--danger-soft)" },
  neutral: { color: "var(--text-muted)", bg: "var(--neutral-soft)" },
};

export function toneColors(tone: Tone): { color: string; bg: string } {
  return TONE_COLORS[tone];
}

export function coverageTone(state: TlCoverageState): Tone {
  return { covered: "success", planned: "info", hollow: "warning", none: "danger" }[state] as Tone;
}

export function resultTone(state: TlResultState): Tone {
  return { green: "success", amber: "warning", red: "danger", grey: "neutral" }[state] as Tone;
}

export function formatPercent(value: number | null | undefined): string {
  return value == null ? "—" : `${Math.round(value * 100)}%`;
}

/** The tag a scenario carries to cover a requirement. */
export function requirementTagOf(code: string): string {
  return `@${code}`;
}

export function traceCsvUrl(testObjectId: string): string {
  return `${API_BASE_URL}/api/v1/test-lifecycle/traceability/${testObjectId}/csv`;
}

/** Requirement-shaped tag: `<prefix>_BRD_<NN>` or `<prefix>_SRS_<NN>`. */
export const REQUIREMENT_TAG_RE = /^[A-Za-z0-9]+-\d+_(BRD|SRS)_\d{2,}$/i;

const CODE_RE = /^([A-Za-z0-9]+-\d+)_(BRD|SRS)_(\d{2,})$/i;

/** The initiative a standard requirement code belongs to (`PFM-1_BRD_03` -> `PFM-1`), else null. */
export function initiativeOf(code: string): string | null {
  return CODE_RE.exec(code.trim())?.[1] ?? null;
}

export const IMPORTANCES: TlImportance[] = ["must", "should", "could", "wont"];
export const COVERAGE_ORDER: TlCoverageState[] = ["covered", "planned", "hollow", "none"];
export const COVERAGE_PLURAL: Record<TlCoverageState, string> = {
  covered: "coperti",
  planned: "pianificati",
  hollow: "con copertura non valida",
  none: "non coperti",
};

/** Coverage states per importance; BRD requirements first (SRS derive from them), waived ones left out. */
export function summarizeByImportance(
  requirements: TlTraceRequirement[],
): Record<TlImportance, Record<TlCoverageState, number>> {
  const base = requirements.some((r) => r.kind === "brd")
    ? requirements.filter((r) => r.kind === "brd")
    : requirements;
  const out = {} as Record<TlImportance, Record<TlCoverageState, number>>;
  for (const importance of IMPORTANCES) {
    out[importance] = { covered: 0, planned: 0, hollow: 0, none: 0 };
  }
  for (const r of base) {
    if (r.testable) out[r.importance][r.coverage] += 1;
  }
  return out;
}
