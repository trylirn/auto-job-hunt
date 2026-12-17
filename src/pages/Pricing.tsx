import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta } from "@/lib/seo";
import { useEffect, useState } from "react";
import { useMe, usePlans } from "@/hooks/useMembership";
import { api } from "@/lib/api";

const PLANS = [
  { key: "week", label: "1 week", price: "$6", per: "/ week", blurb: "A focused week of applications.", cta: "Choose 1 week" },
  { key: "month", label: "1 month", price: "$20", per: "/ month", blurb: "Our most popular length for a full search.", cta: "Choose 1 month", featured: true },
  { key: "quarter", label: "3 months", price: "$40", per: "/ 3 months", blurb: "Best value if your search may take a while.", cta: "Choose 3 months" },
];

export const LockCta = ({ what = "apply link" }: { what?: string }) => (
  <Link to="/pricing"
    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#FF6B35] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#ff8557]">
    <Lock className="h-4 w-4" aria-hidden="true" /> Unlock the {what}
  </Link>
);

const Pricing = () => {
  const { data: me } = useMe();
  const { data } = usePlans();
  const [busy, setBusy] = useState<string | null>(null);
  // Returning from Paystack: verify server-side (webhook is the backstop).
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("reference");
    if (ref) api(`/api/paystack/verify?reference=${encodeURIComponent(ref)}`)
      .then(() => window.location.replace("/pricing")).catch(() => {});
  }, []);
  const [error, setError] = useState("");
  const checkout = async (plan: string) => {
    if (!me) { window.location.href = "/login"; return; }
    setBusy(plan); setError("");
    try {
      const out = await api<{ authorization_url: string }>("/api/checkout/membership",
        { method: "POST", body: JSON.stringify({ plan }) });
      window.location.href = out.authorization_url;
    } catch (e) { setError(e instanceof Error ? e.message : "Checkout failed"); setBusy(null); }
  };
  const meta = buildMeta({
    title: "Pricing — Apply Links and Founder Contacts",
    description: "Searching Eplicant is free. Members get every apply link and founder contact, from $6 a week.",
    path: "/pricing",
  });
  return (
    <Layout>
      <Seo {...meta} />
      <section className="bg-white text-slate-900">
        <div className="container py-14 md:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#F17821]">Pricing</p>
          <h1 className="mt-4 max-w-3xl font-sans font-extrabold tracking-tight text-[clamp(2rem,4vw,3.2rem)] leading-[1.05]">
            Unlock apply links and founder contacts
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-600">
            Browse and search Eplicant free. Membership opens the direct application link on every listing and shows founder email and LinkedIn details on company pages.
          </p>
          {me?.member && (
            <p className="mt-5 inline-block rounded-full bg-orange-50 px-4 py-2 text-sm text-orange-800">
              You're a member{me.current_period_end ? ` until ${me.current_period_end.slice(0, 10)}` : ""} — apply links and founder contacts are unlocked.
            </p>
          )}
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PLANS.map((p) => {
              const enabled = !!data?.enabled;
              return (
                <article key={p.key}
                  className={`flex flex-col rounded-3xl border bg-slate-50 shadow-sm p-7 ${p.featured ? "border-[#F17821]" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-medium">{p.label}</h2>
                    {p.featured && <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">Popular</span>}
                  </div>
                  <p className="mt-6"><span className="text-5xl font-extrabold">{p.price}</span>
                    <span className="ml-2 text-slate-600">{p.per}</span></p>
                  <p className="mt-4 flex-1 text-slate-600">{p.blurb}</p>
                  {enabled ? (
                    <button type="button" disabled={busy === p.key} onClick={() => checkout(p.key)}
                      className={`mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 font-semibold disabled:opacity-60 ${p.featured ? "bg-[#F17821] text-white hover:bg-orange-600" : "border border-slate-300 hover:border-slate-500"}`}>
                      {busy === p.key ? "Opening checkout…" : p.cta}
                    </button>
                  ) : (
                    <span className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-100 px-6 py-3 font-semibold text-slate-500 cursor-not-allowed" aria-disabled="true">
                      Checkout not open yet
                    </span>
                  )}
                  <p className="mt-4 text-sm text-slate-500">Cancel any time.{data?.plans?.[p.key]?.charge?.currency === "NGN" &&
                    <> Charged in naira: ₦{(data.plans[p.key].charge!.amount / 100).toLocaleString()}.</>}</p>
                </article>
              );
            })}
          </div>
          {error && <p className="mt-6 text-sm font-medium text-red-700" role="alert">{error}</p>}
          <p className="mt-8 text-sm text-slate-500">
            {!me
              ? <>Use the same email at checkout and on Eplicant — <Link className="underline" to="/login">sign in or create an account</Link> first so your membership unlocks instantly.</>
              : "Checkout is handled by Paystack. Your membership activates on this account as soon as payment confirms."}
          </p>
        </div>
      </section>
    </Layout>
  );
};

export default Pricing;
