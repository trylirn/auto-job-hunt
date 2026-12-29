import seed from "./events.json";

export type EventFormat = "virtual" | "physical" | "hybrid";
/** Ticket cost to attend, verified on the organiser site for seeded
 * events. "unknown" = cost not stated there; never guessed. This is
 * the event ticket, not Eplicant's featured-listing fee. */
export type TicketCost = "free" | "paid" | "unknown";
export const TICKET_COSTS: { value: TicketCost; label: string }[] = [
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
  { value: "unknown", label: "Cost not stated" },
];
export const ticketCostOf = (e: { ticket_cost?: string }): TicketCost =>
  e.ticket_cost === "free" || e.ticket_cost === "paid" ? e.ticket_cost : "unknown";
export const ticketCostLabel = (e: { ticket_cost?: string }) =>
  ticketCostOf(e) === "free" ? "Free ticket"
  : ticketCostOf(e) === "paid" ? "Paid ticket" : "Ticket cost not stated";
export interface RemoteEvent {
  id: string; title: string; organizer: string; category: string;
  format: EventFormat; start_date: string; end_date: string;
  venue?: string; city?: string; state?: string; country?: string;
  url: string; image_url?: string; description: string; audience?: string;
  verified_at?: string; community?: boolean; featured?: boolean;
  ticket_cost?: TicketCost; ticket_cost_basis?: string; slug?: string;
  featured_until?: string | null;
}
export const SEEDED_EVENTS = seed as RemoteEvent[];
export const EVENT_CATEGORIES = [
  "Virtual career fair", "Virtual conference", "Remote work conference",
  "Hiring conference", "Future of work conference", "Networking meetup",
  "Workshop / training", "Other",
];
export const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];

export const todayIso = () => new Date().toISOString().slice(0, 10);
export const isUpcoming = (e: RemoteEvent, today = todayIso()) => e.end_date >= today;
export const sortEvents = (list: RemoteEvent[]) =>
  [...list].sort((a, b) => a.start_date.localeCompare(b.start_date) || a.title.localeCompare(b.title));
export const mergeEvents = (community: RemoteEvent[] = [], today = todayIso()) =>
  sortEvents([...SEEDED_EVENTS, ...community].filter((e) => isUpcoming(e, today)));
export const eventMonth = (e: RemoteEvent) => e.start_date.slice(0, 7);
export const monthLabel = (key: string) =>
  new Date(key + "-02T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export function dateLabel(e: RemoteEvent) {
  const f = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return e.start_date === e.end_date ? f(e.start_date) : `${f(e.start_date)} – ${f(e.end_date)}`;
}
export const locationLabel = (e: RemoteEvent) =>
  e.format === "virtual" ? "Virtual" : [e.city, e.state, e.country].filter(Boolean).join(", ");
export const formatLabel = (f: EventFormat) =>
  f === "virtual" ? "Virtual" : f === "hybrid" ? "Hybrid" : "Physical";

export interface EventFilters { month: string; location: string; format: string; category: string; search: string; cost?: string; }
export function filterEvents(list: RemoteEvent[], f: EventFilters) {
  const q = f.search.trim().toLowerCase();
  return list.filter((e) =>
    (!f.month || eventMonth(e) === f.month) &&
    (!f.format || e.format === f.format) &&
    (!f.category || e.category === f.category) &&
    (!f.cost || ticketCostOf(e) === f.cost) &&
    (!f.location || (f.location === "Virtual" ? e.format === "virtual"
      : locationLabel(e) === f.location || e.country === f.location || e.city === f.location)) &&
    (!q || [e.title, e.organizer, e.category, e.city, e.country, e.description]
      .join(" ").toLowerCase().includes(q)));
}
/** Paid user listings: pinned top, always visible regardless of filters. */
export const featuredEvents = (list: RemoteEvent[]) => list.filter((e) => e.featured);

/** Detail-page slug: seeded ids drop the seed- prefix; paid user
 * events slugify the title and keep their id as a stable suffix.
 * Mirror of functions/_shared/events.js eventSlug. */
export const slugifyEvent = (t: string) => String(t || "event").toLowerCase()
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "event";
export const eventSlug = (e: RemoteEvent) => e.slug || (e.id.startsWith("seed-")
  ? e.id.slice(5) : `${slugifyEvent(e.title)}-${e.id.toLowerCase()}`);
export const eventPath = (e: RemoteEvent) => `/events/${eventSlug(e)}`;
export const findEventBySlug = (list: RemoteEvent[], slug: string) =>
  list.find((e) => eventSlug(e) === slug);
