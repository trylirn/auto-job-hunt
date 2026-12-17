import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta } from "@/lib/seo";
import { useMe, usePlans } from "@/hooks/useMembership";

const PLANS = [
  { key: "week", label: "1 week", price: "$6", per: "/ week", blurb: "For a short job hunt.", cta: "Choose 1 week" },
  { key: "month", label: "1 month", price: "$20", per: "/ month", blurb: "For a real job hunt, start to offer.", cta: "Choose 1 month", featured: true },
  { key: "quarter", label: "3 months", price: "$40", per: "/ 3 months", blurb: "For a longer search, at the lowest price a month.", cta: "Choose 3 months" },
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
  const meta = buildMeta({
    title: "Pricing — Apply Links and Founder Contacts",
    description: "Searching Eplicant is free. Members get every apply link and founder contact, from $6 a week.",
    path: "/pricing",
  });
  return (
    <Layout>
      <Seo {...meta} />
      <section className="bg-[#14100D] text-[#F5EFE8]">
        <div className="container py-14 md:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#FF6B35]">Pricing</p>
          <h1 className="mt-4 max-w-3xl font-serif text-[clamp(2.2rem,5vw,4rem)] leading-[1.05]">
            Apply to every job. <em className="text-[#FF6B35]">From $6 a week.</em>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-[#CFC4B8]">
            Searching is free. Members get every apply link and founder contact.
          </p>
          {me?.member && (
            <p className="mt-5 inline-block rounded-full bg-[#2A211B] px-4 py-2 text-sm text-[#FFB59A]">
              You're a member{me.current_period_end ? ` until ${me.current_period_end.slice(0, 10)}` : ""} — apply links and founder contacts are unlocked.
            </p>
          )}
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PLANS.map((p) => {
              const url = data?.plans?.[p.key]?.checkout_url;
              const href = url ? `${url}${url.includes("?") ? "&" : "?"}${me?.email ? `customer_email=${encodeURIComponent(me.email)}` : ""}` : null;
              return (
                <article key={p.key}
                  className={`flex flex-col rounded-3xl border bg-[#1D1712] p-7 ${p.featured ? "border-[#FF6B35]/70" : "border-white/10"}`}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-medium">{p.label}</h2>
                    {p.featured && <span className="rounded-full bg-[#3A2418] px-3 py-1 text-xs font-semibold text-[#FF8A5C]">Most chosen</span>}
                  </div>
                  <p className="mt-6"><span className="font-serif text-6xl">{p.price}</span>
                    <span className="ml-2 text-[#CFC4B8]">{p.per}</span></p>
                  <p className="mt-4 flex-1 text-[#CFC4B8]">{p.blurb}</p>
                  {href ? (
                    <a href={href}
                      className={`mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 font-semibold ${p.featured ? "bg-[#FF6B35] text-black hover:bg-[#ff8557]" : "border border-white/25 hover:border-white/60"}`}>
                      {p.cta}
                    </a>
                  ) : (
                    <span className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full border border-white/15 px-6 py-3 font-semibold text-[#9C8F82]" aria-disabled="true">
                      Checkout opening soon
                    </span>
                  )}
                  <p className="mt-4 text-sm text-[#9C8F82]">Cancel any time.</p>
                </article>
              );
            })}
          </div>
          <p className="mt-8 text-sm text-[#9C8F82]">
            {!me
              ? <>Use the same email at checkout and on Eplicant — <Link className="underline" to="/login">sign in or create an account</Link> first so your membership unlocks instantly.</>
              : "Checkout is handled by Polar. Your membership activates on this account as soon as payment confirms."}
          </p>
        </div>
      </section>
    </Layout>
  );
};

export default Pricing;
