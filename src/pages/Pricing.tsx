import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, FileSearch, Link2, Loader2, Lock, Users, X } from "lucide-react";
import { FREE_FEATURES, MEMBER_BENEFITS } from "@/lib/memberBenefits";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta } from "@/lib/seo";
import { useMe, usePlans, type Me } from "@/hooks/useMembership";
import { api } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";
import {
  isGumroadOrderComplete,
  loadGumroadScript,
  membershipActivated,
  overlayCheckoutUrl,
  PAID_RETURN_PATH,
  type MembershipSnapshot,
} from "@/lib/gumroad";

const BENEFIT_ICONS = { "apply-links": Link2, "founder-contacts": Users, "resume-checks": FileSearch } as const;
const PLANS = [
  { key: "pass", label: "Resume check pass", price: "$6", per: "one-time", blurb: "2 AI resume checks are free with a free account. After that, one $6 payment gives unlimited AI resume checks for 30 days. Jobs, descriptions, apply links and contacts are free for everyone — no membership.", cta: "Get unlimited resume checks — $6", featured: true, note: "One-time payment in USD via Gumroad. Does not renew." },
];

export const LockCta = ({ what = "apply link", className = "" }: { what?: string; className?: string }) => (
  <Link to="/pricing" onClick={() => trackEvent("lock_cta_click", { what })}
    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#FF6B35] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#ff8557] ${className}`}>
    <Lock className="h-4 w-4" aria-hidden="true" /> Unlock the {what}
  </Link>
);

// Gumroad has no post-purchase redirect back to us, so after a checkout
// click we poll /api/auth/me until the Gumroad ping grants membership,
// then land the buyer on /pricing?paid=1. The pending checkout survives
// a full-page trip to Gumroad via sessionStorage, and the receipt's
// return link (/pricing?paid=1) starts the same polling on arrival.
const PENDING_KEY = "eplicant-gumroad-checkout";
const POLL_MS = 4000;
const POLL_TIMEOUT_MS = 15 * 60 * 1000;

interface PendingCheckout extends MembershipSnapshot { at: number; plan: string }

const readPending = (): PendingCheckout | null => {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PendingCheckout;
    return Date.now() - p.at < POLL_TIMEOUT_MS ? p : null;
  } catch { return null; }
};

