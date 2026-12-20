import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { DETAIL, SYNC, requirement } from "@/components/test-lifecycle/trace/fixtures";
import Page from "./page";

const mocks = vi.hoisted(() => ({
  detail: vi.fn(),
  patch: vi.fn(),
  patchState: {} as Record<string, unknown>,
  links: vi.fn(),
  sync: vi.fn(),
  ack: vi.fn(),
  can: true,
  state: {} as Record<string, unknown>,
  syncs: [] as unknown[],
  updateScope: vi.fn(),
  removeObject: vi.fn(),
  push: vi.fn(),
  scopes: [] as unknown[],
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ testObjectId: "t1" }),
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: () => mocks.can }) }));
vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlTraceDetail: (testObjectId: string) => {
    mocks.detail(testObjectId);
    return mocks.state;
  },
  usePatchTlTestObject: () => ({ mutate: mocks.patch, isPending: false, ...mocks.patchState }),
  useTlScopes: () => ({ data: mocks.scopes }),
  useUpdateTlScope: () => ({ mutate: mocks.updateScope, isPending: false }),
  useDeleteTlTestObject: () => ({ mutate: mocks.removeObject, isPending: false }),
  useSyncTlDocument: () => ({ mutateAsync: mocks.sync, isPending: false }),
  useTlSyncs: () => ({ data: mocks.syncs }),
  useAckTlSync: () => ({ mutateAsync: mocks.ack, isPending: false }),
  useTlLinkSuggestions: () => ({ data: [] }),
  useSetTlRequirementLinks: () => ({ mutateAsync: mocks.links, isPending: false }),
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
  mocks.patch.mockReset();
  mocks.links.mockReset();
  mocks.patchState = {};
  mocks.sync.mockReset();
  mocks.ack.mockReset();
  mocks.can = true;
  mocks.syncs = [SYNC];
  mocks.state = { data: DETAIL, isLoading: false, isError: false };
  mocks.updateScope.mockReset();
  mocks.removeObject.mockReset();
  mocks.push.mockReset();
  mocks.scopes = [];
});

