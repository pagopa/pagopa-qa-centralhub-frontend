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

/** One year of a domain written once per year (fatturazione); off while `year` is null. */
export function usePagopaNumbersYear(domain: string, year: number | null) {
  return useQuery({
    queryKey: [...KEY, domain, year],
    queryFn: () =>
      apiClient<PbtnSnapshot>(
        `/api/v1/pagopa-in-numeri/domains/${encodeURIComponent(domain)}?year=${year}`,
      ),
    enabled: year !== null,
    staleTime: 5 * 60_000,
  });
}

export function useRefreshPagopaNumbers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient<PbtnSnapshot>("/api/v1/pagopa-in-numeri/refresh", { method: "POST" }),
    onSuccess: (data) => {
      qc.setQueryData(KEY, data);
      // the backend dropped its per-year copies too: reload the earlier years on next view
      void qc.invalidateQueries({ queryKey: KEY, predicate: (q) => q.queryKey.length > 1 });
    },
  });
}
