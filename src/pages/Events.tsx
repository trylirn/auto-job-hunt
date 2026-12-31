import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { StaticPageSeo } from "@/components/Seo";
import { EventCard, useCommunityEvents } from "@/components/EventCards";
import { api } from "@/lib/api";
import {
  EVENT_CATEGORIES, RemoteEvent, TICKET_COSTS, US_STATES, dateLabel, eventMonth,
  featuredEvents, filterEvents, formatLabel, locationLabel, mergeEvents, monthLabel,
  eventPath, ticketCostOf,
} from "@/data/events";

const inputCls = "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-ink";
const labelCls = "mb-1 block text-sm font-semibold text-ink";

async function fileToResizedDataUrl(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Image must be JPG, PNG or WebP.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Image must be under 8 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url;
    });
    const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally { URL.revokeObjectURL(url); }
}

function SubmitEventForm() {
  const [form, setForm] = useState({
    title: "", organizer: "", category: "Virtual career fair", format: "virtual",
    start_date: "", end_date: "", venue: "", city: "", state: "", country: "",
    url: "", description: "", audience: "", contact_name: "", contact_email: "", ticket_cost: "",
    image_url: "", confirm: false,
  });
  const [imageData, setImageData] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ id: string; message: string; checkout_url?: string | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));
  const isUS = /^(united states|usa|us)$/i.test(form.country.trim());

  const onFile = async (file?: File) => {
    if (!file) return;
    setError("");
    try { setImageData(await fileToResizedDataUrl(file)); }
    catch (e: any) { setError(e?.message || "Could not read that image."); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const d: any = await api("/api/events/submit", {
        method: "POST",
        body: JSON.stringify({ ...form, end_date: form.end_date || form.start_date,
          image_data_url: imageData || undefined }),
      });
      setDone(d);
    } catch (err: any) { setError(err?.message || "Submission failed. Try again."); }
    finally { setBusy(false); }
  };

  if (done) return (
    <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6 dark:border-emerald-800 dark:bg-emerald-950/40" role="status">
      <h3 className="text-lg font-bold text-ink">Event submitted — reference {done.id}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{done.message}</p>
      {done.checkout_url && (
        <a href={done.checkout_url} target="_blank" rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground">
          Pay $25 listing fee on Gumroad — goes live automatically
        </a>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h3 className="text-xl font-bold text-ink">Submit your event</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Listing your event costs $25 via Gumroad — there is no free listing and no approval
        wait. Submit, pay, and your event goes live automatically, pinned at the top of this
        page and always visible (filters never hide it) for 30 days. Until payment confirms,
        your submission is not listed anywhere public.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className={labelCls} htmlFor="ev-title">Event title *</label>
          <input id="ev-title" required className={inputCls} value={form.title} onChange={(e) => set("title", e.target.value)} /></div>
        <div><label className={labelCls} htmlFor="ev-org">Organiser *</label>
          <input id="ev-org" required className={inputCls} value={form.organizer} onChange={(e) => set("organizer", e.target.value)} /></div>
        <div><label className={labelCls} htmlFor="ev-cat">Category *</label>
          <select id="ev-cat" className={inputCls} value={form.category} onChange={(e) => set("category", e.target.value)}>
            {EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div><label className={labelCls} htmlFor="ev-format">Format *</label>
          <select id="ev-format" className={inputCls} value={form.format} onChange={(e) => set("format", e.target.value)}>
            <option value="virtual">Virtual</option><option value="physical">Physical</option><option value="hybrid">Hybrid</option>
          </select></div>
        <div><label className={labelCls} htmlFor="ev-cost">Ticket cost to attend *</label>
          <select id="ev-cost" required className={inputCls} value={form.ticket_cost} onChange={(e) => set("ticket_cost", e.target.value)}>
            <option value="">Choose…</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="unknown">Not stated yet</option>
          </select>
          <p className="mt-1 text-xs text-muted-foreground">What attendees pay the organiser — separate from Eplicant's $25 listing fee. Pick "Not stated yet" rather than guessing; it shows as "Ticket cost not stated".</p></div>
        <div><label className={labelCls} htmlFor="ev-url">Official event URL *</label>
          <input id="ev-url" required type="url" placeholder="https://…" className={inputCls} value={form.url} onChange={(e) => set("url", e.target.value)} /></div>
        <div><label className={labelCls} htmlFor="ev-start">Start date *</label>
          <input id="ev-start" required type="date" className={inputCls} value={form.start_date} onChange={(e) => set("start_date", e.target.value)} /></div>
        <div><label className={labelCls} htmlFor="ev-end">End date</label>
          <input id="ev-end" type="date" className={inputCls} value={form.end_date} onChange={(e) => set("end_date", e.target.value)} /></div>
        {form.format !== "virtual" && (<>
          <div><label className={labelCls} htmlFor="ev-venue">Venue</label>
            <input id="ev-venue" className={inputCls} value={form.venue} onChange={(e) => set("venue", e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="ev-city">City *</label>
            <input id="ev-city" required className={inputCls} value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="ev-country">Country *</label>
            <input id="ev-country" required placeholder="e.g. United States" className={inputCls} value={form.country} onChange={(e) => set("country", e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="ev-state">State / region{isUS ? " *" : ""}</label>
            {isUS ? (
              <select id="ev-state" required className={inputCls} value={form.state} onChange={(e) => set("state", e.target.value)}>
                <option value="">Choose state…</option>
                {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            ) : (
              <input id="ev-state" className={inputCls} value={form.state} onChange={(e) => set("state", e.target.value)} />
            )}</div>
        </>)}
        <div className="sm:col-span-2"><label className={labelCls} htmlFor="ev-desc">Description *</label>
          <textarea id="ev-desc" required minLength={30} rows={4} className={inputCls + " py-2"}
            value={form.description} onChange={(e) => set("description", e.target.value)}
            placeholder="Who is it for, what happens, and who can attend?" /></div>
        <div><label className={labelCls} htmlFor="ev-aud">Who can attend</label>
          <input id="ev-aud" className={inputCls} value={form.audience} onChange={(e) => set("audience", e.target.value)} /></div>
        <div><label className={labelCls} htmlFor="ev-imgurl">Image URL</label>
          <input id="ev-imgurl" type="url" placeholder="https://…" className={inputCls} value={form.image_url} onChange={(e) => set("image_url", e.target.value)} /></div>
        <div>
          <span className={labelCls}>Or upload an image</span>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            aria-label="Upload event image" onChange={(e) => onFile(e.target.files?.[0])} />
          <button type="button" onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-11 items-center rounded-lg border border-border bg-background px-4 text-sm font-semibold text-ink hover:bg-muted/60">
            Upload image
          </button>
          {(imageData || form.image_url) && (
            <img src={imageData || form.image_url} alt="Event image preview"
              className="mt-3 aspect-[16/10] w-56 rounded-lg object-cover" />
          )}
          <p className="mt-1 text-xs text-muted-foreground">JPG, PNG or WebP. An uploaded image is used instead of the URL.</p>
        </div>
        <div><label className={labelCls} htmlFor="ev-cname">Your name *</label>
          <input id="ev-cname" required className={inputCls} value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} /></div>
        <div><label className={labelCls} htmlFor="ev-cemail">Your email *</label>
          <input id="ev-cemail" required type="email" className={inputCls} value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} /></div>
      </div>
      <p className="mt-5 rounded-lg bg-muted/60 px-4 py-3 text-sm text-ink-2">
        <strong>How it works:</strong> submit → pay $25 on Gumroad → your event is live
        automatically, pinned at the top of this page for 30 days. No approval step.
        If you do not pay, nothing is published.
      </p>
      <label className="mt-3 flex items-start gap-2.5 text-sm text-ink-2">
        <input type="checkbox" required className="mt-1 h-4 w-4" checked={form.confirm} onChange={(e) => set("confirm", e.target.checked)} />
        <span>The details are accurate and I have the right to use the image I supplied. *</span>
      </label>
      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert">{error}</p>}
      <button type="submit" disabled={busy}
        className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-60">
        {busy ? "Submitting…" : "Submit event & pay $25 to list it"}
      </button>
    </form>
  );
}

export default function Events() {
  const community = useCommunityEvents();
  const all = useMemo(() => mergeEvents(community), [community]);
  const featured = featuredEvents(all);
  const [month, setMonth] = useState(""); const [location, setLocation] = useState("");
  const [format, setFormat] = useState(""); const [category, setCategory] = useState("");
  const [cost, setCost] = useState("");
  const [search, setSearch] = useState("");
  const months = useMemo(() => [...new Set(all.map(eventMonth))], [all]);
  const locations = useMemo(() => ["Virtual", ...new Set(all.filter((e) => e.format !== "virtual")
    .map((e) => locationLabel(e)))].sort((a, b) => a === "Virtual" ? -1 : a.localeCompare(b)), [all]);
  const shown = filterEvents(all.filter((e) => !e.featured),
    { month, location, format, category, search, cost });
  const byMonth = useMemo(() => {
    const m = new Map<string, RemoteEvent[]>();
    for (const e of shown) m.set(eventMonth(e), [...(m.get(eventMonth(e)) || []), e]);
    return [...m.entries()];
  }, [shown]);
  const virtualCount = all.filter((e) => e.format === "virtual").length;
  const costCount = (c: string) => all.filter((e) => ticketCostOf(e) === c).length;

  const schema = [{
    "@context": "https://schema.org", "@type": "ItemList",
    name: "Remote work events: virtual career fairs and physical conferences",
    itemListElement: all.slice(0, 30).map((e, i) => ({
      "@type": "ListItem", position: i + 1,
      item: {
        "@type": "Event", name: e.title, startDate: e.start_date, endDate: e.end_date,
        eventAttendanceMode: e.format === "virtual"
          ? "https://schema.org/OnlineEventAttendanceMode"
          : e.format === "hybrid" ? "https://schema.org/MixedEventAttendanceMode"
          : "https://schema.org/OfflineEventAttendanceMode",
        eventStatus: "https://schema.org/EventScheduled",
        location: e.format === "virtual"
          ? { "@type": "VirtualLocation", url: e.url }
          : { "@type": "Place", name: e.venue || e.city,
              address: { "@type": "PostalAddress", addressLocality: e.city,
                addressRegion: e.state || undefined, addressCountry: e.country } },
        organizer: { "@type": "Organization", name: e.organizer },
        performer: { "@type": "Organization", name: e.organizer },
        ...(ticketCostOf(e) !== "unknown" ? { isAccessibleForFree: ticketCostOf(e) === "free" } : {}),
        ...(ticketCostOf(e) === "free" ? { offers: { "@type": "Offer", url: e.url, price: 0, priceCurrency: "USD", availability: "https://schema.org/InStock" } } : {}),
        description: e.description, url: `https://eplicant.com${eventPath(e)}`, sameAs: e.url,
        image: e.image_url && e.image_url.startsWith("http") ? e.image_url : "https://eplicant.com/og/og-2026-12-31-events.png",
      },
    })),
  }, {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: [
      ["Are these remote work events verified?", "Yes. Events we source weekly are checked on the organiser's official site, with dates, format, location and ticket cost taken from that source. Organiser-submitted events are paid listings, labelled as community events."],
      ["Can I list my event?", "Yes. Submit it with the form on this page and pay the $25 listing fee on Gumroad. There is no approval wait and no free listing: your event goes live automatically once payment confirms, pinned at the top of the events page and always visible for 30 days. Unpaid submissions are never listed."],
      ["Do filters hide featured events?", "No. Paid featured events stay at the top of the events page and remain visible whatever month, location, format or ticket-cost filter you choose."],
      ["Are these events free or paid?", "Both. Filter by ticket cost: Free, Paid, or Cost not stated where the organiser has not published a price. Seeded events are labelled from the organiser's official site; always confirm the current price there before booking travel."],
    ].map(([q, a]) => ({ "@type": "Question", name: q,
      acceptedAnswer: { "@type": "Answer", text: a } })),
  }];

  return (
    <Layout>
      <StaticPageSeo path="/events" jsonLd={schema} />
      <section className="bg-[hsl(206_57%_12.5%)] text-white">
        <div className="container py-12 md:py-16">
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight md:text-4xl">
            Remote work events: virtual career fairs &amp; physical conferences
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#C7D8E8]">
            {all.length} upcoming events verified on organiser sites — {virtualCount} virtual and{" "}
            {all.length - virtualCount} physical or hybrid; {costCount("free")} free,{" "}
            {costCount("paid")} paid and {costCount("unknown")} with ticket cost not stated.
            Filter by month, location, physical vs virtual, or free vs paid — and always
            check eligibility and current ticket price on the official event site.
          </p>
          <a href="#submit-event" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-white px-5 text-sm font-semibold text-[hsl(206_57%_12.5%)]">
            Submit your event
          </a>
        </div>
      </section>

      <div className="container py-10">
        {featured.length > 0 && (
          <section aria-label="Featured events" className="mb-12">
            <h2 className="text-2xl font-bold text-ink">Featured events</h2>
            <p className="mt-1 text-sm text-muted-foreground">Paid organiser listings, always visible at the top of this page.</p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </section>
        )}

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm" aria-label="Event filters">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by month">
            <button onClick={() => setMonth("")} aria-pressed={!month}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${!month ? "bg-primary text-primary-foreground" : "bg-muted text-ink hover:bg-muted/70"}`}>
              All months ({all.length})
            </button>
            {months.map((m) => (
              <button key={m} onClick={() => setMonth(month === m ? "" : m)} aria-pressed={month === m}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold ${month === m ? "bg-primary text-primary-foreground" : "bg-muted text-ink hover:bg-muted/70"}`}>
                {monthLabel(m)} ({all.filter((e) => eventMonth(e) === m).length})
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div><label className={labelCls} htmlFor="f-format">Physical or virtual</label>
              <select id="f-format" className={inputCls} value={format} onChange={(e) => setFormat(e.target.value)}>
                <option value="">All formats</option><option value="virtual">Virtual</option>
                <option value="physical">Physical</option><option value="hybrid">Hybrid</option>
              </select></div>
            <div><label className={labelCls} htmlFor="f-location">Location</label>
              <select id="f-location" className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)}>
                <option value="">All locations</option>
                {locations.map((l) => <option key={l} value={l}>{l}</option>)}
              </select></div>
            <div><label className={labelCls} htmlFor="f-category">Category</label>
              <select id="f-category" className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select></div>
            <div><label className={labelCls} htmlFor="f-cost">Ticket cost</label>
              <select id="f-cost" className={inputCls} value={cost} onChange={(e) => setCost(e.target.value)}>
                <option value="">Free &amp; paid</option>
                {TICKET_COSTS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label} ({costCount(c.value)})</option>
                ))}
              </select></div>
            <div><label className={labelCls} htmlFor="f-search">Search</label>
              <input id="f-search" className={inputCls} placeholder="Event, organiser, city…"
                value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          </div>
          <p className="mt-3 text-sm text-muted-foreground" role="status">
            Showing {shown.length} of {all.length - featured.length} events
            {featured.length ? `, plus ${featured.length} featured always visible above` : ""}.
          </p>
        </div>

        {byMonth.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">
            No events match those filters yet. Try another month or format — new verified events are added weekly.
          </p>
        ) : byMonth.map(([m, list]) => (
          <section key={m} aria-label={monthLabel(m)} className="mt-12">
            <h2 className="text-2xl font-bold text-ink">{monthLabel(m)}</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </section>
        ))}

        <section id="submit-event" className="mt-16 scroll-mt-24">
          <SubmitEventForm />
        </section>

        <section className="mt-14 max-w-3xl" aria-label="Events questions">
          <h2 className="text-2xl font-bold text-ink">About these events</h2>
          <div className="mt-4 space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p><strong className="text-ink">Verified, not scraped blindly.</strong> Dates, format and
              location come from each organiser's official site, checked when listed and re-scanned weekly.
              Past events drop off automatically. Some fairs restrict who may attend — the audience is
              labelled on every card, and the official site is the final word.</p>
            <p><strong className="text-ink">Free, paid, or not stated.</strong> Every card is
              labelled by ticket cost from the organiser's official site. "Ticket cost not
              stated" means the organiser had not published a price when checked — we never
              guess. Prices change (early-bird tiers sell out), so the official site is the
              final word before you book.</p>
            <p><strong className="text-ink">Listing your event.</strong> Organiser listings cost
              $25 via Gumroad, with no free option and no approval wait: submit, pay, and the
              event goes live automatically, pinned at the top of this page and always visible
              under every filter for 30 days. Unpaid submissions are not listed anywhere.
              Events we source ourselves are added weekly after checking the organiser's site.</p>
            <p>Keep job hunting between events:{" "}
              <Link className="font-medium text-primary hover:underline" to="/remote-jobs-worldwide">remote jobs open worldwide</Link>,{" "}
              <Link className="font-medium text-primary hover:underline" to="/remote-jobs-with-salary">remote jobs with salary stated</Link>,{" "}
              <Link className="font-medium text-primary hover:underline" to="/companies">companies hiring remotely</Link>, or{" "}
              <Link className="font-medium text-primary hover:underline" to="/jobs/in">remote jobs by country</Link>.
              Hiring instead? <Link className="font-medium text-primary hover:underline" to="/submit">Post a job or list your company</Link> —{" "}
              see <Link className="font-medium text-primary hover:underline" to="/pricing">Eplicant pricing and membership</Link>.</p>
            <p>Next up: {all[0] ? `${all[0].title} (${formatLabel(all[0].format)}, ${dateLabel(all[0])}, ${locationLabel(all[0])}).` : "new events are added weekly."}</p>
          </div>
        </section>
      </div>
    </Layout>
  );
}
