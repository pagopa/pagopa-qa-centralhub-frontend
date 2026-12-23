import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PagopaNumbersLayout from "./layout";
import PagopaNumbersPage from "./page";
import { ApiError } from "@/lib/api";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";

const hooks = vi.hoisted(() => ({ numbers: vi.fn(), refresh: vi.fn(), year: vi.fn() }));

vi.mock("@/hooks/usePagopaNumbers", () => ({
  usePagopaNumbers: hooks.numbers,
  usePagopaNumbersYear: hooks.year,
  useRefreshPagopaNumbers: hooks.refresh,
}));

vi.mock("@/lib/permissions", () => ({
  Gate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/auth/RouteGuard", () => ({
  RouteGuard: ({ action, children }: { action: string; children: ReactNode }) => (
    <div data-testid="route-guard" data-action={action}>{children}</div>
  ),
}));

function dataset(id: string, rows: Record<string, unknown>[]) {
  return { query_data_id: id, domain: "biz_event", sql: null, rows, has_data: true };
}

const SNAPSHOT: PbtnSnapshot = {
  fetched_at: "2026-12-15T10:00:00Z",
  domains: [
    { domain: "biz_event", ok: true, stale: false, data_updated_at: "2026-12-15T05:00:00Z", error: null },
  ],
  datasets: {
    totale_transato_mese_corrente: dataset("totale_transato_mese_corrente", [{ importo_euro: 7_840_000_000 }]),
    totale_transato_anno_corrente: dataset("totale_transato_anno_corrente", [{ importo_euro: 90_100_000_000 }]),
    transazioni_positive_mese_corrente: dataset("transazioni_positive_mese_corrente", [{ n_transazioni: 950 }]),
    transazioni_negative_mese_corrente: dataset("transazioni_negative_mese_corrente", [{ n_transazioni: 50 }]),
    totale_posizioni_debitorie_aperte: dataset("totale_posizioni_debitorie_aperte", [{ posizioni_aperte: 199_475_690 }]),
    top_10_enti_per_posizioni_debitorie_aperte: dataset("top_10_enti_per_posizioni_debitorie_aperte", [
      { ente: "COMUNE DI ESEMPIO", posizioni_aperte: 5_897_219 },
    ]),
    top_10_enti_per_transato_mese_corrente: dataset("top_10_enti_per_transato_mese_corrente", [
      { ente: "Ente Uno", importo_euro: 780_000_000 },
      { ente: "Ente Due", importo_euro: 375_000_000 },
    ]),
    ente_pos2_transato_mese_corrente: dataset("ente_pos2_transato_mese_corrente", [{ ente: "Ente Due", importo_euro: 375_000_000 }]),
    ente_pos2_ticket_medio_mese_corrente: dataset("ente_pos2_ticket_medio_mese_corrente", [{ ente: "Ente Due", ticket_medio: 304.5 }]),
    conteggio_psp_tutti_ok: dataset("conteggio_psp_tutti_ok", [{ psp_tutti_ok: 78, numero_psp_distinti: 318 }]),
    dettaglio_kpi_per_psp_ottobre: dataset("dettaglio_kpi_per_psp_ottobre", [
      { psp_id: "P1", psp_company_name: "Banca Uno", kpi_id: "DASPO", perc_kpi: 15.39, kpi_outcome: "KO" },
      { psp_id: "P1", psp_company_name: "Banca Uno", kpi_id: "LFDR", perc_kpi: 0, kpi_outcome: "OK" },
    ]),
    top_10_psp_per_volume_mese_corrente: dataset("top_10_psp_per_volume_mese_corrente", [
      { psp_id: "P1", psp: "Banca Uno", transazioni: 1000, successo: 96.1, importo: 5000 },
    ]),
  },
};

function billing(id: string, rows: Record<string, unknown>[]) {
  return { query_data_id: id, domain: "fatturazione", sql: null, rows, has_data: true };
}

const CLUSTER_Q4 = {
  periodo: "2026 Q4",
  totale_anomalie: 201,
  controvalore_eur: 7.14,
  cluster_1_uguale: 2,
  cluster_1_uguale_pct: 1.0,
  cluster_2_4_uguale: 121,
  cluster_2_4_uguale_pct: 60.2,
  cluster_3: 0,
};

