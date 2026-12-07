import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useRefreshApplication, useRefreshProduct, useReleaseSyncStatus } from "@/hooks/useReleaseStatus";
import type { ApplicationRow, ReleaseStatus, SyncStatus } from "@/types/release-status";

const api = vi.hoisted(() => ({ apiClient: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: api.apiClient }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { email: "me@x.it" } } }) }));

const SYNC_KEY = ["release-status", "sync-status"];

function sync(overrides: Partial<SyncStatus> = {}): SyncStatus {
  return {
    status: "OK",
    trigger: "SCHEDULED",
    requested_by: null,
    queued_at: null,
    started_at: null,
    finished_at: "2026-11-16T10:00:00Z",
    last_success_at: "2026-11-16T10:00:00Z",
    applications_checked: 1,
    reads_failed: 0,
    errors: [],
    in_progress: false,
    ...overrides,
  };
}

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, invalidate, wrapper };
}

function refetchInterval(queryClient: QueryClient): unknown {
  const query = queryClient.getQueryCache().find({ queryKey: SYNC_KEY });
  const option = (query?.options as { refetchInterval?: unknown } | undefined)?.refetchInterval;
  return typeof option === "function" ? option(query) : option;
}

describe("useReleaseSyncStatus", () => {
  beforeEach(() => api.apiClient.mockReset());

  it("polls every 3 s only while the sync is in progress", async () => {
    api.apiClient.mockResolvedValue(sync({ status: "RUNNING", in_progress: true, finished_at: null }));
    const { queryClient, wrapper } = setup();
    const { result } = renderHook(() => useReleaseSyncStatus(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(refetchInterval(queryClient)).toBe(3000);
  });

  it("polls in the background every 60 s when idle or stale", async () => {
    api.apiClient.mockResolvedValue(sync({ status: "RUNNING", in_progress: false, finished_at: null }));
    const { queryClient, wrapper } = setup();
    const { result } = renderHook(() => useReleaseSyncStatus(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(refetchInterval(queryClient)).toBe(60_000);
  });

  it("refreshes status, summary and the open detail when finished_at changes", async () => {
    const onFinished = vi.fn();
    api.apiClient.mockResolvedValue(sync());
    const { queryClient, invalidate, wrapper } = setup();
    const { result } = renderHook(() => useReleaseSyncStatus({ onFinished }), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(invalidate).not.toHaveBeenCalled();
    expect(onFinished).not.toHaveBeenCalled();

    // A new sync starts: finished_at is cleared, nothing is refreshed yet.
    queryClient.setQueryData(SYNC_KEY, sync({ status: "QUEUED", in_progress: true, finished_at: null }));
    await waitFor(() => expect(result.current.data?.status).toBe("QUEUED"));
    expect(invalidate).not.toHaveBeenCalled();

    // The sync finished (the running state may never have been observed).
    queryClient.setQueryData(SYNC_KEY, sync({ finished_at: "2026-11-16T10:15:00Z" }));
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["release-status", "status"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["release-status", "summary"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["release-status", "application"] });
  });
});

function row(id: string, version: string): ApplicationRow {
  return {
    id,
    name: id,
    product_id: "p1",
    product_key: id,
    repository: `repo-${id}`,
    pipeline_url: null,
    runtime: "AKS",
    ci: "GHA",
    kind: "backend",
    test_object: null,
    ea_node_id: null,
    version_source: "AUTO",
    hidden: false,
    repo: null,
    envs: {
      DEV: {
        version,
        read_status: "OK",
        error_detail: null,
        checked_at: "2026-12-07T10:00:00Z",
        last_ok_at: null,
        version_since: null,
        drift: "EQUAL",
        tests: [],
      },
      UAT: null,
      PROD: null,
    },
    flags: [],
    stack: null,
  };
}

const STATUS_KEY = ["release-status", "status"];

function status(): ReleaseStatus {
  return {
    sync: null,
    areas: [
      {
        area: "CORE",
        products: [{ id: "p1", name: "P1", applications: [row("a1", "1.0.0"), row("a2", "1.0.0")] }],
      },
    ],
  };
}

function devVersion(queryClient: QueryClient, id: string): string | null | undefined {
  const data = queryClient.getQueryData<ReleaseStatus>(STATUS_KEY);
  const app = data?.areas.flatMap((a) => a.products).flatMap((p) => p.applications).find((a) => a.id === id);
  return app?.envs.DEV?.version;
}

describe("refresh mutations", () => {
  beforeEach(() => api.apiClient.mockReset());

  it("refreshes one application and puts the returned row in the status cache", async () => {
    api.apiClient.mockResolvedValue([row("a1", "1.1.0")]);
    const { queryClient, invalidate, wrapper } = setup();
    queryClient.setQueryData(STATUS_KEY, status());
    const { result } = renderHook(() => useRefreshApplication(), { wrapper });

    result.current.mutate("a1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.apiClient).toHaveBeenCalledWith("/api/v1/releases/applications/a1/refresh", {
      method: "POST",
      body: JSON.stringify({ user: "me@x.it" }),
    });
    expect(devVersion(queryClient, "a1")).toBe("1.1.0");
    expect(devVersion(queryClient, "a2")).toBe("1.0.0");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["release-status", "summary"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["release-status", "application", "a1"] });
  });

  it("does not let a status fetch started before the refresh overwrite the refreshed row", async () => {
    api.apiClient.mockResolvedValue([row("a1", "1.1.0")]);
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(STATUS_KEY, status());
    let resolveOld: (value: ReleaseStatus) => void = () => {};
    const stale = queryClient.prefetchQuery({
      queryKey: STATUS_KEY,
      queryFn: () => new Promise<ReleaseStatus>((resolve) => (resolveOld = resolve)),
    });
    const { result } = renderHook(() => useRefreshApplication(), { wrapper });

    result.current.mutate("a1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    resolveOld(status());
    await stale;

    expect(devVersion(queryClient, "a1")).toBe("1.1.0");
  });

  it("refreshes one product through its endpoint", async () => {
    api.apiClient.mockResolvedValue([row("a1", "2.0.0"), row("a2", "2.0.0")]);
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(STATUS_KEY, status());
    const { result } = renderHook(() => useRefreshProduct(), { wrapper });

    result.current.mutate("p1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.apiClient.mock.calls[0][0]).toBe("/api/v1/releases/products/p1/refresh");
    expect(devVersion(queryClient, "a2")).toBe("2.0.0");
  });
});
