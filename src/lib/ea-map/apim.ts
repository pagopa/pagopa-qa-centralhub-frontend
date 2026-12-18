/** Pure helpers of the APIM tab: filters, three-column ordering, highlighting, figures. */
import type { ApimApi, ApimKind, ApimSource, ApimView } from "@/types/ea-apim";

export const KIND_STYLE: Record<ApimKind, { label: string; color: string }> = {
  aks: { label: "AKS (microservizio)", color: "#0b6e99" },
  appservice: { label: "App Service", color: "#6d3fc0" },
  function: { label: "Function", color: "#c2570c" },
  storage: { label: "Storage / CDN", color: "#4b6a2e" },
  containerapp: { label: "Container App", color: "#0f766e" },
  azure: { label: "Altra risorsa Azure", color: "#475569" },
  "named-value": { label: "Named value APIM", color: "#a16207" },
  mock: { label: "Mock in policy", color: "#8a94a0" },
  apim: { label: "Altro APIM", color: "#0f766e" },
  external: { label: "Esterno", color: "#be123c" },
  ip: { label: "IP diretto", color: "#be123c" },
  unknown: { label: "Non risolto", color: "#475569" },
};
export const KINDS = Object.keys(KIND_STYLE) as ApimKind[];

export const FLAG_LABEL: Record<string, string> = {
  conditional: "backend scelto in <choose>",
  dynamic: "URL calcolato in policy",
  "multi-backend": "più backend",
  mock: "risposta mock",
  rewrite: "rewrite-uri",
};

export const SOURCE_LABEL: Record<ApimSource, string> = { terraform: "Terraform", helm: "Helm", live: "Live" };
export const SOURCE_HELP: Record<ApimSource, string> = {
  terraform: "definito nel Terraform",
  helm: "ingress verificato sui values Helm",
  live: "presente nell'APIM deployato",
};

export type SourceFilter = "" | "terraform" | "helm" | "live" | "onlylive" | "onlycode" | "diff";

export interface ApimFilters {
  q: string;
  area: string;
  src: SourceFilter;
  kinds: Set<ApimKind>;
}

export const NO_APIM_FILTERS: ApimFilters = { q: "", area: "", src: "", kinds: new Set(KINDS) };

export function apiLabel(a: Pick<ApimApi, "path" | "ver">): string {
  return `/${a.path ?? ""}${a.ver ? ` · ${a.ver}` : ""}`;
}

/** GitHub link of a file stored as "<repo>/<path>". */
export function githubUrl(file: string | null | undefined): string | null {
  if (!file) return null;
  const i = file.indexOf("/");
  if (i < 0) return null;
  return `https://github.com/pagopa/${file.slice(0, i)}/blob/HEAD/${file.slice(i + 1)}`;
}

export function hasDiff(view: ApimView, a: ApimApi): boolean {
  return a.diff.length > 0 || a.targets.some((t) => (view.services[t.svc]?.diff.length ?? 0) > 0);
}

function sourceOk(view: ApimView, a: ApimApi, src: SourceFilter): boolean {
  switch (src) {
    case "":
      return true;
    case "terraform":
      return a.srcs.includes("terraform");
    case "helm":
      return a.targets.some((t) => t.srcs.includes("helm"));
    case "live":
      return a.srcs.includes("live");
    case "onlylive":
      return !a.srcs.includes("terraform") || a.targets.some((t) => !t.srcs.includes("terraform"));
    case "onlycode":
      return !a.srcs.includes("live") || a.targets.some((t) => !t.srcs.includes("live"));
    case "diff":
      return hasDiff(view, a);
  }
}

