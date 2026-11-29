import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  useAckTlRequirement,
  useAddTlDocument,
  useCreateTlRequirement,
  useDeleteTlRequirement,
  useSetTlRequirementLinks,
  useSyncTlDocument,
  useTlTraceCards,
  useTlSyncs,
  useTlTraceDetail,
  useUpdateTlScope,
  useCreateTlScope,
  useWaiveTlRequirement,
} from "@/hooks/useTestLifecycle";

const api = vi.hoisted(() => ({ apiClient: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: api.apiClient }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { email: "qa@example.com" } } }),
}));

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidate };
}

const B = "/api/v1/test-lifecycle";

describe("traceability hooks", () => {
  beforeEach(() => api.apiClient.mockReset());

  it("loads the initiative cards, with the environment when given", async () => {
    api.apiClient.mockResolvedValue([]);
    const { wrapper } = setup();
    const { result } = renderHook(() => useTlTraceCards("UAT"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.apiClient).toHaveBeenCalledWith(`${B}/traceability?env=UAT`);
  });

  it("loads the cards without a query string by default", async () => {
    api.apiClient.mockResolvedValue([]);
    const { wrapper } = setup();
    renderHook(() => useTlTraceCards(), { wrapper });
    await waitFor(() => expect(api.apiClient).toHaveBeenCalledWith(`${B}/traceability`));
  });

  it("does not load a detail without a scope", () => {
    const { wrapper } = setup();
    renderHook(() => useTlTraceDetail(undefined), { wrapper });
    expect(api.apiClient).not.toHaveBeenCalled();
  });

  it("loads the detail of a scope", async () => {
    api.apiClient.mockResolvedValue({ scope_id: "s1" });
    const { wrapper } = setup();
    renderHook(() => useTlTraceDetail("s1", "PROD"), { wrapper });
    await waitFor(() =>
      expect(api.apiClient).toHaveBeenCalledWith(`${B}/traceability/s1?env=PROD`),
    );
  });

  it("syncs a document as the signed-in user and refreshes the traceability data", async () => {
    api.apiClient.mockResolvedValue({ id: "sync1" });
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useSyncTlDocument(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ documentId: "d1" });
    });
    expect(api.apiClient).toHaveBeenCalledWith(`${B}/documents/d1/sync`, {
      method: "POST",
      body: JSON.stringify({ actor_email: "qa@example.com" }),
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "trace"] });
  });

  it("registers a document on a scope", async () => {
    api.apiClient.mockResolvedValue({ id: "d1" });
    const { wrapper } = setup();
    const { result } = renderHook(() => useAddTlDocument(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ scopeId: "s1", kind: "brd", url: "https://x/pages/1/B" });
    });
    expect(api.apiClient).toHaveBeenCalledWith(`${B}/scopes/s1/documents`, {
      method: "POST",
      body: JSON.stringify({ kind: "brd", url: "https://x/pages/1/B", actor_email: "qa@example.com" }),
    });
  });

  it("creates, links, waives, acknowledges and deletes requirements", async () => {
    api.apiClient.mockResolvedValue({});
    const { wrapper, invalidate } = setup();
    const create = renderHook(() => useCreateTlRequirement(), { wrapper }).result;
    const link = renderHook(() => useSetTlRequirementLinks(), { wrapper }).result;
    const waive = renderHook(() => useWaiveTlRequirement(), { wrapper }).result;
    const ack = renderHook(() => useAckTlRequirement(), { wrapper }).result;
    const del = renderHook(() => useDeleteTlRequirement(), { wrapper }).result;
    await act(async () => {
      await create.current.mutateAsync({
        scopeId: "s1",
        data: { kind: "brd", code: "P-1_BRD_01", title: "T", importance: "must" },
      });
      await link.current.mutateAsync({ id: "r1", ids: ["r2"] });
      await waive.current.mutateAsync({ id: "r1", testable: false, reason: "NF" });
      await ack.current.mutateAsync({ id: "r1" });
      await del.current.mutateAsync({ id: "r1" });
    });
    const calls = api.apiClient.mock.calls.map(([url, init]) => [url, init?.method]);
    expect(calls).toEqual([
      [`${B}/scopes/s1/requirements`, "POST"],
      [`${B}/requirements/r1/links`, "PUT"],
      [`${B}/requirements/r1/waive`, "PUT"],
      [`${B}/requirements/r1/acknowledge`, "POST"],
      [`${B}/requirements/r1`, "DELETE"],
    ]);
    expect(api.apiClient.mock.calls[1][1].body).toBe(JSON.stringify({ ids: ["r2"] }));
    expect(api.apiClient.mock.calls[2][1].body).toBe(
      JSON.stringify({ testable: false, reason: "NF" }),
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "trace"] });
  });

  it("keeps showing the previous detail while another environment loads", async () => {
    let release: (v: unknown) => void = () => {};
    api.apiClient.mockResolvedValueOnce({ scope_id: "s1", env: "UAT" });
    const { wrapper } = setup();
    const { result, rerender } = renderHook(({ env }) => useTlTraceDetail("s1", env), {
      wrapper,
      initialProps: { env: "UAT" },
    });
    await waitFor(() => expect(result.current.data).toEqual({ scope_id: "s1", env: "UAT" }));
    api.apiClient.mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
    rerender({ env: "PROD" });
    await waitFor(() => expect(api.apiClient).toHaveBeenLastCalledWith(`${B}/traceability/s1?env=PROD`));
    expect(result.current.data).toEqual({ scope_id: "s1", env: "UAT" });
    expect(result.current.isLoading).toBe(false);
    release({ scope_id: "s1", env: "PROD" });
    await waitFor(() => expect(result.current.data).toEqual({ scope_id: "s1", env: "PROD" }));
  });

  it("loads the synchronisations of a scope", async () => {
    api.apiClient.mockResolvedValue([]);
    const { wrapper } = setup();
    renderHook(() => useTlSyncs("s1"), { wrapper });
    await waitFor(() => expect(api.apiClient).toHaveBeenCalledWith(`${B}/scopes/s1/syncs`));
  });

  it("refreshes the traceability data when a scope is created", async () => {
    api.apiClient.mockResolvedValue({});
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useCreateTlScope(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ code: "POS", name: "POS", requirement_prefix: "PFM-1" });
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "trace"] });
  });

  it("refreshes the traceability data when a scope gets a prefix", async () => {
    api.apiClient.mockResolvedValue({});
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useUpdateTlScope(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: "s1", requirement_prefix: "PFM-1" });
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "trace"] });
  });
});
