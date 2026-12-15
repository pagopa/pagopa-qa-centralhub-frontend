import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type { PbtnSnapshot } from "@/types/pagopa-numbers";

const KEY = ["pagopa-in-numeri"] as const;

export function usePagopaNumbers() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => apiClient<PbtnSnapshot>("/api/v1/pagopa-in-numeri"),
    // the files change once a day; the backend caches them too
    staleTime: 5 * 60_000,
  });
}

export function useRefreshPagopaNumbers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient<PbtnSnapshot>("/api/v1/pagopa-in-numeri/refresh", { method: "POST" }),
    onSuccess: (data) => qc.setQueryData(KEY, data),
  });
}
