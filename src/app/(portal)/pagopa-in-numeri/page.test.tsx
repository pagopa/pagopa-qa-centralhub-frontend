import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PagopaNumbersLayout from "./layout";
import PagopaNumbersPage from "./page";
import { ApiError } from "@/lib/api";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";

const hooks = vi.hoisted(() => ({ numbers: vi.fn(), refresh: vi.fn() }));

vi.mock("@/hooks/usePagopaNumbers", () => ({
  usePagopaNumbers: hooks.numbers,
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
    top_10_psp_per_volume_mese_corrente: dataset("top_10_psp_per_volume_mese_corrente", [
      { psp_id: "P1", psp: "Banca Uno", transazioni: 1000, successo: 96.1, importo: 5000 },
    ]),
  },
};

describe("pagoPA in numeri page", () => {
  beforeEach(() => {
    hooks.numbers.mockReturnValue({ data: SNAPSHOT, isLoading: false, error: null });
    hooks.refresh.mockReturnValue({ mutate: vi.fn(), isPending: false, isError: false });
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

  it("is guarded by its own permission", () => {
    render(<PagopaNumbersLayout><span>child</span></PagopaNumbersLayout>);
    expect(screen.getByTestId("route-guard")).toHaveAttribute("data-action", "view:pagopa_numbers");
  });

  it("shows the Panoramica of the mockup with the KPIs of the selected period", async () => {
    render(<PagopaNumbersPage />);
    expect(screen.getByRole("heading", { name: "Come sta andando la piattaforma" })).toBeInTheDocument();
    expect(screen.getByText("7,8 mld €")).toBeInTheDocument();
    expect(screen.getAllByText(/95,0%/).length).toBeGreaterThan(0);
    // cards without a query keep their place with a placeholder
    expect(screen.getByRole("heading", { name: "Top 10 enti per transato" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Anno a oggi" }));
    expect(screen.getByText("90,1 mld €")).toBeInTheDocument();
  });

  it("opens a section from a KPI tile", async () => {
    render(<PagopaNumbersPage />);
    await userEvent.click(screen.getByRole("button", { name: /Posizioni aperte/ }));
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
});
