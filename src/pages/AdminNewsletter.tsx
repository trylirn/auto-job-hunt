import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { api } from "@/lib/api";

// Owner-only daily digest controls. Server enforces owner access on
// every endpoint; this page is just buttons so no console/SQL is
// needed to test or resend today's daily email.
export default function AdminNewsletter() {
  const [status, setStatus] = useState<any>(null);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState("");
  const [confirmResend, setConfirmResend] = useState(false);

  const load = async () => {
    try { setStatus(await api("/api/admin/newsletter/status")); }
    catch (e: any) { setResult(`Error: ${e?.message || e} — sign in as the owner first.`); }
  };
  useEffect(() => { load(); }, []);

  const run = async (label: string, path: string, body: any = {}) => {
    if (busy) return;
    setBusy(label); setResult(`${label}…`);
    try {
      const d: any = await api(path, { method: "POST", body: JSON.stringify(body) });
      setResult(JSON.stringify(d, null, 1));
      await load();
    } catch (e: any) { setResult(`Error: ${e?.message || e}`); }
    finally { setBusy(""); setConfirmResend(false); }
  };

  const btn = { padding: "10px 18px", fontSize: 16, marginRight: 12, marginTop: 12 } as const;
  const today = status?.daily_today || {};
  return (
    <main style={{ maxWidth: 760, margin: "40px auto", padding: 16 }}>
      <Helmet><title>Admin — newsletter</title><meta name="robots" content="noindex,nofollow" /></Helmet>
      <h1>Newsletter / daily email (owner only)</h1>
      {status && (
        <div>
          <p>Plunk configured: <b>{String(!!status.plunk_configured)}</b></p>
          <p>Weekly subscribers: <b>{status.subscribed ?? "—"}</b> · Daily opt-ins: <b>{status.daily_opt_ins ?? "—"}</b></p>
          <p>Today ({status.send_date}): sent <b>{today.sent || 0}</b>, failed <b>{today.failed || 0}</b>,
            queued <b>{today.queued_no_provider || 0}</b>, claimed <b>{today.claimed || 0}</b></p>
          <p>Your account ({status.owner_email}): weekly {status.owner?.status || "not subscribed"},
            daily {status.owner?.daily_digest ? "ON" : "OFF"}</p>
        </div>
      )}
      <div>
        <button style={btn} disabled={!!busy}
          onClick={() => run("Sending test to you", "/api/admin/newsletter/daily-send",
            { test_email: status?.owner_email || "nokunato@gmail.com" })}>
          Send daily test to me
        </button>
        {!status?.owner?.daily_digest && (
          <button style={btn} disabled={!!busy}
            onClick={() => run("Enabling daily for you", "/api/admin/newsletter/daily-optin-self")}>
            Enable daily email for me
          </button>
        )}
        {!confirmResend ? (
          <button style={btn} disabled={!!busy} onClick={() => setConfirmResend(true)}>
            Resend today to daily opt-ins
          </button>
        ) : (
          <>
            <button style={btn} disabled={!!busy}
              onClick={() => run("Resending today", "/api/admin/newsletter/daily-send")}>
              Confirm resend (already-sent are skipped)
            </button>
            <button style={btn} disabled={!!busy} onClick={() => setConfirmResend(false)}>Cancel</button>
          </>
        )}
        <button style={btn} disabled={!!busy} onClick={load}>Refresh status</button>
      </div>
      <p style={{ marginTop: 16 }}>Daily sends automatically 13:00 WAT to people who ticked the daily
        checkbox. Weekly subscription alone does not include the daily email.</p>
      {result && <pre style={{ whiteSpace: "pre-wrap", marginTop: 16 }}>{result}</pre>}
    </main>
  );
}
