import {
  PBTN_PERIODS,
  PBTN_SECTION_WIDGETS,
  PBTN_WIDGETS,
  type PbtnFormat,
  type PbtnKpiWidget,
  type PbtnMonthlyWidget,
  type PbtnPeriod,
  type PbtnPerPeriod,
  type PbtnQueryRef,
  type PbtnRankWidget,
  type PbtnSeriesWidget,
  type PbtnShareWidget,
} from "@/config/pagopa-numbers";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";

/** Data helpers of "pagoPA in numeri". Which query feeds which widget is in @/config/pagopa-numbers. */

export function periodId(base: string, period: PbtnPeriod): string {
  const suffix = PBTN_PERIODS.find((p) => p.value === period)?.suffix ?? "mese_corrente";
  return `${base}_${suffix}`;
}

/** Concrete query-data-id of a widget for the selected period. */
export function resolveId(ref: PbtnQueryRef, period: PbtnPeriod): string {
  if (typeof ref.query !== "string") return ref.query[period];
  return ref.periodic ? periodId(ref.query, period) : ref.query;
}

function forPeriod(value: string | PbtnPerPeriod, period: PbtnPeriod): string {
  return typeof value === "string" ? value : value[period];
}

/** Every concrete query-data-id a section reads for a period. */
export function requiredIds(section: string, period: PbtnPeriod): string[] {
  const ids = (PBTN_SECTION_WIDGETS[section] ?? []).flatMap((key) => {
    const widget = PBTN_WIDGETS[key];
    return "series" in widget ? widget.series.map((s) => s.query) : [resolveId(widget, period)];
  });
  return [...new Set(ids)];
}

/** Ids a section needs that the snapshot does not hold, or holds without data. */
export function missingIds(snapshot: PbtnSnapshot | undefined, section: string, period: PbtnPeriod): string[] {
  return requiredIds(section, period).filter((id) => !snapshot?.datasets[id]?.has_data);
}

export function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function rowsOf(snapshot: PbtnSnapshot | undefined, id: string): Record<string, unknown>[] {
  return snapshot?.datasets[id]?.rows ?? [];
}

/** First row, given column, as a number (single-value queries). */
export function scalar(snapshot: PbtnSnapshot | undefined, id: string, column: string): number | null {
  return toNumber(rowsOf(snapshot, id)[0]?.[column]);
}

export function successRate(positive: number | null, negative: number | null): number | null {
  if (positive === null || negative === null || positive + negative === 0) return null;
  return (positive / (positive + negative)) * 100;
}

/** "2026-10-01T00:00:00.000Z" or "2026-10-01" → "2026-10". */
export function monthKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})/.exec(value);
  return match ? `${match[1]}-${match[2]}` : null;
}

const MONTHS_IT = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];

export function monthLabel(key: string): string {
  const [year, month] = key.split("-");
  return `${MONTHS_IT[Number(month) - 1] ?? month} ${year.slice(2)}`;
}

export interface MonthPoint {
  key: string;
  label: string;
  positive: number;
  negative: number;
}