const Pricing = () => {
  const { data: me } = useMe();
  const { data } = usePlans();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const paidReturn = searchParams.get("paid") === "1";
  const [pending, setPending] = useState<PendingCheckout | null>(() => readPending());
  const [timedOut, setTimedOut] = useState(false);
  const doneRef = useRef(false);

  // Overlay checkout: gumroad.js turns plain Gumroad product links into
  // an in-page modal. Loaded only on this page.
  useEffect(() => { loadGumroadScript(); }, []);

  const startCheckout = (plan: string) => {
    if (!me) return;
    const p: PendingCheckout = {
      at: Date.now(), plan,
      member: !!me.member, current_period_end: me.current_period_end ?? null,
    };
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch { /* private mode */ }
    doneRef.current = false;
    setTimedOut(false);
    setPending(p);
  };

  // Success polling: runs while a checkout is pending or the buyer has
  // just returned via /pricing?paid=1, until membership activates.
  useEffect(() => {
    if (!pending && !paidReturn) return;
    if (doneRef.current) return;
    const baseline: MembershipSnapshot | null = pending
      ?? { member: false, current_period_end: null };
    let stopped = false;

    const succeed = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      try { sessionStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
      setPending(null);
      queryClient.invalidateQueries({ queryKey: ["me"] });
      if (!paidReturn) navigate(PAID_RETURN_PATH, { replace: true });
    };

    const check = async () => {
      try {
        const fresh = await api<Me>("/api/auth/me");
        if (!stopped && membershipActivated(baseline, fresh)) {
          queryClient.setQueryData(["me"], fresh);
          succeed();
        }
      } catch { /* signed out or transient — keep polling until timeout */ }
    };

    check();
    const interval = window.setInterval(check, POLL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    // Defensive: older Gumroad overlays posted gumroad_order_complete to
    // the parent page. Current gumroad.js does not, but if it ever does,
    // check immediately instead of waiting for the next poll tick.
    const onMessage = (e: MessageEvent) => {
      if (isGumroadOrderComplete(e.origin, e.data)) check();
    };
    window.addEventListener("message", onMessage);
    const timeout = window.setTimeout(() => {
      if (!doneRef.current) setTimedOut(true);
    }, POLL_TIMEOUT_MS);

    return () => {
      stopped = true;
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("message", onMessage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, paidReturn]);

  // Overlay URL (no wanted=true) with the signed-in email prefilled so
  // the ping grants membership to this account.
  const checkoutUrl = (plan: string) =>
    overlayCheckoutUrl(data?.plans?.[plan]?.checkout_url, me?.email);

  const meta = buildMeta({
    title: "Pricing — Jobs Free for Everyone, $6 Resume Checks, Employer Listings",
    description: "Every job, full description, apply link and HR/founder contact on Eplicant is free for everyone. AI resume checks: 2 free, then a one-time $6 pass for unlimited checks for 30 days. Employers: featured job $25, company listing $49, event $25.",
    path: "/pricing",
  });
  const confirming = (pending || paidReturn) && !me?.member && !timedOut;
  return (
    <Layout>
      <Seo {...meta} />
      <section className="bg-background text-foreground">
        <div className="container py-14 md:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#F17821]">Pricing</p>
          <h1 className="mt-4 max-w-3xl font-sans font-extrabold tracking-tight text-[clamp(2rem,4vw,3.2rem)] leading-[1.05]">
            Jobs are free for everyone. Pay only for extra resume checks or employer listings.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Full job descriptions, direct apply links and founder & HR contacts where available are free for everyone — no membership, no account needed to apply. The only job-seeker charge is AI resume checks beyond the 2 free ones: a one-time $6 pass for unlimited checks for 30 days.
          </p>
          {paidReturn && me?.member && (
            <p className="mt-5 flex max-w-xl items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700" role="status">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              Payment confirmed — your resume-check pass is active{me.current_period_end ? ` until ${me.current_period_end.slice(0, 10)}` : ""}. Unlimited AI resume checks are unlocked for 30 days. Jobs and apply links were already free.
            </p>
          )}
          {confirming && (
            <p className="mt-5 flex max-w-xl items-center gap-2 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-700" role="status">
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
              Confirming your payment with Gumroad — this page updates automatically once your pass activates. Keep this tab open.
            </p>
          )}
          {timedOut && !me?.member && (
            <p className="mt-5 max-w-xl rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-700" role="status">
              Still confirming. If you paid with a different email than your Eplicant account, sign in with that email — the pass is granted to the checkout email. Otherwise refresh this page in a minute.
            </p>
          )}
          {me?.member && !paidReturn && (
            <p className="mt-5 inline-block rounded-full bg-orange-50 px-4 py-2 text-sm text-orange-700">
              {me.owner_access
                ? "Owner access — permanent full access, no subscription needed. Checkout below still works for testing payments."
                : <>Your resume-check pass is active{me.current_period_end ? ` until ${me.current_period_end.slice(0, 10)}` : ""} — <Link className="font-semibold underline" to="/resume-check">unlimited AI resume checks</Link> are unlocked. Jobs and apply links are free for everyone.</>}
            </p>
          )}
          <h2 className="mt-12 text-2xl font-extrabold tracking-tight">Free for every job seeker</h2>
          <div className="mt-5 grid max-w-5xl gap-5 md:grid-cols-3">
            {MEMBER_BENEFITS.map((b) => {
              const Icon = BENEFIT_ICONS[b.key];
              return (
                <article key={b.key} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                  <span className="inline-flex rounded-2xl bg-orange-50 p-3 text-[#F17821]"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                  <h3 className="mt-4 font-bold">{b.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{b.detail}</p>
                  <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-orange-700"><Lock className="h-3.5 w-3.5" aria-hidden="true" /> {b.key === "resume-checks" ? "2 free, then $6 one-time" : "Free for everyone"}</p>
                </article>
              );
            })}
          </div>
          <div className="mt-8 max-w-5xl overflow-x-auto rounded-3xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead><tr className="bg-muted/60"><th className="p-4 font-semibold">Feature</th><th className="p-4 font-semibold">Free</th><th className="p-4 font-semibold">With $6 resume pass</th></tr></thead>
              <tbody>
                {FREE_FEATURES.map((f) => (
                  <tr key={f} className="border-t border-border"><td className="p-4">{f}</td>
                    <td className="p-4"><Check className="h-4 w-4 text-green-700" aria-label="Included free" /></td>
                    <td className="p-4"><Check className="h-4 w-4 text-green-700" aria-label="Included" /></td></tr>
                ))}
                {MEMBER_BENEFITS.map((b) => (
                  <tr key={b.key} className="border-t border-border"><td className="p-4 font-medium">{b.title}</td>
                    <td className="p-4">{b.key === "resume-checks"
                      ? <span className="text-sm text-muted-foreground">2 free checks</span>
                      : <Check className="h-4 w-4 text-green-700" aria-label="Included free" />}</td>
                    <td className="p-4"><Check className="h-4 w-4 text-green-700" aria-label="Included" /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-10 grid max-w-5xl gap-5 md:grid-cols-3">
            {PLANS.map((p) => {
              const enabled = !!data?.plans?.[p.key]?.checkout_url && (p.key === "pass" || !!data?.enabled);
              return (
                <article key={p.key}
                  className={`flex flex-col rounded-3xl border bg-muted/60 shadow-sm p-7 ${p.featured ? "border-[#F17821]" : "border-border"}`}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-medium">{p.label}</h2>
                    {p.featured && <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">Popular</span>}
                  </div>
                  <p className="mt-6"><span className="text-5xl font-extrabold">{p.price}</span>
                    <span className="ml-2 text-muted-foreground">{p.per}</span></p>
                  <p className="mt-4 text-muted-foreground">{p.blurb}</p>
                  <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-2">
                    <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F17821]" aria-hidden="true" />Unlimited AI resume checks for 30 days</li>
                    <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F17821]" aria-hidden="true" />Jobs, apply links and contacts stay free for everyone</li>
                  </ul>
                  {enabled ? (
                      <a href={checkoutUrl(p.key) || "/login"}
                        onClick={() => { trackEvent("checkout_click", { plan: p.key, signed_in: me ? "yes" : "no" }); startCheckout(p.key); }}
                        className={`mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 font-semibold ${p.featured ? "bg-[#F17821] text-white hover:bg-orange-600" : "border border-input hover:border-primary/60"}`}>
                        {p.cta}
                      </a>
                  ) : (
                    <span className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full border border-dashed border-input bg-muted px-6 py-3 font-semibold text-muted-foreground cursor-not-allowed" aria-disabled="true">
                      Checkout not open yet
                    </span>
                  )}
                  <p className="mt-4 text-sm text-muted-foreground">{p.note || "Billed in USD via Gumroad. Cancel any time."}</p>
                </article>
              );
            })}
          </div>
          <div className="mt-12 grid max-w-5xl gap-5 md:grid-cols-3">
            {[
              { title: "Featured job — $25", body: "Pin a job at the top for 30 days, fully visible to everyone.", href: "/submit", cta: "Feature a job" },
              { title: "Company listing — $49", body: "Featured company profile for 30 days.", href: "/submit", cta: "List your company" },
              { title: "Event listing — $25", body: "Pin a remote-work event on /events for 30 days.", href: "/events", cta: "List an event" },
            ].map((c) => (
              <article key={c.title} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <h2 className="font-bold">{c.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{c.body}</p>
                <Link className="mt-4 inline-flex min-h-11 items-center font-semibold text-[#F17821] hover:underline" to={c.href}>{c.cta}</Link>
              </article>
            ))}
          </div>
          <div className="mt-12 max-w-5xl rounded-3xl border border-border bg-card p-6">
            <h2 className="text-xl font-extrabold tracking-tight">Not sure Eplicant is the right board?</h2>
            <p className="mt-2 text-muted-foreground">Eplicant is a global fully remote job board for job seekers on every continent that labels every role by who can apply — worldwide, a named region, or named countries — with free search, full descriptions, apply links and founder/HR contacts where available for everyone.</p>
            <p className="mt-2 text-muted-foreground">Applying on Eplicant is free; comparisons with other boards:</p>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
              <li><Link className="inline-flex min-h-11 items-center font-medium text-[#F17821] hover:underline" to="/answers">Is Eplicant legit? Eligibility answers</Link></li>
              <li><Link className="inline-flex min-h-11 items-center font-medium text-[#F17821] hover:underline" to="/alternatives">Alternatives compared</Link></li>
              <li><Link className="inline-flex min-h-11 items-center font-medium text-[#F17821] hover:underline" to="/vs/remotive">vs Remotive</Link></li>
              <li><Link className="inline-flex min-h-11 items-center font-medium text-[#F17821] hover:underline" to="/vs/remoteok">vs Remote OK</Link></li>
              <li><Link className="inline-flex min-h-11 items-center font-medium text-[#F17821] hover:underline" to="/vs/we-work-remotely">vs We Work Remotely</Link></li>
              <li><Link className="inline-flex min-h-11 items-center font-medium text-[#F17821] hover:underline" to="/vs/wellfound">vs Wellfound</Link></li>
            </ul>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">
            {!me
              ? <>No account needed to buy the resume pass — it is granted to your checkout email. After paying, <Link className="underline" to="/login">sign in with that same email</Link> and unlimited resume checks unlock for 30 days.</>
              : "Checkout opens here via Gumroad in USD. Your resume-check pass activates on this account as soon as payment confirms, and this page brings you back automatically."}
          </p>
        </div>
      </section>
    </Layout>
  );
};

export default Pricing;
