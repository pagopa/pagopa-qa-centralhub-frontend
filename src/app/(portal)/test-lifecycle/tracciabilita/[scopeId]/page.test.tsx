import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { DETAIL, SYNC } from "@/components/test-lifecycle/trace/fixtures";
import Page from "./page";

const mocks = vi.hoisted(() => ({
  detail: vi.fn(),
  sync: vi.fn(),
  ack: vi.fn(),
  can: true,
  state: {} as Record<string, unknown>,
  syncs: [] as unknown[],
}));

vi.mock("next/navigation", () => ({ useParams: () => ({ scopeId: "s1" }) }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: () => mocks.can }) }));
vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlTraceDetail: (scopeId: string, env: string | null) => {
    mocks.detail(scopeId, env);
    return mocks.state;
  },
  useSyncTlDocument: () => ({ mutateAsync: mocks.sync, isPending: false }),
  useTlSyncs: () => ({ data: mocks.syncs }),
  useAckTlSync: () => ({ mutateAsync: mocks.ack, isPending: false }),
  useTlLinkSuggestions: () => ({ data: [] }),
  useSetTlRequirementLinks: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAddTlDocument: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteTlDocument: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateTlRequirement: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTlRequirement: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteTlRequirement: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useWaiveTlRequirement: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAckTlRequirement: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

beforeEach(() => {
  mocks.detail.mockReset();
  mocks.sync.mockReset();
  mocks.ack.mockReset();
  mocks.can = true;
  mocks.syncs = [SYNC];
  mocks.state = { data: DETAIL, isLoading: false, isError: false };
});

describe("traceability detail page", () => {
  it("shows the initiative with the readiness, the matrix and the csv link", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { name: "POS fisici" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Prontezza MUST: 50%" })).toBeInTheDocument();
    expect(screen.getByLabelText("PFM-1_BRD_01 API: coperto")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Esporta CSV" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/traceability\/s1\/csv\?env=UAT$/),
    );
  });

  it("asks again with the chosen environment", async () => {
    render(<Page />);
    await userEvent.selectOptions(screen.getByLabelText("Ambiente"), "PROD");
    expect(mocks.detail).toHaveBeenLastCalledWith("s1", "PROD");
  });

  it("syncs a document and keeps the page when the sync fails", async () => {
    mocks.sync.mockRejectedValue(
      new ApiError(502, { detail: { code: "confluence_error", message: "Confluence non raggiungibile" } }),
    );
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza BRD PFM-1" }));
    expect(mocks.sync).toHaveBeenCalledWith({ documentId: "d1" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Confluence non raggiungibile");
    expect(screen.getByRole("heading", { name: "POS fisici" })).toBeInTheDocument();
  });

  it("opens the changes of the last sync and acknowledges them", async () => {
    mocks.ack.mockResolvedValue({});
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "3 modifiche da rivedere" }));
    await userEvent.click(screen.getByRole("button", { name: "Segna come visto" }));
    await waitFor(() => expect(mocks.ack).toHaveBeenCalledWith({ syncId: "sync1" }));
  });

  it("shows every open synchronisation, not only the latest", async () => {
    mocks.ack.mockResolvedValue({});
    mocks.syncs = [
      { ...SYNC, id: "sync2", diff: { added: ["PFM-1_SRS_01"], changed: [], removed: [] } },
      SYNC,
    ];
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "4 modifiche da rivedere" }));
    expect(screen.getByText("PFM-1_SRS_01")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Segna come visto" }));
    await waitFor(() => expect(mocks.ack).toHaveBeenCalledTimes(2));
    expect(mocks.ack).toHaveBeenCalledWith({ syncId: "sync2" });
    expect(mocks.ack).toHaveBeenCalledWith({ syncId: "sync1" });
  });

  it("lets people who cannot edit read the changes but not acknowledge them", async () => {
    mocks.can = false;
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "3 modifiche da rivedere" }));
    expect(screen.getByText("PFM-1_BRD_05")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Segna come visto" })).toBeNull();
  });

  it("opens a requirement of the radar in its own tab, expanded", async () => {
    mocks.state = {
      data: {
        ...DETAIL,
        radar: [
          { kind: "no_tests", code: "PFM-1_BRD_03", requirement_id: "r3", message: "PFM-1_BRD_03 non ha nessun test" },
        ],
      },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Radar (1)" }));
    await userEvent.click(screen.getByRole("button", { name: "PFM-1_BRD_03" }));
    const row = await screen.findByRole("button", { name: /PFM-1_BRD_03 Avvio pagamento/ });
    expect(row).toHaveAttribute("aria-expanded", "true");
  });

  it("does not offer to sync to users who cannot edit", () => {
    mocks.can = false;
    render(<Page />);
    expect(screen.queryByRole("button", { name: /Sincronizza/ })).toBeNull();
  });

  it("shows the BRD and SRS tabs and the radar count", () => {
    render(<Page />);
    expect(screen.getByRole("tab", { name: "BRD (3)" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "SRS (0)" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Radar (0)" })).toBeInTheDocument();
  });

  it("shows loading and error states", () => {
    mocks.state = { data: undefined, isLoading: true, isError: false };
    const { rerender } = render(<Page />);
    expect(screen.getByText("Caricamento…")).toBeInTheDocument();
    mocks.state = { data: undefined, isLoading: false, isError: true };
    rerender(<Page />);
    expect(screen.getByRole("alert")).toHaveTextContent("Impossibile caricare");
  });

  it("opens the documents and the new requirement dialogs for editors only", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "Documenti" }));
    expect(screen.getByRole("heading", { name: "Documenti dei requisiti" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Chiudi" }));
    await userEvent.click(screen.getByRole("button", { name: "Nuovo requisito" }));
    expect(screen.getByLabelText("Codice")).toHaveValue("PFM-1_BRD_");
  });

  it("hides the editing controls from users who cannot edit", () => {
    mocks.can = false;
    render(<Page />);
    expect(screen.queryByRole("button", { name: "Documenti" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nuovo requisito" })).toBeNull();
  });

  it("says which other scopes contribute their scenarios", () => {
    mocks.state = {
      data: { ...DETAIL, contributing_scopes: [{ id: "s2", code: "POSE2E", name: "POS e2e" }] },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    expect(screen.getByText(/Include gli scenari di/)).toHaveTextContent("POS e2e");
  });

  it("says nothing about other scopes when there are none", () => {
    render(<Page />);
    expect(screen.queryByText(/Include gli scenari di/)).toBeNull();
  });
});

