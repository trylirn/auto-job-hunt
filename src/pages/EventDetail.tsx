import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CalendarDays, MapPin, MonitorSmartphone, Star, Ticket } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta, SITE_URL } from "@/lib/seo";
import { EventCard, useCommunityEvents } from "@/components/EventCards";
import {
  RemoteEvent, dateLabel, eventPath, findEventBySlug, formatLabel,
  locationLabel, mergeEvents, ticketCostLabel, ticketCostOf,
} from "@/data/events";

/** Indexable detail page per event (/events/<slug>): seeded weekly
 * events and paid user listings alike. Cards link here; the official
 * organiser site stays the registration CTA. Mirror: middleware
 * eventDetailPage for crawlers. */
export default function EventDetail() {
  const { slug = "" } = useParams();
  const community = useCommunityEvents();
  const all = useMemo(() => mergeEvents(community), [community]);
  const event = findEventBySlug(all, slug);
  const [imgOk, setImgOk] = useState(true);

  if (!event) {
    return (
      <Layout>
        <Seo {...buildMeta({
          title: "Event not found",
          description: "This event is not listed on Eplicant. Browse upcoming remote work events instead.",
          path: `/events/${slug}`, noindex: true,
        })} />
        <div className="container py-16">
          <h1 className="text-3xl font-bold text-ink">Event not found</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            This event may have ended, or the listing is not live yet. Paid organiser
            listings appear here automatically once payment confirms.
          </p>
          <Link to="/events" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground">
            Browse all remote work events
          </Link>
        </div>
      </Layout>
    );
  }

  const path = eventPath(event);
  const cost = ticketCostOf(event);
  const related = all.filter((e) => e.id !== event.id &&
    (e.category === event.category || e.format === event.format)).slice(0, 3);
  const description = `${event.title} — ${dateLabel(event)}, ${locationLabel(event)}. ` +
    `${event.category.toLowerCase().startsWith(event.format.toLowerCase()) ? event.category : `${formatLabel(event.format)} ${event.category.toLowerCase()}`} by ${event.organizer}. ` +
    `${ticketCostLabel(event)}${event.audience ? ` for ${event.audience.toLowerCase()}` : ""}. ` +
    `Details, ticket cost and the official registration link on Eplicant.`;
  const schema = [{
    "@context": "https://schema.org", "@type": "Event",
    name: event.title, startDate: event.start_date, endDate: event.end_date,
    eventAttendanceMode: event.format === "virtual"
      ? "https://schema.org/OnlineEventAttendanceMode"
      : event.format === "hybrid" ? "https://schema.org/MixedEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: event.format === "virtual"
      ? { "@type": "VirtualLocation", url: event.url }
      : { "@type": "Place", name: event.venue || event.city,
          address: { "@type": "PostalAddress", addressLocality: event.city,
            addressRegion: event.state || undefined, addressCountry: event.country } },
    organizer: { "@type": "Organization", name: event.organizer },
    performer: { "@type": "Organization", name: event.organizer },
    ...(cost !== "unknown" ? { isAccessibleForFree: cost === "free" } : {}),
    ...(cost === "free" ? { offers: { "@type": "Offer", url: event.url, price: 0, priceCurrency: "USD", availability: "https://schema.org/InStock" } } : {}),
    description: event.description, url: `${SITE_URL}${path}`,
    sameAs: event.url,
    image: event.image_url && event.image_url.startsWith("http") ? event.image_url : `${SITE_URL}/og/og-2026-12-31-events.png`,
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Remote work events", item: `${SITE_URL}/events` },
      { "@type": "ListItem", position: 3, name: event.title, item: `${SITE_URL}${path}` },
    ],
  }];

  return (
    <Layout>
      <Seo {...buildMeta({
        title: `${event.title} (${dateLabel(event)})`,
        description, path,
        image: event.image_url?.startsWith("http") ? event.image_url : undefined,
      })} jsonLd={schema} />
      <div className="container py-10">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <Link to="/" className="hover:underline">Home</Link> {" / "}
          <Link to="/events" className="hover:underline">Remote work events</Link> {" / "}
          <span aria-current="page" className="text-ink">{event.title}</span>
        </nav>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <article>
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-primary/80 to-primary">
              {event.image_url && imgOk ? (
                <img src={event.image_url} alt="" width={1200} height={750}
                  onError={() => setImgOk(false)}
                  className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <div className="absolute inset-0 grid place-items-center p-8 text-center">
                  <span className="text-2xl font-bold leading-snug text-white">{event.title}</span>
                </div>
              )}
              <span className="absolute left-4 top-4 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white">
                {formatLabel(event.format)}
              </span>
              {event.featured && (
                <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-amber-950">
                  <Star className="h-3.5 w-3.5" aria-hidden="true" /> Featured
                </span>
              )}
              <span className={`absolute bottom-4 left-4 rounded-full px-3 py-1 text-xs font-bold ${
                cost === "free" ? "bg-emerald-500 text-white"
                : cost === "paid" ? "bg-white/90 text-ink" : "bg-black/65 text-white"}`}>
                {ticketCostLabel(event)}
              </span>
            </div>

            <p className="mt-6 text-xs font-bold uppercase tracking-wide text-primary">{event.category}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">{event.title}</h1>
            <p className="mt-4 leading-relaxed text-ink-2">{event.description}</p>
            {event.audience && (
              <p className="mt-3 text-sm text-muted-foreground"><strong className="text-ink">Who can attend:</strong> {event.audience}</p>
            )}
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {event.community
                ? "Paid organiser listing on Eplicant. Ticket cost is as stated by the organiser when submitting — confirm the current price and eligibility on the official site before booking travel."
                : `Checked on the organiser's official site${event.verified_at ? ` on ${event.verified_at}` : ""} and re-scanned weekly. Ticket prices and eligibility can change — the official site is the final word before you book.`}
              {event.ticket_cost_basis ? ` ${event.ticket_cost_basis}` : ""}
              {event.image_url && !event.community ? " Photo: official event site." : ""}
            </p>
          </article>

          <aside className="h-fit rounded-2xl border border-border bg-card p-6 shadow-sm" aria-label="Event details">
            <h2 className="text-lg font-bold text-ink">Event details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex gap-2">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div><dt className="font-semibold text-ink">When</dt><dd className="text-muted-foreground">{dateLabel(event)}</dd></div>
              </div>
              <div className="flex gap-2">
                {event.format === "virtual"
                  ? <MonitorSmartphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  : <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
                <div><dt className="font-semibold text-ink">Where</dt>
                  <dd className="text-muted-foreground">{locationLabel(event)}
                    {event.venue && event.format !== "virtual" ? ` · ${event.venue}` : ""}</dd></div>
              </div>
              <div className="flex gap-2">
                <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div><dt className="font-semibold text-ink">Ticket cost</dt>
                  <dd className="text-muted-foreground">{ticketCostLabel(event)}
                    {cost !== "free" ? " — check the official site for the current price" : ""}</dd></div>
              </div>
              <div><dt className="font-semibold text-ink">Organiser</dt>
                <dd className="text-muted-foreground">{event.organizer}</dd></div>
              <div><dt className="font-semibold text-ink">Format</dt>
                <dd className="text-muted-foreground">{formatLabel(event.format)} · {event.category}</dd></div>
            </dl>
            <a href={event.url} target="_blank" rel="noopener noreferrer"
              className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90">
              Register on the official event site <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link to="/events"
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-semibold text-ink hover:bg-muted/60">
              All remote work events
            </Link>
          </aside>
        </div>

        <section className="mt-14 max-w-3xl" aria-label="Keep exploring">
          <h2 className="text-2xl font-bold text-ink">Between events, keep job hunting</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Browse <Link className="font-medium text-primary hover:underline" to="/remote-jobs-worldwide">remote jobs open worldwide</Link>,{" "}
            <Link className="font-medium text-primary hover:underline" to="/remote-jobs-with-salary">remote jobs with salary stated</Link>,{" "}
            <Link className="font-medium text-primary hover:underline" to="/companies">companies hiring remotely</Link>, or{" "}
            <Link className="font-medium text-primary hover:underline" to="/jobs/in">remote jobs by country</Link>.
            Organising an event? <Link className="font-medium text-primary hover:underline" to="/events#submit-event">List it on Eplicant</Link> —{" "}
            it goes live automatically once the listing fee is paid, pinned at the top of the events page for 30 days.
          </p>
        </section>

        {related.length > 0 && (
          <section className="mt-14" aria-label="More events like this">
            <h2 className="text-2xl font-bold text-ink">More events like this</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((e: RemoteEvent) => <EventCard key={e.id} event={e} />)}
            </div>
          </section>
        )}
      </div>
    </Layout>
  );
}
