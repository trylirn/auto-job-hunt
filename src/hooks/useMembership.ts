import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface Me {
  id: string; email: string; display_name?: string | null; role?: string; avatar_url?: string | null;
  member: boolean; owner_access?: boolean; plan?: string | null; status?: string; current_period_end?: string | null; auto_renews?: boolean; can_unsubscribe?: boolean; manage_url?: string;
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<Me | null> => {
      try { return await api<Me>("/api/auth/me"); } catch { return null; }
    },
    staleTime: 60_000,
  });
}

export function usePlans() {
  return useQuery({
    queryKey: ["membership-plans"],
    queryFn: () => api<{ provider: string; enabled: boolean; plans: Record<string, { usd: number; days: number; checkout_url: string | null }>; sponsored_enabled: boolean; sponsored: { usd: number; days: number; provider?: string }; listings?: Record<string, { usd: number; days: number; enabled: boolean }> }>("/api/membership/plans"),
    staleTime: 300_000,
  });
}
