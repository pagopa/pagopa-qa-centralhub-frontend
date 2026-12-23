import { describe, expect, it } from "vitest";
import {
  fmtCount,
  fmtEuro,
  fmtPctSmall,
  findEnteRank,
  kpiValue,
  missingIds,
  monthlySeries,
  periodId,
  rankRows,
  requiredIds,
  resolveId,
  rowsByPrefix,
  scalar,
  seriesByMonth,
  shareRows,
  successRate,
  latestByPrefix,
  withDomainYear,
  weekLabel,
  quarterLabel,
} from "./pagopa-numbers";
import { PBTN_WIDGETS } from "@/config/pagopa-numbers";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";

function snapshot(datasets: Record<string, Record<string, unknown>[]>): PbtnSnapshot {
  return {
    fetched_at: "2026-12-15T10:00:00Z",
    domains: [{ domain: "biz_event", ok: true, stale: false, data_updated_at: null, error: null }],
    datasets: Object.fromEntries(
      Object.entries(datasets).map(([id, rows]) => [
        id,
        { query_data_id: id, domain: "biz_event", sql: null, rows, has_data: true },
      ]),
    ),
  };
}

describe("pagopa-numbers", () => {
  it("builds period ids with the job suffixes", () => {
    expect(periodId("totale_transato", "mese")).toBe("totale_transato_mese_corrente");
    expect(periodId("totale_transato", "trim")).toBe("totale_transato_3mesi");
    expect(periodId("totale_transato", "anno")).toBe("totale_transato_anno_corrente");
  });

  it("requires exactly the biz_event ids of a period", () => {
    const ids = requiredIds("transazioni", "mese");
    expect(ids).toContain("transazioni_positive_per_mese");
    expect(ids).toContain("top_10_psp_per_volume_mese_corrente");
    expect(ids.some((id) => id.endsWith("_3mesi"))).toBe(false);
    expect(ids).toHaveLength(10);
    expect(requiredIds("panoramica", "mese")).not.toContain("categorie_errore_negative_mese_corrente");
  });

  it("reports ids without data", () => {
    const snap = snapshot({ totale_transato_mese_corrente: [{ importo_euro: 1 }] });
    const missing = missingIds(snap, "transazioni", "mese");
    expect(missing).not.toContain("totale_transato_mese_corrente");
    expect(missing).toContain("ticket_medio_mese_corrente");
  });

  it("reads scalars from numbers and numeric strings", () => {
    const snap = snapshot({ a: [{ v: 12.5 }], b: [{ v: "7" }], c: [{ v: "x" }] });
    expect(scalar(snap, "a", "v")).toBe(12.5);
    expect(scalar(snap, "b", "v")).toBe(7);
    expect(scalar(snap, "c", "v")).toBeNull();
    expect(scalar(snap, "missing", "v")).toBeNull();
  });

  it("joins positive and negative per month in order", () => {
    const snap = snapshot({
      transazioni_positive_per_mese: [
        { mese: "2026-11-01T00:00:00.000Z", transazioni_positive: 30 },
        { mese: "2026-10-01T00:00:00.000Z", transazioni_positive: 20 },
      ],
      transazioni_negative_per_mese: [{ mese: "2026-10-01", transazioni_negative: 2 }],
    });
    expect(monthlySeries(snap)).toEqual([
      { key: "2026-10", label: "Ott 26", positive: 20, negative: 2 },
      { key: "2026-11", label: "Nov 26", positive: 30, negative: 0 },
    ]);
  });

  it("sorts share rows by count", () => {
    const snap = snapshot({
      transazioni_per_touchpoint_mese_corrente: [
        { touchpoint: "PSP", n_transazioni: 5, percentuale: 25 },
        { touchpoint: "App IO", n_transazioni: 15, percentuale: 75 },
      ],
    });
    const rows = shareRows(snap, PBTN_WIDGETS.touchpoint, "mese");
    expect(rows.map((r) => r.label)).toEqual(["App IO", "PSP"]);
    expect(rows[0].share).toBe(75);
  });

  it("every widget query is a valid query-data-id", () => {
    for (const widget of Object.values(PBTN_WIDGETS)) {
      const queries =
        "series" in widget
          ? widget.series.map((s) => s.query)
          : typeof widget.query === "string"
            ? [widget.query]
            : Object.values(widget.query);
      for (const q of queries) expect(q).toMatch(/^[a-z0-9_]{1,128}$/);
    }
  });

  it("computes the success rate and formats values", () => {
    expect(successRate(95, 5)).toBe(95);
    expect(successRate(null, 5)).toBeNull();
    expect(fmtEuro(7_840_000_000)).toBe("7,8 mld €");
    expect(fmtCount(195_975_616)).toBe("196 mln");
    expect(fmtCount(null)).toBe("—");
  });

  it("reads queries and columns named per period", () => {
    const snap = snapshot({
      posizioni_debitorie_pagate_mese_3mesi: [{ posizioni_pagate_3mesi: 30_831_364 }],
    });
    expect(resolveId(PBTN_WIDGETS.posPagate, "trim")).toBe("posizioni_debitorie_pagate_mese_3mesi");
    expect(kpiValue(snap, PBTN_WIDGETS.posPagate, "trim")).toBe(30_831_364);
    expect(kpiValue(snap, PBTN_WIDGETS.posPagate, "mese")).toBeNull();
  });

  it("ranks rows and joins monthly series of any key", () => {
    const snap = snapshot({
      top_10_enti_per_posizioni_debitorie_aperte: [
        { ente: "B", posizioni_aperte: 2 },
        { ente: "A", posizioni_aperte: 5 },
        { ente: "X", posizioni_aperte: "n/d" },
      ],
      andamento_mensile_posizioni_debitorie_create_mese_corrente: [
        { mese: "2026-12-01", posizioni_nuove: 18 },
        { mese: "2026-11-01", posizioni_nuove: 29 },
      ],
      andamento_mensile_posizioni_debitorie_pagate_mese_corrente: [{ mese: "2026-12-01", posizioni_pagate: 6 }],
    });
    expect(rankRows(snap, PBTN_WIDGETS.posTopEnti, "mese")).toEqual([
      { label: "A", value: 5 },
      { label: "B", value: 2 },
    ]);
    expect(seriesByMonth(snap, PBTN_WIDGETS.posFlussi)).toEqual({
      keys: ["2026-11", "2026-12"],
      labels: ["Nov 26", "Dic 26"],
      values: { nuove: [29, 18], pagate: [0, 6] },
    });
  });

  it("formats tiny percentages with two significant digits", () => {
    expect(fmtPctSmall(0.0001839652)).toBe("0,00018%");
    expect(fmtPctSmall(0)).toBe("0%");
    expect(fmtPctSmall(1.5)).toBe("1,50%");
    expect(fmtPctSmall(null)).toBe("—");
  });

  it("finds an entity by name in the ente_posN queries and reads ids by prefix", () => {
    const snap = snapshot({
      ente_pos1_posizioni_aperte_per_sistema_di_gestione: [{ ente: "AMA S.P.A.", sistema: "ACA" }],
      ente_pos2_posizioni_aperte_per_sistema_di_gestione: [{ ente: "COMUNE DI FIRENZE", sistema: "GPD" }],
      dettaglio_kpi_per_psp_ottobre: [{ psp_id: "P1" }],
    });
    const t = [{ query: "ente_pos{n}_posizioni_aperte_per_sistema_di_gestione" }];
    expect(findEnteRank(snap, t, "comune di firenze")).toBe(2);
    expect(findEnteRank(snap, t, "Altro ente")).toBeNull();
    expect(rowsByPrefix(snap, "dettaglio_kpi_per_psp_")).toEqual([{ psp_id: "P1" }]);
    expect(latestByPrefix(snap, "dettaglio_kpi_per_psp_").month).toBe("ottobre");
  });
});