const BILLING_SNAPSHOT: PbtnSnapshot = {
  ...SNAPSHOT,
  domains: [
    ...SNAPSHOT.domains,
    { domain: "fatturazione", ok: true, stale: false, data_updated_at: "2026-12-21T22:21:46Z", error: null, year: 2026 },
  ],
  years: { fatturazione: [2026, 2025] },
  datasets: {
    ...SNAPSHOT.datasets,
    transazioni_fatturabili: billing("transazioni_fatturabili", [{ n_transazioni_fatturabili: 113_734_889 }]),
    trend_trimestrale: billing("trend_trimestrale", [
      { periodo: "T4 2026", n_corrette: 113_734_789, n_doppie: 201, n_incomplete: 0, n_fatturabili: 113_734_889, controvalore_eur: 7.14 },
    ]),
    analisi_anomalie_cluster: billing("analisi_anomalie_cluster", [CLUSTER_Q4]),
  },
};

const BILLING_2025: PbtnSnapshot = {
  fetched_at: "2026-12-23T10:00:00Z",
  domains: [
    { domain: "fatturazione", ok: true, stale: false, data_updated_at: "2025-12-30T22:00:00Z", error: null, year: 2025 },
  ],
  years: { fatturazione: [2026, 2025] },
  datasets: {
    trend_trimestrale: billing("trend_trimestrale", [
      { periodo: "T4 2025", n_corrette: 99_000_000, n_doppie: 50, n_incomplete: 1, n_fatturabili: 99_000_051, controvalore_eur: 3.06 },
    ]),
  },
};

