import { useState } from "react";
import { api } from "@/lib/api";
import { usePlans } from "@/hooks/useMembership";
import { CompanyLogo } from "@/components/CompanyLogo";

/** Featured company/product listing: $49 via Gumroad, top of board 30 days. */
export function CompanyListingForm() {
  const { data: plans } = usePlans();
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
        body: JSON.stringify({ kind: "product", ...form, website_url: withHttps(form.website_url),
          target_url: form.target_url ? withHttps(form.target_url) : "" }),
      });
      if (!out.checkout_url) throw new Error("Checkout could not be opened — you have not been charged. Please try again.");
      window.location.href = out.checkout_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed"); setBusy(false);
    }
  };
  const input = "h-12 w-full rounded-xl border border-input bg-card px-4 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const label = "mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground";
  return (
    <div>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label className={label} htmlFor="sp-name">Company or product name</label>
            <input id="sp-name" required maxLength={80} value={form.name} onChange={set("name")} className={input} placeholder="Acme AI" /></div>
          <div><label className={label} htmlFor="sp-web">Website</label>
            <input id="sp-web" required value={form.website_url} onChange={set("website_url")} className={input} placeholder="acme.com" inputMode="url" />
            <p className="mt-1.5 text-xs text-muted-foreground">No logo upload needed — your card uses this site's favicon.</p></div>
        </div>
        <div><label className={label} htmlFor="sp-target">Product link (optional)</label>
          <input id="sp-target" value={form.target_url} onChange={set("target_url")} className={input}
            placeholder="acme.ai/pricing" inputMode="url" /></div>
        <div><label className={label} htmlFor="sp-tag">Short description (optional)</label>
          <input id="sp-tag" maxLength={140} value={form.tagline} onChange={set("tagline")} className={input}
            placeholder="AI that writes your cover letters" /></div>
        <div>
          <p className={`${label}`}>Live preview</p>
          <div className="flex items-center gap-4 rounded-2xl border border-[#F17821]/50 bg-orange-50/60 p-4" aria-label="Preview">
            <CompanyLogo
              company={form.name.trim() || "Y"}
              website={form.website_url}
              size={44}
              className="h-11 w-11 rounded-xl border-0 bg-white p-1.5 text-sm font-bold text-[#F17821]"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-ink">{form.name || "Your company or product"}</span>
              <span className="block truncate text-sm text-ink-2">{form.tagline || "The tool your team needs"}</span>
            </span>
            <span className="shrink-0 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
              Visit ↗
            </span>
          </div>
        </div>
        <div><label className={label} htmlFor="sp-email">Your email (receipt only)</label>
          <input id="sp-email" required type="email" value={form.email} onChange={set("email")} className={input} placeholder="you@acme.com" /></div>
        {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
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
