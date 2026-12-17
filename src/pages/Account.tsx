import { useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { useMe } from "@/hooks/useMembership";
import { api } from "@/lib/api";

const LABEL: Record<string, string> = { owner: "Owner access", pass: "7-day pass", month: "Monthly membership", quarter: "3-month membership" };

const Account = () => {
  const { data: me, isLoading } = useMe();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const expiry = me?.current_period_end?.slice(0, 10);

  const unsubscribe = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await api<{ cancelled: boolean; manage_url: string }>("/api/membership/cancel", { method: "POST" });
      if (r.cancelled) setMsg(`Unsubscribed. You keep full access until ${expiry}.`);
      else window.open(r.manage_url || "https://gumroad.com/library", "_blank", "noopener");
    } catch { window.open(me?.manage_url || "https://gumroad.com/library", "_blank", "noopener"); }
    finally { setBusy(false); }
  };

  return (
    <Layout>
      <Seo title="Profile — Eplicant" description="Manage your Eplicant membership." canonical="https://eplicant.com/profile" noindex />
      <div className="container max-w-2xl py-14">
        <h1 className="text-3xl font-bold text-ink">Profile</h1>
        <h2 id="payments" className="mt-8 scroll-mt-24 text-xl font-bold">Account and billing</h2>
        <p className="mt-1 text-sm text-muted-foreground">Payments &amp; subscription — unsubscribe any time; access runs to the end of the paid period.</p>
        {isLoading ? <p className="mt-6 text-muted-foreground">Loading…</p> : !me ? (
          <p className="mt-6">Please <Link className="font-semibold underline" to="/login">sign in</Link> to see your membership.</p>
        ) : (
          <div className="mt-4 rounded-3xl border border-slate-200 bg-slate-50 p-7">
            <p className="text-sm text-slate-500">{me.email}</p>
            {me.member ? (
              <>
                <h2 className="mt-2 text-xl font-bold">{LABEL[me.plan || ""] || "Membership"} — active</h2>
                <p className="mt-2 text-slate-600">
                  {me.owner_access
                    ? <>Permanent full access — apply links and founder contacts are unlocked. No subscription applies to this account, and there is nothing to unsubscribe from.</>
                    : me.plan === "pass"
                    ? <>Your pass runs until <strong>{expiry}</strong>. It does not auto-renew — subscribe monthly or buy another $6 pass when it ends.</>
                    : <>Full access until <strong>{expiry}</strong>, then it renews automatically unless you unsubscribe. If you unsubscribe, you keep access until {expiry} — no refund for the current period.</>}
                </p>
                {me.can_unsubscribe && (
                  <>
                    <button onClick={unsubscribe} disabled={busy}
                      className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 px-6 py-3 font-semibold hover:border-slate-500 disabled:opacity-60">
                      {busy ? "Please wait…" : "Unsubscribe"}
                    </button>
                    <p className="mt-4 text-sm text-slate-500">
                      Billing is handled by Gumroad. If the button opens Gumroad: sign in with {me.email},
                      open <strong>Eplicant Membership</strong> in your Library, choose <strong>Manage membership</strong>,
                      then <strong>Cancel membership</strong>. You can also use the “Subscription settings” link in your Gumroad receipt email.
                    </p>
                  </>
                )}
              </>
            ) : (
              <>
                <h2 className="mt-2 text-xl font-bold">No active membership</h2>
                <p className="mt-2 text-slate-600">{expiry ? `Your last membership ended ${expiry}. ` : ""}Searching is free; membership unlocks apply links and founder contacts.</p>
                <Link to="/pricing" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-[#F17821] px-6 py-3 font-semibold text-white">See pricing</Link>
              </>
            )}
            {msg && <p role="status" className="mt-5 rounded-lg bg-orange-50 px-4 py-3 text-sm text-orange-800">{msg}</p>}
          </div>
        )}
      </div>
    </Layout>
  );
};
export default Account;
