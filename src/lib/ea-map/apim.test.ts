import { describe, expect, it } from "vitest";
import type { ApimApi, ApimView } from "@/types/ea-apim";
import {
  KINDS,
  NO_APIM_FILTERS,
  apiLabel,
  areasOf,
  buildColumns,
  figures,
  filterApis,
  githubUrl,
  hasDiff,
  kindCounts,
  related,
} from "./apim";

const api = (over: Partial<ApimApi>): ApimApi => ({
  id: "x",
  name: "x",
  title: null,
  path: null,
  ver: null,
  products: [],
  domain: null,
  folder: null,
  repo: "pagopa-infra",
  file: null,
  policies: [],
  flags: [],
  side: [],
  sub: null,
  targets: [],
  srcs: ["terraform"],
  diff: [],
  live: null,
  components: [],
  area: null,
  area_source: null,
  product: null,
  ...over,
});

const target = (svc: string, kind: ApimApi["targets"][number]["kind"], srcs: ApimApi["targets"][number]["srcs"] = ["terraform"]) => ({
  url: `https://${svc}`,
  raw: null,
  kind,
  src: "policy" as const,
  scope: "api" as const,
  op: null,
  svc,
  srcs,
  nv: null,
});

const VIEW: ApimView = {
  apis: [
    api({
      id: "gpd",
      name: "pagopa-p-api-gpd-api-v1",
      title: "GPD",
      path: "gpd/api",
      ver: "v1",
      products: ["gpd"],
      targets: [target("gpd-core", "aks", ["terraform", "helm", "live"])],
      srcs: ["terraform", "live"],
      components: ["pagopa-gpd-core"],
      area: { id: "area:gps", name: "GPS" },
      area_source: "component",
    }),
    api({
      id: "fdr",
      name: "pagopa-p-api-fdr-api",
      path: "fdr/api",
      products: ["fdr", "gpd"],
      targets: [target("fdr-fn", "function", ["live"])],
      srcs: ["live"],
      diff: ["presente solo nel live"],
      area: { id: "area:core", name: "Core" },
      area_source: "folder",
    }),
    api({ id: "mock", name: "mock-api", path: "mock", products: [] }),
  ],
  products: {
    gpd: { title: "GPD", srcs: ["terraform"], diff: [], area: { id: "area:gps", name: "GPS" } },
    fdr: { title: "FdR", srcs: ["terraform"], diff: [], area: { id: "area:core", name: "Core" } },
  },
  services: {
    "gpd-core": { kind: "aks", label: "pagopa-gpd-core", srcs: ["helm"], diff: [], node_id: "pagopa-gpd-core" },
    "fdr-fn": { kind: "function", label: "fdr-fn", srcs: ["live"], diff: ["solo nel live"], node_id: null },
  },
  live: { available: true, apim: "pagopa-p-apim", named_values: [], backends: [] },
  meta: {
    env: "prod",
    code_updated_at: "2026-12-18T05:17:00Z",
    code_commit: "84311b9aaaa",
    repos: 74,
    live_updated_at: "2026-12-18T05:47:00Z",
    live_enabled: true,
    runs: { code: null, live: null },
  },
};

describe("apim helpers", () => {
  it("labels APIs and links Terraform files to GitHub", () => {
    expect(apiLabel({ path: "gpd/api", ver: "v1" })).toBe("/gpd/api · v1");
    expect(apiLabel({ path: null, ver: null })).toBe("/");
    expect(githubUrl("pagopa-infra/src/domains/gps/api.tf")).toBe(
      "https://github.com/pagopa/pagopa-infra/blob/HEAD/src/domains/gps/api.tf",
    );
    expect(githubUrl("nofolder")).toBeNull();
    expect(githubUrl(null)).toBeNull();
  });

  it("sees differences on the API or on its services", () => {
    expect(hasDiff(VIEW, VIEW.apis[0])).toBe(false);
    expect(hasDiff(VIEW, VIEW.apis[1])).toBe(true);
  });

  it("filters by text, area, source and service kind", () => {
    const ids = (f: Partial<typeof NO_APIM_FILTERS>) => filterApis(VIEW, { ...NO_APIM_FILTERS, ...f }).map((a) => a.id);
    expect(ids({})).toEqual(["gpd", "fdr", "mock"]);
    expect(ids({ q: "gpd-core" })).toEqual(["gpd"]);
    expect(ids({ q: "FdR" })).toEqual(["fdr"]);
    expect(ids({ area: "area:core" })).toEqual(["fdr"]);
    expect(ids({ src: "helm" })).toEqual(["gpd"]);
    expect(ids({ src: "onlylive" })).toEqual(["fdr"]);
    expect(ids({ src: "onlycode" })).toEqual(["mock"]);
    expect(ids({ src: "diff" })).toEqual(["fdr"]);
    expect(ids({ kinds: new Set(KINDS.filter((k) => k !== "function")) })).toEqual(["gpd", "mock"]);
    expect(ids({ kinds: new Set(KINDS.filter((k) => k !== "unknown")) })).toEqual(["gpd", "fdr"]);
  });

  it("orders the three columns and highlights what is connected", () => {
    const cols = buildColumns(VIEW, VIEW.apis, new Set(KINDS));
    expect(cols.products).toEqual(["fdr", "gpd"]);
    expect(cols.apis.map((a) => a.id)).toEqual(["fdr", "gpd", "mock"]);
    expect(cols.services).toEqual(["fdr-fn", "gpd-core"]);
    expect(related(cols, null)).toBeNull();
    expect([...(related(cols, "p:gpd") ?? [])].sort()).toEqual(["a:fdr", "a:gpd", "p:fdr", "p:gpd", "s:fdr-fn", "s:gpd-core"]);
    expect([...(related(cols, "a:gpd") ?? [])].sort()).toEqual(["a:gpd", "p:gpd", "s:gpd-core"]);
    // a hidden kind drops its services and links
    const noFn = buildColumns(VIEW, VIEW.apis, new Set(KINDS.filter((k) => k !== "function")));
    expect(noFn.services).toEqual(["gpd-core"]);
  });

  it("computes figures, areas and kind counts", () => {
    expect(figures(VIEW)).toEqual({ apis: 3, products: 2, services: 2, liveShare: 100, withDiff: 1, linked: 1 });
    expect(figures({ ...VIEW, live: { ...VIEW.live, available: false } }).liveShare).toBeNull();
    expect(areasOf(VIEW)).toEqual([
      { id: "area:core", name: "Core" },
      { id: "area:gps", name: "GPS" },
    ]);
    expect(kindCounts(VIEW)).toEqual([
      ["aks", 1],
      ["function", 1],
      ["unknown", 1],
    ]);
  });
});
