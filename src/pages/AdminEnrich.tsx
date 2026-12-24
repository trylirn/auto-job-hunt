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
      const d: any = await api("/api/admin/enrich-emails", {
        method: "POST",
        body: JSON.stringify({ limit: 30 }),
      });
      setResult(JSON.stringify({
        ok: d.ok, calls: d.calls, used_today: d.used_today, cap: d.cap,
        found: d.found, verified: d.verified, stored: d.stored, note: d.note || null,
        results: (d.results || []).map((r: any) => ({
          company: r.company, name: r.name, found: !!r.found,
          email_label: r.email_label || null, error: r.error || null,
        })),
      }, null, 1));
    } catch (e: any) {
      setResult(`Error: ${e?.message || e}`);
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
      {result && <pre style={{ whiteSpace: "pre-wrap", marginTop: 16 }}>{result}</pre>}
    </main>
  );
}
