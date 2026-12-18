import { useSession } from "next-auth/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { useFeatureVisibility } from "@/hooks/useFeatureVisibility";
import type { ApimComponentApi, ApimEnv, ApimRun, ApimView } from "@/types/ea-apim";

export const eaApimQueryKey = ["ea-apim"] as const;
export const EA_APIM_FEATURE = "ea_apim";

/** The APIM map is a separate feature, off by default: tab and section exist only when on. */
export function useEaApimEnabled(): boolean {
  const { data } = useFeatureVisibility();
  return data?.items.find((f) => f.key === EA_APIM_FEATURE)?.enabled === true;
}

export function useEaApim(env: ApimEnv, enabled = true) {
  return useQuery<ApimView>({
    queryKey: [...eaApimQueryKey, "view", env],
    queryFn: () => apiClient(`/api/v1/ea/apim?env=${env}`),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useEaApimComponent(nodeId: string | null, enabled = true) {
  return useQuery<ApimComponentApi[]>({
    queryKey: [...eaApimQueryKey, "component", nodeId],
    queryFn: () => apiClient(`/api/v1/ea/apim/components/${encodeURIComponent(nodeId ?? "")}`),
    enabled: !!nodeId && enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/** Starts an update of the code (GitHub) or of the live configuration (ARM). */
export function useTriggerEaApimSync() {
  const qc = useQueryClient();
  const { data: session } = useSession();
  const actor = session?.user?.email ?? session?.user?.name ?? null;
  return useMutation({
    mutationFn: (kind: "code" | "live") =>
      apiClient<ApimRun>("/api/v1/ea/apim/sync", { method: "POST", body: JSON.stringify({ kind, actor }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: eaApimQueryKey }),
  });
}
