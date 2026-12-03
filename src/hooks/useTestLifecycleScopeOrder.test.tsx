import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useReorderTlScopes } from "@/hooks/useTestLifecycle";
import type { TlScope } from "@/types/test-lifecycle";

const api = vi.hoisted(() => ({ apiClient: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: api.apiClient }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { email: "qa@example.com" } } }),
}));

const SCOPES = [
  { id: "a", position: 0 },
  { id: "b", position: 1 },
] as TlScope[];

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(["tl", "scopes"], SCOPES);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, queryClient };
}

const positions = (qc: QueryClient) =>
  qc.getQueryData<TlScope[]>(["tl", "scopes"])?.map((s) => [s.id, s.position]);

describe("useReorderTlScopes", () => {
  beforeEach(() => {
    api.apiClient.mockReset();
  });

  it("sends the order and moves the cards at once", async () => {
    let resolve: (v: TlScope[]) => void = () => {};
    api.apiClient.mockReturnValue(new Promise<TlScope[]>((r) => (resolve = r)));
    const { wrapper, queryClient } = setup();
    const { result } = renderHook(() => useReorderTlScopes(), { wrapper });
    let done: Promise<unknown> = Promise.resolve();
    await act(async () => {
      done = result.current.mutateAsync(["b", "a"]);
      await Promise.resolve();
    });
    expect(api.apiClient).toHaveBeenCalledWith("/api/v1/test-lifecycle/scopes/order", {
      method: "PUT",
      body: JSON.stringify({ scope_ids: ["b", "a"] }),
    });
    expect(positions(queryClient)).toEqual([["a", 1], ["b", 0]]);
    await act(async () => {
      resolve(SCOPES);
      await done;
    });
  });

  it("puts the cards back when the order is not saved", async () => {
    api.apiClient.mockImplementation(async () => {
      throw new Error("boom");
    });
    const { wrapper, queryClient } = setup();
    const { result } = renderHook(() => useReorderTlScopes(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(["b", "a"])).rejects.toThrow("boom");
    });
    expect(positions(queryClient)).toEqual([["a", 0], ["b", 1]]);
  });
});
