import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  useAckTlRequirement,
  usePatchTlTestObject,
  useTlTestObjects,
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

  it("loads the traceability cards, one per test object", async () => {
    api.apiClient.mockResolvedValue([]);
    const { wrapper } = setup();
    const { result } = renderHook(() => useTlTraceCards(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.apiClient).toHaveBeenCalledWith(`${B}/traceability`);
  });

  it("does not load a detail without a test object", () => {
    const { wrapper } = setup();
    renderHook(() => useTlTraceDetail(undefined), { wrapper });
    expect(api.apiClient).not.toHaveBeenCalled();
  });

  it("loads the detail of a test object without an environment", async () => {
    api.apiClient.mockResolvedValue({ test_object_id: "t1" });
    const { wrapper } = setup();
    renderHook(() => useTlTraceDetail("t1"), { wrapper });
    await waitFor(() => expect(api.apiClient).toHaveBeenCalledWith(`${B}/traceability/t1`));
  });

  it("loads the test objects a scope can be linked to", async () => {
    api.apiClient.mockResolvedValue([{ id: null, name: "POS", scope_count: 0 }]);
    const { wrapper } = setup();
    const { result } = renderHook(() => useTlTestObjects(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.apiClient).toHaveBeenCalledWith(`${B}/test-objects`);
  });

  it("patches a test object and refreshes the traceability data", async () => {
    api.apiClient.mockResolvedValue({});
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => usePatchTlTestObject(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: "t1", reference_env: "ALL" });
    });
    expect(api.apiClient).toHaveBeenCalledWith(`${B}/test-objects/t1`, {
      method: "PATCH",
      body: JSON.stringify({ reference_env: "ALL" }),
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "trace"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "scopes"] });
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

  it("registers a document on a test object", async () => {
    api.apiClient.mockResolvedValue({ id: "d1" });
    const { wrapper } = setup();
    const { result } = renderHook(() => useAddTlDocument(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ testObjectId: "t1", kind: "brd", url: "https://x/pages/1/B" });
    });
    expect(api.apiClient).toHaveBeenCalledWith(`${B}/test-objects/t1/documents`, {
      method: "POST",
      body: JSON.stringify({ kind: "brd", url: "https://x/pages/1/B", actor_email: "qa@example.com" }),
    });
  });

  it("sends the initiative with a new document and with a sync when given", async () => {
    api.apiClient.mockResolvedValue({});
    const { wrapper } = setup();
    const add = renderHook(() => useAddTlDocument(), { wrapper }).result;
    const sync = renderHook(() => useSyncTlDocument(), { wrapper }).result;
    await act(async () => {
      await add.current.mutateAsync({ testObjectId: "t1", kind: "srs", url: "u", initiative: "PFM-1" });
      await sync.current.mutateAsync({ documentId: "d1", initiative: "PFM-1" });
    });
    expect(api.apiClient.mock.calls[0][1].body).toBe(
      JSON.stringify({ kind: "srs", url: "u", actor_email: "qa@example.com", initiative: "PFM-1" }),
    );
    expect(api.apiClient.mock.calls[1][1].body).toBe(
      JSON.stringify({ actor_email: "qa@example.com", initiative: "PFM-1" }),
    );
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
        testObjectId: "t1",
        data: { kind: "brd", code: "P-1_BRD_01", title: "T", importance: "must" },
      });
      await link.current.mutateAsync({ id: "r1", ids: ["r2"] });
      await waive.current.mutateAsync({ id: "r1", testable: false, reason: "NF" });
      await ack.current.mutateAsync({ id: "r1" });
      await del.current.mutateAsync({ id: "r1" });
    });
    const calls = api.apiClient.mock.calls.map(([url, init]) => [url, init?.method]);
    expect(calls).toEqual([
      [`${B}/test-objects/t1/requirements`, "POST"],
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

  it("loads the synchronisations of a test object", async () => {
    api.apiClient.mockResolvedValue([]);
    const { wrapper } = setup();
    renderHook(() => useTlSyncs("t1"), { wrapper });
    await waitFor(() => expect(api.apiClient).toHaveBeenCalledWith(`${B}/test-objects/t1/syncs`));
  });

  it("refreshes the traceability data when a scope is created", async () => {
    api.apiClient.mockResolvedValue({});
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useCreateTlScope(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ code: "POS", name: "POS", test_object: "POS" });
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "trace"] });
  });

  it("refreshes the traceability data when a scope is linked to a test object", async () => {
    api.apiClient.mockResolvedValue({});
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useUpdateTlScope(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: "s1", test_object: "POS" });
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tl", "trace"] });
  });
});