describe("traceability detail page", () => {
  it("shows the test object with the readiness, the matrix and the csv link", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { name: "POS fisici" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Prontezza MUST: 50%" })).toBeInTheDocument();
    expect(screen.getByLabelText("PFM-1_BRD_01 API: coperto")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Esporta CSV" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/traceability\/t1\/csv$/),
    );
  });

  it("offers Automatico, DEV, UAT, PROD and Tutti and shows the current choice", () => {
    mocks.state = { data: { ...DETAIL, reference_env: "UAT" }, isLoading: false, isError: false };
    render(<Page />);
    const select = screen.getByLabelText("Ambiente");
    expect(Array.from(select.querySelectorAll("option")).map((o) => o.textContent)).toEqual([
      "Automatico",
      "DEV",
      "UAT",
      "PROD",
      "Tutti",
    ]);
    expect(select).toHaveValue("UAT");
  });

  it("patches the test object when the environment changes", async () => {
    render(<Page />);
    await userEvent.selectOptions(screen.getByLabelText("Ambiente"), "ALL");
    expect(mocks.patch).toHaveBeenCalledWith({ id: "t1", reference_env: "ALL" });
    await userEvent.selectOptions(screen.getByLabelText("Ambiente"), "");
    expect(mocks.patch).toHaveBeenLastCalledWith({ id: "t1", reference_env: null });
  });

  it("lets viewers read the environment but not change it", () => {
    mocks.can = false;
    render(<Page />);
    expect(screen.getByLabelText("Ambiente")).toBeDisabled();
  });

  it("shows a badge per environment with Tutti", async () => {
    mocks.state = {
      data: {
        ...DETAIL,
        reference_env: "ALL",
        requirements: DETAIL.requirements.map((r) => ({ ...r, env_states: { PROD: "green", UAT: "red" } })),
      },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    expect(screen.getAllByText("PROD · Superato").length).toBeGreaterThan(0);
    expect(screen.getAllByText("UAT · Fallito").length).toBeGreaterThan(0);
  });

  it("with Tutti and a single environment shows the usual single result", () => {
    mocks.state = {
      data: { ...DETAIL, reference_env: "ALL", environments_available: ["UAT"] },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    expect(screen.queryByText(/UAT · /)).toBeNull();
    expect(screen.getAllByText("100%").length).toBeGreaterThan(0);
  });

  it("filters the requirements by initiative", async () => {
    const other = { ...DETAIL.requirements[0], id: "r9", code: "PFM-X_BRD_01", title: "Altra iniziativa", initiative: "PFM-X" };
    mocks.state = {
      data: {
        ...DETAIL,
        requirements: [...DETAIL.requirements, other],
        initiative_summaries: [
          ...DETAIL.initiative_summaries,
          { initiative: "PFM-X", brd_count: 1, srs_count: 0, readiness: 1, covered: 1, must_total: 1 },
        ],
      },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    expect(screen.getByRole("tab", { name: "BRD (4)" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^PFM-X ·/ }));
    expect(screen.getByRole("tab", { name: "BRD (1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /PFM-X_BRD_01/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /PFM-1_BRD_02/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Tutte" }));
    expect(screen.getByRole("tab", { name: "BRD (4)" })).toBeInTheDocument();
  });

  it("shows no initiative chips with a single initiative", () => {
    render(<Page />);
    expect(screen.queryByRole("group", { name: "Iniziativa" })).toBeNull();
  });

  it("syncs a document and keeps the page when the sync fails", async () => {
    mocks.sync.mockRejectedValue(
      new ApiError(502, { detail: { code: "confluence_error", message: "Confluence non raggiungibile" } }),
    );
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "1 documento" }));
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza BRD PFM-1" }));
    expect(mocks.sync).toHaveBeenCalledWith({ documentId: "d1" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Confluence non raggiungibile");
    expect(screen.getByRole("heading", { name: "POS fisici" })).toBeInTheDocument();
  });

  it("syncs every document in turn with Sincronizza tutti and stops at the first failure", async () => {
    mocks.sync.mockResolvedValueOnce({}).mockRejectedValueOnce(
      new ApiError(502, { detail: { code: "confluence_error", message: "Confluence non raggiungibile" } }),
    );
    const second = { ...DETAIL.documents[0], id: "d2", title: "SRS PFM-1", kind: "srs" as const };
    const third = { ...DETAIL.documents[0], id: "d3", title: "SRS altro", kind: "srs" as const };
    mocks.state = {
      data: { ...DETAIL, documents: [...DETAIL.documents, second, third] },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza tutti" }));
    await waitFor(() => expect(mocks.sync).toHaveBeenCalledTimes(2));
    expect(mocks.sync).toHaveBeenNthCalledWith(1, { documentId: "d1" });
    expect(mocks.sync).toHaveBeenNthCalledWith(2, { documentId: "d2" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Confluence non raggiungibile");
  });

  it("asks for the initiative when a sync cannot place the document, and retries with it", async () => {
    mocks.sync
      .mockRejectedValueOnce(
        new ApiError(422, { detail: { code: "initiative_required", message: "Non riesco a ricavare l'iniziativa" } }),
      )
      .mockResolvedValueOnce({});
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "1 documento" }));
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza BRD PFM-1" }));
    await userEvent.type(await screen.findByLabelText("Iniziativa"), "PFM-1");
    await userEvent.click(screen.getByRole("button", { name: "Riprova con questa iniziativa" }));
    await waitFor(() =>
      expect(mocks.sync).toHaveBeenLastCalledWith({ documentId: "d1", initiative: "PFM-1" }),
    );
    await waitFor(() => expect(screen.queryByLabelText("Iniziativa")).toBeNull());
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

  it("shows the linked scopes as tags and links or unlinks a scope", async () => {
    mocks.scopes = [
      { id: "s1", code: "POS", name: "POS", test_object_id: "t1", test_object: "POS fisici" },
      { id: "s2", code: "POSE2E", name: "POS e2e", test_object_id: "t1", test_object: "POS fisici" },
      { id: "s3", code: "ODP", name: "ODP", test_object_id: "t9", test_object: "Altro" },
    ];
    mocks.state = {
      data: {
        ...DETAIL,
        contributing_scopes: [
          { id: "s1", code: "POS", name: "POS" },
          { id: "s2", code: "POSE2E", name: "POS e2e" },
        ],
      },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    const scopes = screen.getByRole("list", { name: "Ambiti collegati" });
    expect(scopes).toHaveTextContent("POS (POS)");
    expect(scopes).toHaveTextContent("POS e2e (POSE2E)");
    // a scope of another object says it will move here
    const add = screen.getByLabelText("Ambiti collegati: aggiungi");
    expect(add).toHaveTextContent("ODP (ODP) — ora collegato a Altro");
    await userEvent.selectOptions(add, "s3");
    expect(mocks.updateScope).toHaveBeenLastCalledWith({ id: "s3", test_object: "POS fisici" }, expect.anything());
    await userEvent.click(screen.getByRole("button", { name: "Rimuovi POS e2e (POSE2E)" }));
    expect(mocks.updateScope).toHaveBeenLastCalledWith({ id: "s2", test_object: null }, expect.anything());
  });

  it("says which suite the results of each linked scope come from", () => {
    mocks.state = {
      data: {
        ...DETAIL,
        contributing_scopes: [
          { id: "s1", code: "FDR3", name: "FDR3", result_suite: "fdr3", has_results: true },
          { id: "s2", code: "FDR3E2E", name: "FDR3 e2e", result_suite: "fdr3-e2e", has_results: false },
          { id: "s3", code: "X", name: "Senza cartella", result_suite: null, has_results: false },
        ],
      },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    const line = screen.getByText(/Esiti da:/).closest("p");
    expect(line).toHaveTextContent("FDR3: fdr3");
    expect(line).toHaveTextContent("FDR3 e2e: fdr3-e2e (ancora nessun risultato)");
    expect(line).toHaveTextContent("Senza cartella: nessuna suite (manca la cartella radice)");
    expect(screen.queryByText("Suite dei risultati")).toBeNull();
  });

  it("offers to delete an empty object and hides the editing without permission", async () => {
    mocks.state = {
      data: { ...DETAIL, requirements: [], documents: [], contributing_scopes: [] },
      isLoading: false,
      isError: false,
    };
    const { unmount } = render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "Elimina oggetto" }));
    expect(mocks.removeObject).toHaveBeenCalledWith("t1", expect.anything());
    unmount();
    mocks.can = false;
    mocks.scopes = [{ id: "s3", code: "ODP", name: "ODP", test_object_id: null, test_object: null }];
    render(<Page />);
    expect(screen.queryByRole("button", { name: "Elimina oggetto" })).toBeNull();
    expect(screen.queryByLabelText("Ambiti collegati: aggiungi")).toBeDisabled();
  });

  it("keeps the links of an SRS to BRDs of other initiatives when saving with a filter active", async () => {
    const srs = requirement({
      id: "s9",
      kind: "srs",
      code: "PFM-2_SRS_01",
      initiative: "PFM-2",
      origin: "manual",
      doc_state: null,
      req_type: "F",
      brd_ids: ["r1"],
      brd_codes: ["PFM-1_BRD_01"],
    });
    mocks.state = {
      data: {
        ...DETAIL,
        requirements: [...DETAIL.requirements, srs],
        initiative_summaries: [
          ...DETAIL.initiative_summaries,
          { initiative: "PFM-2", brd_count: 0, srs_count: 1, readiness: null, covered: 0, must_total: 0 },
        ],
      },
      isLoading: false,
      isError: false,
    };
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: /^PFM-2 ·/ }));
    await userEvent.click(screen.getByRole("tab", { name: "SRS (1)" }));
    await userEvent.click(screen.getByRole("button", { name: /PFM-2_SRS_01/ }));
    await userEvent.click(screen.getByRole("button", { name: "Modifica" }));
    expect(await screen.findByRole("checkbox", { name: /PFM-1_BRD_01/ })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.links).not.toHaveBeenCalled();
  });

  it("drops the initiative filter when that initiative is gone after a refresh", async () => {
    const other = { ...DETAIL.requirements[0], id: "r9", code: "PFM-2_BRD_01", title: "Altra", initiative: "PFM-2" };
    const two = {
      ...DETAIL,
      requirements: [...DETAIL.requirements, other],
      initiative_summaries: [
        ...DETAIL.initiative_summaries,
        { initiative: "PFM-2", brd_count: 1, srs_count: 0, readiness: 1, covered: 1, must_total: 1 },
      ],
    };
    mocks.state = { data: two, isLoading: false, isError: false };
    const { rerender } = render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: /^PFM-2 ·/ }));
    expect(screen.getByRole("tab", { name: "BRD (1)" })).toBeInTheDocument();
    mocks.state = { data: DETAIL, isLoading: false, isError: false }; // PFM-2 was removed
    rerender(<Page />);
    expect(screen.getByRole("tab", { name: "BRD (3)" })).toBeInTheDocument();
  });

  it("shows the environment being saved instead of snapping back", () => {
    mocks.patchState = { isPending: true, variables: { id: "t1", reference_env: "UAT" } };
    render(<Page />);
    expect(screen.getByLabelText("Ambiente")).toHaveValue("UAT");
  });

  it("says why the environment could not be changed", () => {
    mocks.patchState = {
      error: new ApiError(403, { detail: { code: "forbidden", message: "Non puoi cambiare l'ambiente" } }),
    };
    render(<Page />);
    expect(screen.getByRole("alert")).toHaveTextContent("Non puoi cambiare l'ambiente");
  });
});
