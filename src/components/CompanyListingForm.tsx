import { useState } from "react";
import { Briefcase, Rocket } from "lucide-react";
import { api } from "@/lib/api";
import { usePlans } from "@/hooks/useMembership";

/** Featured company/product listing: $49 via Gumroad, top of board 30 days. */
export function CompanyListingForm() {
  const { data: plans } = usePlans();
  const [kind, setKind] = useState<"hiring" | "product">("hiring");
  const [form, setForm] = useState({ name: "", website_url: "", target_url: "", tagline: "", email: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enabled = plans?.listings?.company?.enabled ?? plans?.sponsored_enabled;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    const withHttps = (v: string) => v.startsWith("http") ? v : `https://${v}`;
    try {
      const out = await api<{ checkout_url: string }>("/api/checkout/sponsored", {
        method: "POST",
        body: JSON.stringify({ kind, ...form, website_url: withHttps(form.website_url),
          target_url: form.target_url ? withHttps(form.target_url) : "" }),
      });
      window.location.href = out.checkout_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed"); setBusy(false);
    }
  };
  const input = "h-12 w-full rounded-xl border border-input bg-card px-4 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const label = "mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground";
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-2" role="tablist" aria-label="Listing type">
        {([["hiring", Briefcase, "Hiring"], ["product", Rocket, "Product"]] as const).map(([k, Icon, text]) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition ${kind === k ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}>
            <Icon className="h-4 w-4" /> {text}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label className={label} htmlFor="sp-name">{kind === "hiring" ? "Company name" : "Product name"}</label>
            <input id="sp-name" required maxLength={80} value={form.name} onChange={set("name")} className={input} placeholder={kind === "hiring" ? "Acme" : "Acme AI"} /></div>
          <div><label className={label} htmlFor="sp-web">Website</label>
            <input id="sp-web" required value={form.website_url} onChange={set("website_url")} className={input} placeholder="acme.com" inputMode="url" /></div>
        </div>
        <div><label className={label} htmlFor="sp-target">{kind === "hiring" ? "Where people apply (optional)" : "Product link (optional)"}</label>
          <input id="sp-target" value={form.target_url} onChange={set("target_url")} className={input}
            placeholder={kind === "hiring" ? "acme.com/careers" : "acme.ai/pricing"} inputMode="url" /></div>
        <div><label className={label} htmlFor="sp-tag">Short description (optional)</label>
          <input id="sp-tag" maxLength={140} value={form.tagline} onChange={set("tagline")} className={input}
            placeholder={kind === "hiring" ? "Hiring engineers, remote" : "AI that writes your cover letters"} /></div>
        <div>
          <p className={`${label}`}>Live preview</p>
          <div className="flex items-center gap-4 rounded-2xl border border-[#F17821]/50 bg-orange-50/60 p-4" aria-label="Preview">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white font-bold text-[#F17821]">
              {(form.name || "Y").slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-ink">{form.name || (kind === "hiring" ? "Your company" : "Your product")}</span>
              <span className="block truncate text-sm text-ink-2">{form.tagline || (kind === "hiring" ? "Hiring remotely" : "The tool your team needs")}</span>
            </span>
            <span className="shrink-0 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
              {kind === "hiring" ? "Apply" : "Visit"} ↗
            </span>
          </div>
        </div>
        <div><label className={label} htmlFor="sp-email">Your email (receipt only)</label>
          <input id="sp-email" required type="email" value={form.email} onChange={set("email")} className={input} placeholder="you@acme.com" /></div>
        {error && <p className="text-sm font-medium text-red-700" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !enabled}
          className="inline-flex min-h-14 w-full items-center justify-center rounded-full bg-[#F17821] px-6 text-base font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? "Opening Gumroad checkout…" : enabled ? "Checkout · $49 for 30 days" : "Checkout not open yet"}
        </button>
        <p className="text-center text-sm text-muted-foreground">
          One payment via Gumroad. No automatic renewal. Your featured card publishes automatically once payment confirms.
        </p>
      </form>
    </div>
  );
}
