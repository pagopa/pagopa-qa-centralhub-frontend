/** APIM map of the EA Map (backend: docs/ea-map/DESIGN-apim.md). */

export type ApimEnv = "dev" | "uat" | "prod";
export type ApimSource = "terraform" | "helm" | "live";
export type ApimKind =
  | "aks"
  | "appservice"
  | "function"
  | "storage"
  | "containerapp"
  | "azure"
  | "named-value"
  | "mock"
  | "apim"
  | "external"
  | "ip"
  | "unknown";

export interface ApimRef {
  id: string;
  name: string;
}

export interface ApimTarget {
  url: string | null;
  raw: string | null;
  kind: ApimKind;
  src: "policy" | "service_url" | "backend-id" | "mock";
  scope: "api" | "operation";
  op: string | null;
  svc: string;
  srcs: ApimSource[];
  nv: string[] | null;
  via?: string | null;
}

export interface ApimLiveApi {
  path: string | null;
  ver: string | null;
  rev: string | null;
  title: string | null;
  sub: boolean | null;
  ops: number;
  serviceUrl: string | null;
}

export interface ApimApi {
  id: string;
  name: string;
  title: string | null;
  path: string | null;
  ver: string | null;
  products: string[];
  domain: string | null;
  folder: string | null;
  repo: string | null;
  file: string | null;
  policies: string[];
  flags: string[];
  side: string[];
  sub: string | boolean | null;
  targets: ApimTarget[];
  srcs: ApimSource[];
  diff: string[];
  live: ApimLiveApi | null;
  components: string[];
  contributors?: string[];
  area: ApimRef | null;
  area_source: "component" | "folder" | null;
  product: ApimRef | null;
}

export interface ApimProduct {
  title: string | null;
  domain?: string | null;
  repo?: string | null;
  file?: string | null;
  published?: string | boolean | null;
  sub?: string | boolean | null;
  state?: string | null;
  external?: boolean;
  srcs: ApimSource[];
  diff: string[];
  area: ApimRef | null;
}

export interface ApimService {
  kind: ApimKind;
  label: string;
  host?: string | null;
  cluster?: string | null;
  path1?: string | null;
  repo?: string | null;
  chart?: string | null;
  ns?: string | null;
  image?: string | null;
  tag?: string | null;
  values?: string | null;
  ingress?: string | null;
  verified?: boolean;
  rtype?: string | null;
  nv?: string;
  srcs: ApimSource[];
  diff: string[];
  node_id: string | null;
}

export interface ApimRun {
  id: string;
  kind: "code" | "live";
  trigger: "beat" | "manual";
  triggered_by: string | null;
  started_at: string;
  finished_at: string | null;
  status: "running" | "success" | "partial" | "failed";
  stats: Record<string, unknown>;
  error: string | null;
}

export interface ApimNamedValue {
  name: string;
  secret: boolean;
  missing: boolean;
  value: string | null;
}

export interface ApimView {
  apis: ApimApi[];
  products: Record<string, ApimProduct>;
  services: Record<string, ApimService>;
  live: {
    available: boolean;
    apim: string | null;
    named_values: ApimNamedValue[];
    backends: { id: string; url: string | null }[];
  };
  meta: {
    env: ApimEnv;
    code_updated_at: string | null;
    code_commit: string | null;
    repos: number;
    live_updated_at: string | null;
    live_enabled: boolean;
    runs: { code: ApimRun | null; live: ApimRun | null };
  };
}

export interface ApimComponentApi {
  env: ApimEnv;
  id: string;
  title: string | null;
  path: string | null;
  ver: string | null;
  products: string[];
  srcs: ApimSource[];
  diff: string[];
  defined_here: boolean;
}
