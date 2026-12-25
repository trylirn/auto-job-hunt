import { useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { useMe } from "@/hooks/useMembership";
import { api } from "@/lib/api";

const LABEL: Record<string, string> = { owner: "Owner access", pass: "7-day pass", month: "Monthly membership", quarter: "3-month membership" };
const GUMROAD_LIBRARY = "https://gumroad.com/library";

const Account = () => {
  const { data: me, isLoading } = useMe();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const expiry = me?.current_period_end?.slice(0, 10);
  const manageUrl = me?.manage_url || GUMROAD_LIBRARY;

  const unsubscribe = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await api<{ cancelled: boolean; manage_url: string }>("/api/membership/cancel", { method: "POST" });
      if (r.cancelled) setMsg(`Unsubscribed. You keep full access until ${expiry}.`);
      else window.open(r.manage_url || manageUrl, "_blank", "noopener");
    } catch { window.open(manageUrl, "_blank", "noopener"); }
    finally { setBusy(false); }
  };

  const manageLink = (
    <a href={manageUrl} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-12 items-center justify-center rounded-full border border-input px-6 py-3 font-semibold hover:border-primary/60">
      Manage on Gumroad
    </a>
  );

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
          <div className="mt-4 rounded-3xl border border-border bg-muted/60 p-7">
            <p className="text-sm text-muted-foreground">{me.email}</p>
            {me.member ? (
              <>
                <h2 className="mt-2 text-xl font-bold">{LABEL[me.plan || ""] || "Membership"} — active</h2>
                <p className="mt-2 text-muted-foreground">
                  {me.owner_access
                    ? <>Permanent full access — apply links and founder & HR contacts where available (coming soon for more companies, rolling out in batches) are unlocked.</>
                    : me.plan === "pass"
                    ? <>Your pass runs until <strong>{expiry}</strong>. It does not auto-renew — subscribe monthly or buy another $6 pass when it ends.</>
                    : <>Full access until <strong>{expiry}</strong>, then it renews automatically unless you unsubscribe.</>}
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-2 text-xl font-bold">No active membership</h2>
                <p className="mt-2 text-muted-foreground">{expiry ? `Your last membership ended ${expiry}. ` : ""}Searching is free; membership unlocks apply links and founder & HR contacts where available (coming soon for more companies, rolling out in batches).</p>
              </>
            )}

            {/* Always visible, whatever the account state, so nobody has
                to hunt for how to cancel. */}
            <div id="unsubscribe" className="mt-8 scroll-mt-24 border-t border-border pt-6">
              <h3 className="text-lg font-bold">Subscription &amp; unsubscribe</h3>
              {me.can_unsubscribe ? (
                <>
                  <p className="mt-2 text-muted-foreground">
                    Unsubscribe to stop the next renewal. You keep full access until <strong>{expiry}</strong> —
                    no refund for the current period.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button onClick={unsubscribe} disabled={busy}
                      className="inline-flex min-h-12 items-center justify-center rounded-full border border-destructive/50 px-6 py-3 font-semibold text-destructive hover:border-destructive disabled:opacity-60">
                      {busy ? "Please wait…" : "Unsubscribe"}
                    </button>
                    {manageLink}
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground">
                    Billing is handled by Gumroad. If the button opens Gumroad: sign in with {me.email},
                    open <strong>Eplicant Membership</strong> in your Library, choose <strong>Manage membership</strong>,
                    then <strong>Cancel membership</strong>. You can also use the “Subscription settings” link in your Gumroad receipt email.
                  </p>
                </>
              ) : me.owner_access ? (
                <>
                  <p className="mt-2 text-muted-foreground">
                    <strong>Owner access — no subscription.</strong> This account is never charged and does not
                    renew, so there is nothing to unsubscribe from. If you made a test purchase on Gumroad,
                    cancel that test subscription in your Gumroad Library:
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button disabled aria-disabled="true"
                      className="inline-flex min-h-12 cursor-not-allowed items-center justify-center rounded-full border border-border px-6 py-3 font-semibold text-muted-foreground">
                      Unsubscribe — not applicable
                    </button>
                    {manageLink}
                  </div>
                </>
              ) : me.member && me.plan === "pass" ? (
                <>
                  <p className="mt-2 text-muted-foreground">
                    Your 7-day pass is a one-time payment and does not auto-renew, so there is nothing to
                    unsubscribe from. It simply ends on <strong>{expiry}</strong>.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button disabled aria-disabled="true"
                      className="inline-flex min-h-12 cursor-not-allowed items-center justify-center rounded-full border border-border px-6 py-3 font-semibold text-muted-foreground">
                      Unsubscribe — not applicable
                    </button>
                    {manageLink}
                    <Link to="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#F17821] px-6 py-3 font-semibold text-white">Subscribe</Link>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-2 text-muted-foreground">
                    No active subscription on {me.email}, so there is nothing to unsubscribe from.
                    Subscribe to unlock apply links and founder & HR contacts where available (coming soon for more companies, rolling out in batches) — you can unsubscribe here any time.
                    If you subscribed with a different email, manage that subscription on Gumroad.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link to="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#F17821] px-6 py-3 font-semibold text-white">Subscribe</Link>
                    {manageLink}
                  </div>
                </>
              )}
            </div>
            {msg && <p role="status" className="mt-5 rounded-lg bg-orange-50 px-4 py-3 text-sm text-orange-700">{msg}</p>}
          </div>
        )}
      </div>
    </Layout>
  );
};
export default Account;