describe("latestByPrefix", () => {
  it("orders months by calendar, not alphabetically", () => {
    const ds = (rows: Record<string, unknown>[]) => ({ rows, has_data: true });
    const snap = {
      datasets: { x_settembre: ds([{ m: 9 }]), x_ottobre: ds([{ m: 10 }]), x_agosto: ds([{ m: 8 }]) },
    } as unknown as Parameters<typeof latestByPrefix>[0];
    expect(latestByPrefix(snap, "x_")).toEqual({ rows: [{ m: 10 }], month: "ottobre" });
    expect(latestByPrefix(snap, "y_")).toEqual({ rows: [], month: null });
  });
});

describe("quarterLabel", () => {
  it("writes the quarter with Q", () => {
    expect(quarterLabel("2026 T3")).toBe("2026 Q3");
    expect(quarterLabel("T4-2025")).toBe("Q4-2025");
    expect(quarterLabel("2026T1")).toBe("2026Q1");
    expect(quarterLabel("Totale")).toBe("Totale");
    expect(quarterLabel("2026 Q2")).toBe("2026 Q2");
  });
});

describe("month and year of the billing and QI files", () => {
  const ds = (id: string, domain: string, rows: Record<string, unknown>[]) => ({
    query_data_id: id,
    domain,
    sql: null,
    rows,
    has_data: true,
  });

  it("reads the month from the start column when the id does not name it", () => {
    const snap = {
      fetched_at: "",
      domains: [],
      datasets: {
        dettaglio_kpi_per_psp_mese_meno_2: ds("dettaglio_kpi_per_psp_mese_meno_2", "psp_kpi", [
          { kpi_id: "DASPO", start: "2026-10-01T00:00:00Z" },
        ]),
      },
    } satisfies PbtnSnapshot;
    expect(latestByPrefix(snap, "dettaglio_kpi_per_psp_", "start").month).toBe("ottobre");
    expect(latestByPrefix(snap, "dettaglio_kpi_per_psp_").month).toBeNull();
  });

  it("replaces one domain with another year of it", () => {
    const snap = {
      fetched_at: "",
      domains: [
        { domain: "gpd", ok: true, stale: false, data_updated_at: null, error: null },
        { domain: "fatturazione", ok: true, stale: false, data_updated_at: null, error: null, year: 2026 },
      ],
      datasets: {
        totale_posizioni_debitorie_aperte: ds("totale_posizioni_debitorie_aperte", "gpd", [{ n: 1 }]),
        trend_trimestrale: ds("trend_trimestrale", "fatturazione", [{ periodo: "T4 2026" }]),
        analisi_anomalie_cluster: ds("analisi_anomalie_cluster", "fatturazione", [{ periodo: "2026 Q4" }]),
      },
    } satisfies PbtnSnapshot;
    const year = {
      fetched_at: "",
      domains: [{ domain: "fatturazione", ok: true, stale: false, data_updated_at: null, error: null, year: 2025 }],
      datasets: { trend_trimestrale: ds("trend_trimestrale", "fatturazione", [{ periodo: "T4 2025" }]) },
    } satisfies PbtnSnapshot;

    const merged = withDomainYear(snap, "fatturazione", year);
    expect(merged?.datasets.trend_trimestrale.rows).toEqual([{ periodo: "T4 2025" }]);
    expect(merged?.datasets.analisi_anomalie_cluster).toBeUndefined();
    expect(merged?.datasets.totale_posizioni_debitorie_aperte.rows).toEqual([{ n: 1 }]);
    expect(merged?.domains.find((d) => d.domain === "fatturazione")?.year).toBe(2025);
    expect(withDomainYear(snap, "fatturazione", undefined)).toBeUndefined();
  });
});

describe("weekLabel", () => {
  it("shows the Monday of the week as day and short month", () => {
    expect(weekLabel("2026-12-21")).toBe("21 dic");
    expect(weekLabel("2027-01-04")).toBe("4 gen");
    expect(weekLabel("settimana 1")).toBe("settimana 1");
  });
});
