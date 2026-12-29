import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, CalendarDays, MapPin, MonitorSmartphone, Star, Ticket } from "lucide-react";
import { api } from "@/lib/api";
import {
  RemoteEvent, dateLabel, formatLabel, locationLabel, mergeEvents,
  eventPath, ticketCostLabel, ticketCostOf,
} from "@/data/events";

export function useCommunityEvents() {
  const [community, setCommunity] = useState<RemoteEvent[]>([]);
  useEffect(() => {
    let live = true;
    api<{ events: RemoteEvent[] }>("/api/events")
      .then((d) => { if (live) setCommunity(d.events || []); })
      .catch(() => { /* seeded calendar still renders */ });
    return () => { live = false; };
  }, []);
  return community;
}

export function EventCard({ event }: { event: RemoteEvent }) {
  const [imgOk, setImgOk] = useState(true);
  const showImg = !!event.image_url && imgOk;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <Link to={eventPath(event)} aria-label={`${event.title} — event details`}
        className="relative block aspect-[16/10] w-full shrink-0 overflow-hidden bg-gradient-to-br from-primary/80 to-primary">
        {showImg ? (
          <img src={event.image_url} alt="" loading="lazy" width={800} height={500}
            onError={() => setImgOk(false)}
            className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            <span className="text-lg font-bold leading-snug text-white">{event.title}</span>
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-white">
          {formatLabel(event.format)}
        </span>
        <span className={`absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold ${
          ticketCostOf(event) === "free" ? "bg-emerald-500 text-white"
          : ticketCostOf(event) === "paid" ? "bg-white/90 text-ink" : "bg-black/65 text-white"}`}>
          {ticketCostLabel(event)}
        </span>
        {event.featured && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">
            <Star className="h-3.5 w-3.5" aria-hidden="true" /> Featured
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">{event.category}</p>
        <h3 className="mt-1.5 text-lg font-bold leading-snug text-ink">
          <Link to={eventPath(event)} className="hover:text-primary hover:underline">{event.title}</Link>
        </h3>
        <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-ink-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {dateLabel(event)}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          {event.format === "virtual"
            ? <MonitorSmartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
            : <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {locationLabel(event)}{event.venue && event.format !== "virtual" ? ` · ${event.venue}` : ""}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
          {ticketCostLabel(event)}
          {ticketCostOf(event) !== "free" ? " — check the official site" : ""}
        </p>
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{event.description}</p>
        {event.audience && <p className="mt-2 text-xs text-muted-foreground">For: {event.audience}</p>}
        <div className="mt-auto pt-4">
          <div className="flex flex-wrap gap-2">
            <Link to={eventPath(event)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-ink hover:bg-muted/60">
              Event details
            </Link>
            <a href={event.url} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90">
              Official event site <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {event.community ? "Community event · paid listing" : `Verified on the organiser site${event.verified_at ? ` · ${event.verified_at}` : ""}`}
            {showImg && !event.community ? " · Photo: official event site" : ""}
          </p>
        </div>
      </div>
    </article>
  );
}

/** Upcoming-event cards across public pages (like Intearior). */
export function UpcomingEvents() {
  const { pathname } = useLocation();
  const community = useCommunityEvents();
  if (pathname === "/events" || pathname.startsWith("/admin") ||
      pathname === "/login" || pathname === "/profile" || pathname === "/account") return null;
  // Featured (paid pinned) events lead the strip too, then soonest.
  const merged = mergeEvents(community);
  const upcoming = [...merged.filter((e) => e.featured), ...merged.filter((e) => !e.featured)].slice(0, 3);
  if (!upcoming.length) return null;
  return (
    <section aria-label="Upcoming remote work events" className="container mt-14 md:mt-20">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink">Upcoming remote work events</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Verified virtual career fairs and physical remote-work conferences, checked on organiser sites.
          </p>
        </div>
        <Link to="/events" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-ink hover:bg-muted/60">
          View all events <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {upcoming.map((e) => <EventCard key={e.id} event={e} />)}
      </div>
    </section>
  );
}
