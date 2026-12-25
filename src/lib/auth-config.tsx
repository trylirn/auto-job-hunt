import { createContext, useContext, useEffect, type ReactNode } from "react";
import { ClerkProvider, useAuth } from "@clerk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { setAuthTokenGetter } from "@/lib/api";
import { useThemePreference } from "@/lib/theme";

export interface AuthProviders {
  clerk: boolean;
  clerk_publishable_key: string | null;
  google: boolean;
  password: boolean;
}

const Ctx = createContext<AuthProviders>({ clerk: false, clerk_publishable_key: null, google: false, password: true });
export const useAuthProviders = () => useContext(Ctx);

const CACHE_KEY = "eplicant-clerk-pk";

/** Attach Clerk session tokens to API calls; refresh /me on sign-in/out. */
function ClerkBridge() {
  const { getToken, userId, isLoaded } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    setAuthTokenGetter(() => getToken());
    return () => setAuthTokenGetter(null);
  }, [getToken]);
  useEffect(() => {
    if (isLoaded) { qc.invalidateQueries({ queryKey: ["me"] }); qc.invalidateQueries({ queryKey: ["companies"] }); qc.invalidateQueries({ queryKey: ["company"] }); qc.invalidateQueries({ queryKey: ["jobs"] }); qc.invalidateQueries({ queryKey: ["job-slug"] }); }
  }, [isLoaded, userId, qc]);
  return null;
}

/**
 * Runtime auth config from /api/auth/providers: Clerk takes over as
 * soon as CLERK_PUBLISHABLE_KEY + CLERK_SECRET_KEY are set on Pages;
 * until then the legacy Google/password auth is the fallback.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useThemePreference();
  const cached = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(CACHE_KEY) : null;
  const { data } = useQuery({
    queryKey: ["auth-providers"],
    queryFn: async (): Promise<AuthProviders> => {
      const r = await fetch("/api/auth/providers");
      const d = await r.json();
      if (d.clerk && d.clerk_publishable_key) sessionStorage.setItem(CACHE_KEY, d.clerk_publishable_key);
      else sessionStorage.removeItem(CACHE_KEY);
      return d;
    },
    staleTime: 300_000,
  });
  const providers: AuthProviders = data
    || { clerk: !!cached, clerk_publishable_key: cached, google: false, password: true };
  const pk = providers.clerk ? providers.clerk_publishable_key : null;
  return (
    <Ctx.Provider value={providers}>
      {pk ? (
        <ClerkProvider publishableKey={pk} afterSignOutUrl="/" appearance={{ variables: resolvedTheme === "dark"
          ? { colorPrimary: "#F17821", colorBackground: "#142434", colorText: "#eef4fa", colorTextSecondary: "#b9ccdd", colorInputBackground: "#0f1e2e", colorInputText: "#eef4fa", borderRadius: "0.75rem" }
          : { colorPrimary: "#F17821", borderRadius: "0.75rem" } }}>
          <ClerkBridge />
          {children}
        </ClerkProvider>
      ) : children}
    </Ctx.Provider>
  );
}
