import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { SignIn } from "@clerk/react";
import { useAuthProviders } from "@/lib/auth-config";
import { useThemePreference } from "@/lib/theme";

const Login = () => {
  const { clerk } = useAuthProviders();
  const { resolvedTheme } = useThemePreference();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    api<{ google: boolean }>("/api/auth/providers").then((d) => setGoogle(!!d.google)).catch(() => {});
    const e = new URLSearchParams(location.search).get("error");
    if (e === "google_not_configured") setError("Google sign-in is not switched on yet — use email below.");
    if (e === "google_failed") setError("Google sign-in failed — please try again or use email.");
  }, []);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
      await qc.invalidateQueries({ queryKey: ["me"] });
      navigate("/pricing");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally { setBusy(false); }
  };

  return (
    <Layout>
      <Seo title="Sign in — Eplicant" description="Sign in to Eplicant to unlock apply links and founder & HR contacts where available (coming soon for more companies, rolling out in batches)." canonical="https://eplicant.com/login" noindex />
      <div className="container max-w-md py-14">
        <h1 className="text-3xl font-bold text-ink">{mode === "register" ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Use the same email you'll pay with, so your membership unlocks apply links and founder & HR contacts where available (coming soon for more companies, rolling out in batches) instantly.
        </p>
        {clerk ? (
          <div className="mt-7 [&_.cl-card]:shadow-none [&_.cl-card]:border [&_.cl-card]:border-border">
            <SignIn routing="hash" fallbackRedirectUrl="/pricing" signUpFallbackRedirectUrl="/pricing"
              appearance={{ variables: resolvedTheme === "dark"
                ? { colorPrimary: "#F17821", colorBackground: "#142434", colorText: "#eef4fa", colorTextSecondary: "#b9ccdd", colorInputBackground: "#0f1e2e", colorInputText: "#eef4fa", borderRadius: "0.75rem" }
                : { colorPrimary: "#F17821", borderRadius: "0.75rem" } }} />
            <p className="mt-5 text-sm text-muted-foreground">
              Google sign-in included. <Link to="/pricing" className="underline">See pricing</Link>
            </p>
          </div>
        ) : (<>
        {google && (
          <>
            <a href="/api/auth/google"
              className="mt-7 flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-input bg-card px-4 font-semibold">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
              Continue with Google
            </a>
            <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
              <span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}
        <form onSubmit={submit} className={google ? "space-y-4" : "mt-7 space-y-4"}>
          <div>
            <label htmlFor="email" className="text-sm font-semibold">Email</label>
            <input id="email" type="email" required autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-12 w-full rounded-lg border border-input bg-card px-4 text-base" />
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-semibold">Password</label>
            <input id="password" type="password" required minLength={8}
              autoComplete={mode === "register" ? "new-password" : "current-password"} value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-12 w-full rounded-lg border border-input bg-card px-4 text-base" />
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy} className="min-h-12 w-full rounded-full">
            {busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}
          </Button>
        </form>
        <p className="mt-5 text-sm text-muted-foreground">
          {mode === "register" ? "Already have an account? " : "New to Eplicant? "}
          <button type="button" className="font-semibold text-primary underline"
            onClick={() => setMode(mode === "register" ? "login" : "register")}>
            {mode === "register" ? "Sign in" : "Create an account"}
          </button>
          {" · "}<Link to="/pricing" className="underline">See pricing</Link>
        </p>
        </>)}
      </div>
    </Layout>
  );
};

export default Login;