describe("pagoPA in numeri page", () => {
  beforeEach(() => {
    hooks.numbers.mockReturnValue({ data: SNAPSHOT, isLoading: false, error: null });
    hooks.refresh.mockReturnValue({ mutate: vi.fn(), isPending: false, isError: false });
    hooks.year.mockImplementation((_domain: string, year: number | null) => ({
      data: year === null ? undefined : BILLING_2025,
      isLoading: false,
      isError: false,
    }));
  });

  it("shows the gpd data in Posizioni debitorie", async () => {
    render(<PagopaNumbersPage />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Sezioni" })).getByRole("button", { name: /Posizioni debitorie/ }));
    expect(screen.getByText("199 mln")).toBeInTheDocument();
    expect(screen.getByText("COMUNE DI ESEMPIO")).toBeInTheDocument();
  });

  it("shows files not written yet as data in arrivo, not as an error", () => {
    hooks.numbers.mockReturnValue({
      data: {
        ...SNAPSHOT,
        domains: [
          ...SNAPSHOT.domains,
          { domain: "psp_kpi", ok: false, stale: false, data_updated_at: null, error: "psp_kpi_results.json: HTTP 404", missing: true },
        ],
      },
      isLoading: false,
      error: null,
    });
    render(<PagopaNumbersPage />);
    expect(screen.getByText("Alcuni dati sono in arrivo")).toBeInTheDocument();
    expect(screen.queryByText("Alcuni domini non sono aggiornati")).not.toBeInTheDocument();
  });

  it("opens the detail of an entity of the Top 10 by name", async () => {
    render(<PagopaNumbersPage />);
    await userEvent.click(screen.getByRole("button", { name: /Ente Due/ }));
    const drawer = screen.getByRole("dialog", { name: "Ente Due" });
    expect(within(drawer).getByText("375 mln €")).toBeInTheDocument();
    expect(within(drawer).getByText("304,50 €")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the PSP × KPI matrix with the outcome written by the job", async () => {
    render(<PagopaNumbersPage />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Sezioni" })).getByRole("button", { name: /Qualità PSP/ }));
    expect(screen.getByRole("table", { name: "Matrice PSP per KPI" })).toBeInTheDocument();
    expect(screen.getByText("✕ 15,39%")).toBeInTheDocument();
    expect(screen.getByText("240 con almeno un KPI mancato")).toBeInTheDocument();
    // the month of the job's detail, the SANP thresholds by area and the links to each KPI
    expect(screen.getByText(/PSP che rispettano tutti gli 8 KPI · Ottobre/)).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Flussi di rendicontazione · soglia 1%" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Livelli di servizio · soglia 2%" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Invio sendPaymentOutcome a token scaduto" })).toHaveAttribute(
      "href",
      expect.stringContaining("quality-improvement#invio-sendpaymentoutcome-a-token-scaduto-lspo"),
    );
  });

  it("is guarded by its own permission", () => {
    render(<PagopaNumbersLayout><span>child</span></PagopaNumbersLayout>);
    expect(screen.getByTestId("route-guard")).toHaveAttribute("data-action", "view:pagopa_numbers");
  });

  it("shows the Panoramica of the mockup with the KPIs of the selected period", async () => {
    render(<PagopaNumbersPage />);
    expect(screen.getByRole("heading", { name: "pagoPA in sintesi" })).toBeInTheDocument();
    expect(screen.getByText("7,8 mld €")).toBeInTheDocument();
    expect(screen.getAllByText(/95,0%/).length).toBeGreaterThan(0);
    // cards without a query keep their place with a placeholder
    expect(screen.getByRole("heading", { name: "Top 10 enti per transato" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Anno a oggi" }));
    expect(screen.getByText("90,1 mld €")).toBeInTheDocument();
  });

  it("keeps today's figures apart from the period ones, with the picker in the period band", async () => {
    render(<PagopaNumbersPage />);
    const today = screen.getByRole("region", { name: "Situazione ad oggi" });
    const inPeriod = screen.getByRole("region", { name: "Nel periodo" });
    expect(within(today).getByRole("button", { name: /Posizioni pagabili/ })).toBeInTheDocument();
    expect(within(today).queryByRole("group", { name: "Periodo" })).not.toBeInTheDocument();
    expect(within(inPeriod).getByRole("group", { name: "Periodo" })).toBeInTheDocument();
    expect(within(inPeriod).getByText("7,8 mld €")).toBeInTheDocument();

    // billing goes by year, not by period: no period picker there
    await userEvent.click(within(screen.getByRole("navigation", { name: "Sezioni" })).getByRole("button", { name: /Fatturazione/ }));
    expect(screen.getByRole("region", { name: "Anno di fatturazione" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Periodo" })).not.toBeInTheDocument();
  });

  it("opens a section from a KPI tile", async () => {
    render(<PagopaNumbersPage />);
    await userEvent.click(screen.getByRole("button", { name: /Posizioni pagabili/ }));
    expect(screen.getByRole("heading", { name: "Posizioni debitorie" })).toBeInTheDocument();
  });

  it("lists the PSPs in the Transazioni section", async () => {
    render(<PagopaNumbersPage />);
    const nav = screen.getByRole("navigation", { name: "Sezioni" });
    await userEvent.click(within(nav).getByRole("button", { name: "Transazioni" }));
    expect(screen.getByText("Banca Uno")).toBeInTheDocument();
    expect(screen.getByText("96,1%")).toBeInTheDocument();
  });

  it("explains when the data source is not configured", () => {
    hooks.numbers.mockReturnValue({ data: undefined, isLoading: false, error: new ApiError(503, null) });
    render(<PagopaNumbersPage />);
    expect(screen.getByText(/non configurata/)).toBeInTheDocument();
  });

  it("warns when a domain is served stale", () => {
    hooks.numbers.mockReturnValue({
      data: { ...SNAPSHOT, domains: [{ ...SNAPSHOT.domains[0], ok: false, stale: true, error: "x" }] },
      isLoading: false,
      error: null,
    });
    render(<PagopaNumbersPage />);
    expect(screen.getByText(/ultima copia valida/)).toBeInTheDocument();
  });

  it("shows the latest billing year and goes back to an earlier one", async () => {
    hooks.numbers.mockReturnValue({ data: BILLING_SNAPSHOT, isLoading: false, error: null });
    render(<PagopaNumbersPage />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Sezioni" })).getByRole("button", { name: "Fatturazione" }));

    const years = screen.getByRole("group", { name: "Anno di fatturazione" });
    expect(within(years).getByRole("button", { name: "2026" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Anno 2026" })).toBeInTheDocument();
    expect(screen.getByText(/dati al 21\/12\/2026/)).toBeInTheDocument();
    expect(hooks.year).toHaveBeenLastCalledWith("fatturazione", null);
    // controvalore of the quarter in the trend table, clusters of the PQ-745 analysis
    expect(screen.getAllByText("7,14 €").length).toBeGreaterThan(0);
    expect(screen.getByText("Due ricevute")).toBeInTheDocument();
    expect(screen.getByText("121")).toBeInTheDocument();

    await userEvent.click(within(years).getByRole("button", { name: "2025" }));
    expect(hooks.year).toHaveBeenLastCalledWith("fatturazione", 2025);
    expect(screen.getByRole("heading", { name: "Anno 2025" })).toBeInTheDocument();
    expect(screen.getAllByText(/Q4 2025/).length).toBeGreaterThan(0);
    expect(screen.getByText("3,06 €")).toBeInTheDocument();
    // the 2026 datasets are not mixed into 2025: its clusters are not there
    expect(screen.queryByText("Due ricevute")).not.toBeInTheDocument();
    expect(screen.getAllByText(/analisi_anomalie_cluster/).length).toBeGreaterThan(0);
  });
});
