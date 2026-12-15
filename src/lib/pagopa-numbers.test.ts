import { describe, expect, it } from "vitest";
import {
  fmtCount,
  fmtEuro,
  missingIds,
  monthlySeries,
  periodId,
  requiredIds,
  scalar,
  shareRows,
  successRate,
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
      const queries = "series" in widget ? widget.series.map((s) => s.query) : [widget.query];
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
});