export function filterApis(view: ApimView, f: ApimFilters): ApimApi[] {
  const q = f.q.trim().toLowerCase();
  return view.apis.filter((a) => {
    if (f.area && (a.area?.id ?? "") !== f.area) return false;
    if (!sourceOk(view, a, f.src)) return false;
    if (a.targets.length ? !a.targets.some((t) => f.kinds.has(t.kind)) : !f.kinds.has("unknown")) return false;
    if (!q) return true;
    const svc = a.targets
      .map((t) => {
        const s = view.services[t.svc];
        return [t.url, s?.label, s?.repo, s?.host, s?.chart].join(" ");
      })
      .join(" ");
    const products = a.products.map((p) => `${p} ${view.products[p]?.title ?? ""}`).join(" ");
    return [a.name, a.title, a.path, a.folder, a.repo, a.area?.name, products, svc, ...a.components]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

export function areasOf(view: ApimView): { id: string; name: string }[] {
  const m = new Map<string, string>();
  for (const a of view.apis) if (a.area) m.set(a.area.id, a.area.name);
  return [...m].map(([id, name]) => ({ id, name })).sort((x, y) => x.name.localeCompare(y.name, "it"));
}

/** Node ids of the three columns: "p:<product>", "a:<api id>", "s:<service id>". */
export interface ApimColumns {
  products: string[];
  apis: ApimApi[];
  services: string[];
  links: { api: string; to: string; kind: ApimKind | null }[];
}

export function buildColumns(view: ApimView, apis: ApimApi[], kinds: Set<ApimKind>): ApimColumns {
  const productApis = new Map<string, string[]>();
  const serviceApis = new Map<string, string[]>();
  const links: ApimColumns["links"] = [];
  for (const a of apis) {
    for (const p of a.products) {
      productApis.set(p, [...(productApis.get(p) ?? []), a.id]);
      links.push({ api: a.id, to: `p:${p}`, kind: null });
    }
    const seen = new Set<string>();
    for (const t of a.targets) {
      if (!kinds.has(t.kind) || seen.has(t.svc)) continue;
      seen.add(t.svc);
      serviceApis.set(t.svc, [...(serviceApis.get(t.svc) ?? []), a.id]);
      links.push({ api: a.id, to: `s:${t.svc}`, kind: t.kind });
    }
  }
  const areaOf = (p: string) => view.products[p]?.area?.name ?? "~";
  const products = [...productApis.keys()].sort((x, y) => areaOf(x).localeCompare(areaOf(y), "it") || x.localeCompare(y));
  const pIndex = new Map(products.map((p, i) => [p, i]));
  const first = (a: ApimApi) => (a.products.length ? Math.min(...a.products.map((p) => pIndex.get(p) ?? 1e9)) : 1e9);
  const ordered = [...apis].sort((x, y) => first(x) - first(y) || (x.path ?? "").localeCompare(y.path ?? ""));
  const aIndex = new Map(ordered.map((a, i) => [a.id, i]));
  const centre = (svc: string) => {
    const ids = serviceApis.get(svc) ?? [];
    return ids.reduce((s, id) => s + (aIndex.get(id) ?? 0), 0) / Math.max(ids.length, 1);
  };
  const services = [...serviceApis.keys()].sort((x, y) => centre(x) - centre(y));
  return { products, apis: ordered, services, links };
}

/** Everything connected to a node: its APIs, and their products and services. */
export function related(cols: ApimColumns, id: string | null): Set<string> | null {
  if (!id) return null;
  const out = new Set<string>([id]);
  const apiIds = id.startsWith("a:")
    ? [id.slice(2)]
    : cols.links.filter((l) => l.to === id).map((l) => l.api);
  for (const a of apiIds) {
    out.add(`a:${a}`);
    for (const l of cols.links) if (l.api === a) out.add(l.to);
  }
  return out;
}

export function figures(view: ApimView) {
  const targets = view.apis.flatMap((a) => a.targets);
  const live = targets.filter((t) => t.srcs.includes("live")).length;
  return {
    apis: view.apis.length,
    products: Object.keys(view.products).length,
    services: new Set(targets.map((t) => t.svc)).size,
    liveShare: view.live.available && targets.length ? Math.round((live * 100) / targets.length) : null,
    withDiff: view.apis.filter((a) => a.diff.length > 0).length,
    linked: view.apis.filter((a) => a.components.length > 0).length,
  };
}

export function kindCounts(view: ApimView): [ApimKind, number][] {
  const c = new Map<ApimKind, number>();
  for (const a of view.apis) {
    const ks = new Set(a.targets.map((t) => t.kind));
    if (!ks.size) ks.add("unknown");
    for (const k of ks) c.set(k, (c.get(k) ?? 0) + 1);
  }
  return KINDS.filter((k) => c.has(k)).map((k) => [k, c.get(k) ?? 0]);
}
