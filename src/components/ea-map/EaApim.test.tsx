import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildGraph } from "@/lib/ea-map/graph";
import type { EaKb } from "@/types/ea";
import type { ApimApi, ApimView } from "@/types/ea-apim";
import { EaApim } from "./EaApim";

const mocks = vi.hoisted(() => ({ apiClient: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: mocks.apiClient, ApiError: Error }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { email: "qa@example.com" } } }) }));

const KB = {
  meta: {},
  nodes: [
    {
      id: "pagopa-gpd-core", type: "component", parent: "prod:gpd", name: "GPD Core", desc: "", kind: "be",
      repo: "", private: false, lang: [], fw: [], ns: null, ingress: null, owners: [], apis: [], readme: "",
      workflows: [], confRepo: [], qa: { unit: 0, it_repo: 0, central: [], nrt: [] },
    },
  ],
  edges: [],
  blueprint: { segments: [], services: [], functions: [], processes: [], infra: [], prodInfra: {}, risk: {}, riskSrc: null, panels: {} },
} as unknown as EaKb;

const API: ApimApi = {
  id: "gpd", name: "pagopa-p-api-gpd-api-v1", title: "GPD", path: "gpd/api", ver: "v1", products: ["gpd"],
  domain: "gps", folder: "src/domains/gps-app", repo: "pagopa-infra", file: "pagopa-infra/src/domains/gps-app/api.tf",
  policies: [], flags: ["rewrite"], side: [], sub: true,
  targets: [{ url: "https://weuprod.gps.internal/pagopa-gpd-core", raw: null, kind: "aks", src: "policy", scope: "api", op: null, svc: "gpd-core", srcs: ["terraform", "helm"], nv: null }],
  srcs: ["terraform"], diff: [], live: null, components: ["pagopa-gpd-core"],
  area: { id: "area:gps", name: "GPS" }, area_source: "component", product: null,
};

const VIEW: ApimView = {
  apis: [API],
  products: { gpd: { title: "GPD", srcs: ["terraform"], diff: [], area: { id: "area:gps", name: "GPS" } } },
  services: { "gpd-core": { kind: "aks", label: "pagopa-gpd-core", srcs: ["helm"], diff: [], node_id: "pagopa-gpd-core" } },
  live: { available: false, apim: null, named_values: [], backends: [] },
  meta: {
    env: "prod", code_updated_at: "2026-12-18T05:17:00Z", code_commit: "84311b9aaaa", repos: 74,
    live_updated_at: null, live_enabled: false, runs: { code: null, live: null },
  },
};

function setup(selected: string | null, view: ApimView = VIEW) {
  mocks.apiClient.mockImplementation((url: string) => Promise.resolve(String(url).includes("/sync") ? { id: "r1" } : view));
  const onSelect = vi.fn();
  const openNode = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EaApim g={buildGraph(KB)} selected={selected} onSelect={onSelect} openNode={openNode} />
    </QueryClientProvider>,
  );
  return { onSelect, openNode };
}

describe("EaApim", () => {
  beforeEach(() => mocks.apiClient.mockReset());

  it("draws products, APIs and services and selects a node", async () => {
    const { onSelect } = setup(null);
    const graph = await screen.findByTestId("apim-graph");
    expect(mocks.apiClient).toHaveBeenCalledWith("/api/v1/ea/apim?env=prod");
    expect(within(graph).getByRole("button", { name: /\/gpd\/api · v1/ })).toBeInTheDocument();
    expect(within(graph).getByRole("button", { name: /pagopa-gpd-core/ })).toBeInTheDocument();
    fireEvent.click(within(graph).getByRole("button", { name: /\/gpd\/api · v1/ }));
    expect(onSelect).toHaveBeenCalledWith("a:gpd");
    expect(screen.getByRole("note")).toHaveTextContent("non è attivo su questa istanza");
    expect(screen.queryByRole("button", { name: "Aggiorna live" })).not.toBeInTheDocument();
  });

  it("opens the API detail with its links to the map and to GitHub", async () => {
    const { openNode, onSelect } = setup("a:gpd");
    const panel = await screen.findByRole("complementary", { name: "Dettaglio API" });
    expect(within(panel).getByText("rewrite-uri")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /api\.tf/ })).toHaveAttribute(
      "href",
      "https://github.com/pagopa/pagopa-infra/blob/HEAD/src/domains/gps-app/api.tf",
    );
    fireEvent.click(within(panel).getByRole("button", { name: "GPD Core" }));
    expect(openNode).toHaveBeenCalledWith("pagopa-gpd-core");
    fireEvent.click(within(panel).getByRole("button", { name: "Chiudi" }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it("switches environment, view and filters", async () => {
    setup(null);
    await screen.findByTestId("apim-graph");
    fireEvent.click(screen.getByRole("button", { name: "Tabella" }));
    expect(screen.getByRole("table")).toHaveTextContent("pagopa-gpd-core");
    fireEvent.change(screen.getByRole("searchbox", { name: "Cerca nella mappa APIM" }), { target: { value: "nothing-like-this" } });
    expect(screen.getByText("Nessuna API corrisponde ai filtri.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "UAT" }));
    expect(mocks.apiClient).toHaveBeenCalledWith("/api/v1/ea/apim?env=uat");
  });

  it("starts an update of the code", async () => {
    setup(null);
    fireEvent.click(await screen.findByRole("button", { name: "Aggiorna codice" }));
    await vi.waitFor(() =>
      expect(mocks.apiClient).toHaveBeenCalledWith("/api/v1/ea/apim/sync", {
        method: "POST",
        body: JSON.stringify({ kind: "code", actor: "qa@example.com" }),
      }),
    );
  });

  it("explains an empty map and offers the live update when enabled", async () => {
    setup(null, { ...VIEW, apis: [], meta: { ...VIEW.meta, code_updated_at: null, live_enabled: true } });
    expect(await screen.findByText(/non è ancora stata calcolata/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aggiorna live" })).toBeInTheDocument();
  });
});
