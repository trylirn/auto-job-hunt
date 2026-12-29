import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { api } from "@/lib/api";

// Owner-only trigger for POST /api/admin/enrich-emails (Monid/findpeople,
// hard cap 30 calls/day server-side). The server enforces owner access;
// this page only sends the one authorised batch and shows counts.
export default function AdminEnrich() {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string>("");
  const run = async () => {
    if (running) return;
    setRunning(true);
    setResult("Running… calls are paced, this can take several minutes. Do not click again.");
    try {
      // One lookup per request with 21s pacing (provider 3/min; a single
      // 30-lookup request 524s at the edge). Stop on cap/rate-limit/error
      // with uncertain outcome — never blindly retry a lookup.
      const agg: any = { calls: 0, found: 0, verified: 0, stored: 0, results: [] };
      for (let i = 0; i < 30; i++) {
        const d: any = await api("/api/admin/enrich-emails", {
          method: "POST",
          body: JSON.stringify({ limit: 1 }),
        });
        agg.calls += d.calls || 0; agg.found += d.found || 0;
        agg.verified += d.verified || 0; agg.stored += d.stored || 0;
        agg.used_today = d.used_today; agg.cap = d.cap; agg.note = d.note || null;
        for (const r of d.results || []) agg.results.push({
          company: r.company, name: r.name, found: !!r.found,
          email_label: r.email_label || null, error: r.error || null,
        });
        setResult(JSON.stringify(agg, null, 1));
        if (!d.calls || (d.used_today ?? 0) >= (d.cap ?? 30)) break;
        if ((d.results || []).some((r: any) => r.error === "rate_limited")) break;
        if (i < 29) await new Promise((r) => setTimeout(r, 21000));
      }
    } catch (e: any) {
      setResult(`Error: ${e?.message || e}`);
    } finally {
      setRunning(false);
    }
  };
  const runTreg = async (tregLimit = 10, resetAttempts = tregLimit === 5) => {
    if (running) return;
    setRunning(true);
    setResult(`Running Treg Free test: ${tregLimit} HR + ${tregLimit} founder companies (free :free endpoints, $0)…`);
    const agg: any = {};
    try {
      // One company per request: a 5-company sequential batch can
      // exceed edge/Worker time limits and lose all results to a
      // bare 500. Partial progress stays visible on any error.
      for (const role of ["hr", "founder"]) {
        const a: any = { role, calls: { search: 0, email: 0, verify: 0 },
          stored: 0, verified: 0, spent_usd: 0, results: [] };
        agg[role] = a;
        for (let i = 0; i < tregLimit; i++) {
          // Pace single-company requests: back-to-back calls pile D1
          // writes into its 10s resource window (2026-12-28 overload).
          if (agg.hr.results.length + (agg.founder?.results.length || 0) > 0)
            await new Promise((r) => setTimeout(r, 6000));
          const call = () => api("/api/admin/enrich-treg", {
            method: "POST",
            body: JSON.stringify({ role, limit: 1,
              reset_attempts: resetAttempts && role === "hr" && i === 0 }),
          });
          let d: any;
          try { d = await call(); } catch (e: any) {
            // Retry once when failure was pre-Treg-call (parse/schema/
            // ledger: no quota consumed) or D1 overload (attempt not
            // stored; server ledger caps calls, 2026-12-29 store_results).
            const msg = String(e?.message || "");
            if (!/failed at (parse|schema|reset_attempts|ledger_read)/.test(msg)
              && !/overloaded|too many resources/i.test(msg)) throw e;
            await new Promise((r) => setTimeout(r, /overloaded/i.test(msg) ? 15000 : 8000));
            d = await call();
          }
          for (const ep of ["search", "email", "verify"])
            a.calls[ep] += d.calls?.[ep] || 0;
          a.stored += d.stored || 0; a.verified += d.verified || 0;
          a.spent_usd += d.spent_usd || 0;
          a.used_today = d.used_today; a.cap_per_endpoint = d.cap_per_endpoint;
          a.note = d.note || null;
          for (const r of d.results || []) a.results.push(r);
          setResult(JSON.stringify(agg, null, 1));
          if (d.note || !(d.results || []).length) break;
          // System error (e.g. Treg HTTP 422): attempt is not burned
          // server-side, so stop instead of retrying the same company.
          if ((d.results || []).some((r: any) =>
            (r.people || []).some((x: any) => /HTTP [45]\d\d/.test(x.error || "")))) break;
        }
      }
    } catch (e: any) {
      agg.error = String(e?.message || e);
      setResult(JSON.stringify(agg, null, 1));
    } finally {
      setRunning(false);
    }
  };
  return (
    <main style={{ maxWidth: 720, margin: "40px auto", padding: 16 }}>
      <Helmet><title>Admin — email enrichment</title><meta name="robots" content="noindex,nofollow" /></Helmet>
      <h1>HR email enrichment (owner only)</h1>
      <p>Runs one Monid/findpeople batch of up to 30 lookups (daily free cap enforced server-side).</p>
      <button onClick={run} disabled={running} style={{ padding: "10px 18px", fontSize: 16 }}>
        {running ? "Running…" : "Run 30 email lookups"}
      </button>
      <p style={{ marginTop: 24 }}>Treg Free (existing key, $0): 30 calls/day per People endpoint shared across HR and founder, 900/month each. Daily batch = 15 HR + 15 founder companies (max pace inside the shared caps).</p>
      <button onClick={() => runTreg(15, false)} disabled={running} style={{ padding: "10px 18px", fontSize: 16 }}>
        {running ? "Running…" : "Run Treg Free daily (15 HR + 15 founder)"}
      </button>
      <button onClick={() => runTreg(10)} disabled={running} style={{ padding: "10px 18px", fontSize: 16, marginLeft: 12 }}>
        {running ? "Running…" : "Run Treg Free test (10 HR + 10 founder)"}
      </button>
      <button onClick={() => runTreg(5)} disabled={running} style={{ padding: "10px 18px", fontSize: 16, marginLeft: 12 }}>
        {running ? "Running…" : "Retest Treg Free fix (5 HR + 5 founder, resets failed attempts)"}
      </button>
      <button onClick={() => runTreg(2, false)} disabled={running} style={{ padding: "10px 18px", fontSize: 16, marginLeft: 12 }}>
        {running ? "Running…" : "Retest small-company targeting (2 HR + 2 founder, fits remaining quota)"}
      </button>
      {result && <pre style={{ whiteSpace: "pre-wrap", marginTop: 16 }}>{result}</pre>}
    </main>
  );
}