/** Monthly series of a widget, joined on its month column. */
export function monthlySeries(
  snapshot: PbtnSnapshot | undefined,
  widget: PbtnMonthlyWidget = PBTN_WIDGETS.mensile,
): MonthPoint[] {
  const byMonth = new Map<string, MonthPoint>();
  for (const series of widget.series) {
    for (const row of rowsOf(snapshot, series.query)) {
      const key = monthKey(row[widget.monthColumn]);
      const value = toNumber(row[series.column]);
      if (!key || value === null) continue;
      const point = byMonth.get(key) ?? { key, label: monthLabel(key), positive: 0, negative: 0 };
      point[series.key] = value;
      byMonth.set(key, point);
    }
  }
  return [...byMonth.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export interface ShareRow {
  label: string;
  group?: string;
  count: number;
  share: number | null;
  amount?: number | null;
}

/** Rows of a share widget, sorted by count. */
export function shareRows(
  snapshot: PbtnSnapshot | undefined,
  widget: PbtnShareWidget,
  period: PbtnPeriod,
): ShareRow[] {
  const columns = widget.columns;
  return rowsOf(snapshot, resolveId(widget, period))
    .map((row) => ({
      label: String(row[columns.label] ?? "—"),
      group: columns.group ? String(row[columns.group] ?? "") : undefined,
      count: toNumber(row[columns.count]) ?? 0,
      share: columns.share ? toNumber(row[columns.share]) : null,
      amount: columns.amount ? toNumber(row[columns.amount]) : undefined,
    }))
    .sort((a, b) => b.count - a.count);
}

/** Value of a KPI widget for the period. */
export function kpiValue(snapshot: PbtnSnapshot | undefined, widget: PbtnKpiWidget, period: PbtnPeriod): number | null {
  return scalar(snapshot, resolveId(widget, period), forPeriod(widget.column, period));
}

/** Rows of a ranked widget, largest first. */
export function rankRows(
  snapshot: PbtnSnapshot | undefined,
  widget: PbtnRankWidget,
  period: PbtnPeriod,
  sort = true,
): { label: string; value: number }[] {
  const rows = rowsOf(snapshot, resolveId(widget, period))
    .map((row) => ({ label: String(row[widget.columns.label] ?? "—"), value: toNumber(row[widget.columns.value]) }))
    .filter((row): row is { label: string; value: number } => row.value !== null);
  return sort ? rows.sort((a, b) => b.value - a.value) : rows;
}

/** Monthly lines of a series widget: shared month labels, one value list per series key. */
export function seriesByMonth(
  snapshot: PbtnSnapshot | undefined,
  widget: PbtnSeriesWidget,
): { keys: string[]; labels: string[]; values: Record<string, number[]> } {
  const byMonth = new Map<string, Record<string, number>>();
  for (const series of widget.series) {
    for (const row of rowsOf(snapshot, series.query)) {
      const key = monthKey(row[widget.monthColumn]);
      const value = toNumber(row[series.column]);
      if (!key || value === null) continue;
      byMonth.set(key, { ...byMonth.get(key), [series.key]: value });
    }
  }
  const keys = [...byMonth.keys()].sort();
  const values = Object.fromEntries(
    widget.series.map((series) => [series.key, keys.map((k) => byMonth.get(k)?.[series.key] ?? 0)]),
  );
  return { keys, labels: keys.map(monthLabel), values };
}

const nf = (digits: number) =>
  new Intl.NumberFormat("it-IT", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function fmtNumber(value: number | null, digits = 0): string {
  return value === null ? "—" : nf(digits).format(value);
}

/** Euro with mld / mln / mila. */
export function fmtEuro(value: number | null): string {
  if (value === null) return "—";
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${fmtNumber(value / 1e9, abs >= 1e11 ? 0 : 1)} mld €`;
  if (abs >= 1e6) return `${fmtNumber(value / 1e6, abs >= 1e8 ? 0 : 1)} mln €`;
  if (abs >= 1e4) return `${fmtNumber(value / 1e3, 0)} mila €`;
  return `${fmtNumber(value, 2)} €`;
}

/** Counts with mln / mila. */
export function fmtCount(value: number | null): string {
  if (value === null) return "—";
  const abs = Math.abs(value);
  if (abs >= 1e6) return `${fmtNumber(value / 1e6, abs >= 1e8 ? 0 : 1)} mln`;
  if (abs >= 1e4) return `${fmtNumber(value / 1e3, 0)} mila`;
  return fmtNumber(value, 0);
}

export function fmtPct(value: number | null, digits = 1): string {
  return value === null ? "—" : `${fmtNumber(value, digits)}%`;
}

/** Percentages that can be tiny (e.g. 0,00018%): two significant digits below 1%. */
export function fmtPctSmall(value: number | null): string {
  if (value === null) return "—";
  if (value === 0 || Math.abs(value) >= 1) return fmtPct(value, value === 0 ? 0 : 2);
  return `${new Intl.NumberFormat("it-IT", { maximumSignificantDigits: 2 }).format(value)}%`;
}

/** Fills the "{n}" of a per-entity id and appends the period suffix when asked. */
export function enteId(template: string, n: number, period?: PbtnPeriod): string {
  const base = template.replace("{n}", String(n));
  return period ? periodId(base, period) : base;
}

/**
 * Position N of an entity in the ente_posN_* queries, looked up by its name in the "ente" column:
 * the rankings of the different queries can differ, so the position in the clicked list is not used.
 */
export function findEnteRank(
  snapshot: PbtnSnapshot | undefined,
  templates: { query: string; period?: PbtnPeriod }[],
  name: string,
  max = 10,
): number | null {
  const wanted = name.trim().toLowerCase();
  for (let n = 1; n <= max; n++) {
    for (const t of templates) {
      const ente = rowsOf(snapshot, enteId(t.query, n, t.period))[0]?.ente;
      if (typeof ente === "string" && ente.trim().toLowerCase() === wanted) return n;
    }
  }
  return null;
}

/** Rows of the first dataset whose id starts with `prefix` (ids that carry a month name). */
const MONTH_NAMES = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
];

/** Month named at the end of an id written by the job ("dettaglio_kpi_per_psp_ottobre" → 9), or -1. */
function monthOfId(id: string): number {
  return MONTH_NAMES.indexOf(id.split("_").at(-1)?.toLowerCase() ?? "");
}

/**
 * Latest dataset whose id starts with `prefix`, with the month in its name ("ottobre"), if any.
 * Ids ending with a month are ordered by month, not alphabetically ("settembre" < "ottobre").
 */
export function latestByPrefix(
  snapshot: PbtnSnapshot | undefined,
  prefix: string,
  /** Column with the start of the month (ISO date), read when the id does not name the month. */
  startColumn?: string,
): { rows: Record<string, unknown>[]; month: string | null } {
  const id = Object.keys(snapshot?.datasets ?? {})
    .filter((k) => k.startsWith(prefix))
    .sort((a, b) => monthOfId(a) - monthOfId(b) || a.localeCompare(b))
    .at(-1);
  if (!id) return { rows: [], month: null };
  const rows = rowsOf(snapshot, id);
  let m = monthOfId(id);
  if (m < 0 && startColumn) {
    const start = rows.find((r) => typeof r[startColumn] === "string")?.[startColumn];
    const date = typeof start === "string" ? new Date(start) : null;
    if (date && !Number.isNaN(date.getTime())) m = date.getUTCMonth();
  }
  return { rows, month: m >= 0 ? MONTH_NAMES[m] : null };
}

export function rowsByPrefix(snapshot: PbtnSnapshot | undefined, prefix: string): Record<string, unknown>[] {
  return latestByPrefix(snapshot, prefix).rows;
}

export function formatValue(value: number | null, format: PbtnFormat): string {
  switch (format) {
    case "euro":
      return fmtEuro(value);
    case "euro2":
      return value === null ? "—" : `${fmtNumber(value, 2)} €`;
    case "pct":
      return fmtPct(value);
    case "pctSmall":
      return fmtPctSmall(value);
    default:
      return fmtCount(value);
  }
}

/** Quarter label of the job ("2026 T3", "T3-2026", "2026T3") written with Q, as the business says it ("2026 Q3"). */
export function quarterLabel(label: string): string {
  return label.replace(/(^|[^A-Za-z])T([1-4])(?!\d)/g, "$1Q$2");
}

/**
 * The snapshot with one domain replaced by another year of it: the datasets of that domain are
 * dropped and those of `year` added, so a query missing in that year shows as missing.
 */
export function withDomainYear(
  snapshot: PbtnSnapshot | undefined,
  domain: string,
  year: PbtnSnapshot | undefined,
): PbtnSnapshot | undefined {
  if (!snapshot || !year) return undefined;
  const datasets = Object.fromEntries(Object.entries(snapshot.datasets).filter(([, d]) => d.domain !== domain));
  return {
    ...snapshot,
    domains: [...snapshot.domains.filter((d) => d.domain !== domain), ...year.domains],
    datasets: { ...datasets, ...year.datasets },
  };
}

/** Monday of a week written by the job ("2026-12-21") as "21 dic"; anything else as it is. */
export function weekLabel(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}
