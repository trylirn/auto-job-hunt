import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const Login = () => {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
      <Seo title="Sign in — Eplicant" description="Sign in to Eplicant to unlock apply links and founder contacts." canonical="https://eplicant.com/login" noindex />
      <div className="container max-w-md py-14">
        <h1 className="text-3xl font-bold text-ink">{mode === "register" ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Use the same email you'll pay with, so your membership unlocks apply links and founder contacts instantly.
        </p>
        <form onSubmit={submit} className="mt-7 space-y-4">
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
          {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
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
      </div>
    </Layout>
  );
};

export default Login;
