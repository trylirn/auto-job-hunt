import { useState } from "react";
import { Briefcase, Rocket } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta } from "@/lib/seo";
import { api } from "@/lib/api";
import { usePlans } from "@/hooks/useMembership";

/** No-login sponsored listing: fill the form, pay $45 via Paystack,
 *  the card publishes at the top of the job board for 30 days. */
const Sponsored = () => {
  const { data: plans } = usePlans();
  const [kind, setKind] = useState<"hiring" | "product">("hiring");
  const [form, setForm] = useState({ name: "", website_url: "", target_url: "", tagline: "", email: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const meta = buildMeta({
    title: "List Your Company — Sponsored Card",
    description: "Put your company or product at the top of Eplicant's remote job board for 30 days.",
    path: "/sponsored",
    noindex: true, // checkout not live yet; see routes.ts
  });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const charge = plans?.sponsored?.charge;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const out = await api<{ authorization_url: string }>("/api/checkout/sponsored", {
        method: "POST",
        body: JSON.stringify({ kind, ...form, website_url: form.website_url.startsWith("http") ? form.website_url : `https://${form.website_url}`,
          target_url: form.target_url ? (form.target_url.startsWith("http") ? form.target_url : `https://${form.target_url}`) : "" }),
      });
      window.location.href = out.authorization_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed"); setBusy(false);
    }
  };
  const input = "h-12 w-full rounded-xl border border-input bg-card px-4 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const label = "mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground";
  return (
    <Layout>
      <Seo {...meta} />
      <section className="container max-w-2xl py-12 md:py-16">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#F17821]">Sponsored</p>
        <h1 className="mt-4 text-[clamp(1.9rem,4vw,2.8rem)] font-extrabold leading-tight tracking-tight text-ink">
          List your company at the top of the board
        </h1>
        <p className="mt-4 text-lg text-ink-2">
          Hiring, or selling a product remote teams use? Your card sits above the job
          list for 30 days. No account needed — fill this in, pay, and it publishes
          as soon as payment confirms.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-2" role="tablist" aria-label="Listing type">
          {([["hiring", Briefcase, "We are hiring"], ["product", Rocket, "A product or SaaS"]] as const).map(([k, Icon, text]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition ${kind === k ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}>
              <Icon className="h-4 w-4" /> {text}
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-[#F17821]/50 bg-orange-50/60 p-4" aria-label="Preview">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white font-bold text-[#F17821]">
            {(form.name || "Y").slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold text-ink">{form.name || (kind === "hiring" ? "Your company" : "Your product")}</span>
            <span className="block truncate text-sm text-ink-2">{form.tagline || (kind === "hiring" ? "Hiring remotely" : "The tool your team needs")}</span>
          </span>
          <span className="shrink-0 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
            {kind === "hiring" ? "Apply" : "Visit"}
          </span>
        </div>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <div><label className={label} htmlFor="sp-name">{kind === "hiring" ? "Company name" : "Product name"}</label>
            <input id="sp-name" required maxLength={80} value={form.name} onChange={set("name")} className={input} placeholder={kind === "hiring" ? "Acme" : "Acme AI"} /></div>
          <div><label className={label} htmlFor="sp-web">Website</label>
            <input id="sp-web" required value={form.website_url} onChange={set("website_url")} className={input} placeholder="acme.com" inputMode="url" /></div>
          <div><label className={label} htmlFor="sp-target">{kind === "hiring" ? "Where people apply (optional)" : "Page to open (optional)"}</label>
            <input id="sp-target" value={form.target_url} onChange={set("target_url")} className={input}
              placeholder={kind === "hiring" ? "acme.com/careers" : "acme.ai/pricing"} inputMode="url" /></div>
          <div><label className={label} htmlFor="sp-tag">One line (optional)</label>
            <input id="sp-tag" maxLength={140} value={form.tagline} onChange={set("tagline")} className={input}
              placeholder={kind === "hiring" ? "Hiring engineers, remote" : "AI that writes your cover letters"} /></div>
          <div><label className={label} htmlFor="sp-email">Your email (receipt only)</label>
            <input id="sp-email" required type="email" value={form.email} onChange={set("email")} className={input} placeholder="you@acme.com" /></div>
          {error && <p className="text-sm font-medium text-red-700" role="alert">{error}</p>}
          <button type="submit" disabled={busy || !plans?.sponsored_enabled}
            className="inline-flex min-h-14 w-full items-center justify-center rounded-full bg-[#F17821] px-6 text-base font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? "Opening checkout…" : plans?.sponsored_enabled
              ? `Pay $45 for 30 days${charge?.currency === "NGN" ? ` (₦${(charge.amount / 100).toLocaleString()})` : ""}`
              : "Checkout not open yet"}
          </button>
          <p className="text-sm text-muted-foreground">
            Payment by Paystack. Your card publishes automatically once payment confirms and runs for 30 days.
          </p>
        </form>
      </section>
    </Layout>
  );
};

export default Sponsored;
