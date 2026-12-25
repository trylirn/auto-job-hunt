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
  { key: "pass", label: "7-day pass", price: "$6", per: "one-time", blurb: "Full access for 7 days. No auto-renew — when it ends, subscribe monthly or buy another $6 pass.", cta: "Get the 7-day pass", note: "One-time payment in USD via Gumroad. Does not renew." },
  { key: "month", label: "1 month", price: "$20", per: "/ month", blurb: "Our most popular length for a full search.", cta: "Choose 1 month", featured: true },
  { key: "quarter", label: "3 months", price: "$40", per: "/ 3 months", blurb: "Best value if your search may take a while.", cta: "Choose 3 months" },
];

export const LockCta = ({ what = "apply link", className = "" }: { what?: string; className?: string }) => (
  <Link to="/pricing"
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
    title: "Pricing — Apply Links, Founder & HR Contacts (Rolling Out) and Resume Checks",
    description: "Searching Eplicant is free. Members get every apply link, founder & HR contacts where available (coming soon for more companies, rolling out in batches) and unlimited AI resume checks, from a $6 7-day pass.",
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
            Unlock apply links and unlimited AI resume checks — founder & HR contacts rolling out in batches
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Browse and search Eplicant free. Membership opens the direct application link on every listing and includes unlimited AI resume checks against any job description. Founder & HR contacts are available for some companies now and coming soon for more, rolling out in batches — coverage is not complete yet, so please do not buy expecting contacts for every company.
          </p>
          {paidReturn && me?.member && (
            <p className="mt-5 flex max-w-xl items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700" role="status">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              Payment confirmed — you're a member{me.current_period_end ? ` until ${me.current_period_end.slice(0, 10)}` : ""}. Apply links, founder & HR contacts where available (coming soon for more companies, rolling out in batches) and unlimited resume checks are unlocked.
            </p>
          )}
          {confirming && (
            <p className="mt-5 flex max-w-xl items-center gap-2 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-700" role="status">
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
              Confirming your payment with Gumroad — this page updates automatically once your membership activates. Keep this tab open.
            </p>
          )}
          {timedOut && !me?.member && (
            <p className="mt-5 max-w-xl rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-700" role="status">
              Still confirming. If you paid with a different email than your Eplicant account, sign in with that email — membership is granted to the checkout email. Otherwise refresh this page in a minute.
            </p>
          )}
          {me?.member && !paidReturn && (
            <p className="mt-5 inline-block rounded-full bg-orange-50 px-4 py-2 text-sm text-orange-700">
              {me.owner_access
                ? "Owner access — permanent full access, no subscription needed. Checkout below still works for testing payments."
                : <>You're a member{me.current_period_end ? ` until ${me.current_period_end.slice(0, 10)}` : ""} — apply links, founder & HR contacts where available (coming soon for more companies, rolling out in batches) and <Link className="font-semibold underline" to="/resume-check">unlimited AI resume checks</Link> are unlocked.</>}
            </p>
          )}
          <h2 className="mt-12 text-2xl font-extrabold tracking-tight">What membership unlocks</h2>
          <div className="mt-5 grid max-w-5xl gap-5 md:grid-cols-3">
            {MEMBER_BENEFITS.map((b) => {
              const Icon = BENEFIT_ICONS[b.key];
              return (
                <article key={b.key} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                  <span className="inline-flex rounded-2xl bg-orange-50 p-3 text-[#F17821]"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                  <h3 className="mt-4 font-bold">{b.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{b.detail}</p>
                  <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-orange-700"><Lock className="h-3.5 w-3.5" aria-hidden="true" /> {b.key === "founder-contacts" ? "Members only · coming soon for more companies" : "Members only"}</p>
                </article>
              );
            })}
          </div>
          <div className="mt-8 max-w-5xl overflow-x-auto rounded-3xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead><tr className="bg-muted/60"><th className="p-4 font-semibold">Feature</th><th className="p-4 font-semibold">Free</th><th className="p-4 font-semibold">Member</th></tr></thead>
              <tbody>
                {FREE_FEATURES.map((f) => (
                  <tr key={f} className="border-t border-border"><td className="p-4">{f}</td>
                    <td className="p-4"><Check className="h-4 w-4 text-green-700" aria-label="Included free" /></td>
                    <td className="p-4"><Check className="h-4 w-4 text-green-700" aria-label="Included for members" /></td></tr>
                ))}
                {MEMBER_BENEFITS.map((b) => (
                  <tr key={b.key} className="border-t border-border"><td className="p-4 font-medium">{b.title}</td>
                    <td className="p-4"><X className="h-4 w-4 text-muted-foreground" aria-label="Locked on free" /></td>
                    <td className="p-4"><Check className="h-4 w-4 text-green-700" aria-label="Unlocked for members" /></td></tr>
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
                    {MEMBER_BENEFITS.map((b) => (
                      <li key={b.key} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F17821]" aria-hidden="true" />{b.title}</li>
                    ))}
                  </ul>
                  {enabled ? (
                    me ? (
                      <a href={checkoutUrl(p.key) || "/login"}
                        onClick={() => startCheckout(p.key)}
                        className={`mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 font-semibold ${p.featured ? "bg-[#F17821] text-white hover:bg-orange-600" : "border border-input hover:border-primary/60"}`}>
                        {p.cta}
                      </a>
                    ) : (
                      <Link to="/login"
                        className={`mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 font-semibold ${p.featured ? "bg-[#F17821] text-white hover:bg-orange-600" : "border border-input hover:border-primary/60"}`}>
                        {p.cta}
                      </Link>
                    )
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
          <div className="mt-12 max-w-5xl rounded-3xl border border-border bg-card p-6">
            <h2 className="text-xl font-extrabold tracking-tight">Not sure Eplicant is the right board?</h2>
            <p className="mt-2 text-muted-foreground">Eplicant is a fully remote job board that labels every role by who can apply — worldwide, a named region, or named countries — with free search and company profiles, and membership that unlocks apply links, founder and HR contacts where available, and unlimited AI resume checks.</p>
            <p className="mt-2 text-muted-foreground">Some boards let you apply free, and we say so plainly in our comparisons:</p>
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
              ? <>Use the same email at checkout and on Eplicant — <Link className="underline" to="/login">sign in or create an account</Link> first so your membership unlocks instantly.</>
              : "Checkout opens here via Gumroad in USD. Your membership activates on this account as soon as payment confirms, and this page brings you back automatically."}
          </p>
        </div>
      </section>
    </Layout>
  );
};

export default Pricing;
