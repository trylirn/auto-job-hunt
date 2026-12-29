// Remote-work events (Isaac 2026-12-29): weekly seeded verified events
// live in src/data/events.json and publish directly. User submissions
// live in D1 event_submissions: NO approval, NO free listing — invisible
// publicly until the $25 Gumroad ping (existing Eplicant nokunato
// account) confirms payment, then auto-published pinned top + always
// visible on /events for 30 days. Refund unlists. Admin moderates only.
import seed from "../../src/data/events.json";
export const SEEDED_EVENTS = seed;
export const EVENT_FORMATS = ["virtual", "physical", "hybrid"];
/** Ticket cost to attend (organiser's price, not Eplicant's featured
 * fee). "unknown" = not stated; never guessed from format/category. */
export const EVENT_TICKET_COSTS = ["free", "paid", "unknown"];
export const normalizeTicketCost = (v) =>
  v === "free" || v === "paid" ? v : "unknown";
export const ticketCostLabel = (e) =>
  normalizeTicketCost(e?.ticket_cost) === "free" ? "Free ticket"
  : normalizeTicketCost(e?.ticket_cost) === "paid" ? "Paid ticket"
  : "Ticket cost not stated";
export const EVENT_CATEGORIES = [
  "Virtual career fair", "Virtual conference", "Remote work conference",
  "Hiring conference", "Future of work conference", "Networking meetup",
  "Workshop / training", "Other",
];
export const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];
export const MAX_EVENT_IMAGE_BYTES = 1800000;

const clean = (v, max) => String(v ?? "").trim().slice(0, max);
const httpsUrl = (v) => {
  try { const u = new URL(String(v || "")); return u.protocol === "https:" ? u.toString() : null; }
  catch { return null; }
};
const dateOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z"));

/** Validate a submission. Returns {error} or {value}. */
export function validateEventSubmission(d = {}, today = new Date().toISOString().slice(0, 10)) {
  const value = {
    title: clean(d.title, 140), organizer: clean(d.organizer, 120),
    category: clean(d.category, 60), format: clean(d.format, 20).toLowerCase(),
    start_date: clean(d.start_date, 10), end_date: clean(d.end_date || d.start_date, 10),
    venue: clean(d.venue, 160), city: clean(d.city, 80),
    state: clean(d.state, 60), country: clean(d.country, 80),
    url: httpsUrl(d.url), description: clean(d.description, 1200),
    audience: clean(d.audience, 160),
    ticket_cost: clean(d.ticket_cost ?? d.cost, 20).toLowerCase(),
    contact_name: clean(d.contact_name, 100),
    contact_email: clean(d.contact_email, 160).toLowerCase(),
    image_url: d.image_url ? httpsUrl(d.image_url) : null,
    featured_requested: d.featured === true || d.featured === "true" || d.featured_requested === true ? 1 : 0,
  };
  if (value.title.length < 4) return { error: "Event title is required" };
  if (!value.organizer) return { error: "Organiser is required" };
  if (!EVENT_CATEGORIES.includes(value.category)) return { error: "Choose a category" };
  if (!EVENT_FORMATS.includes(value.format)) return { error: "Choose virtual, physical or hybrid" };
  if (value.ticket_cost && !EVENT_TICKET_COSTS.includes(value.ticket_cost))
    return { error: "Choose ticket cost: free, paid or not stated" };
  value.ticket_cost = normalizeTicketCost(value.ticket_cost);
  if (!dateOk(value.start_date) || !dateOk(value.end_date)) return { error: "Valid start and end dates are required" };
  if (value.end_date < value.start_date) return { error: "End date cannot be before the start date" };
  if (value.end_date < today) return { error: "That event has already ended" };
  if (!value.url) return { error: "Official event URL (https) is required" };
  if (d.image_url && !value.image_url) return { error: "Image URL must be https" };
  if (value.description.length < 30) return { error: "Description needs at least 30 characters" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.contact_email)) return { error: "A valid contact email is required" };
  if (!value.contact_name) return { error: "Contact name is required" };
  if (value.format === "virtual") {
    value.city = value.city || "Virtual"; value.country = value.country || "Worldwide";
    value.venue = value.venue || "Online";
  } else {
    if (!value.city || !value.country) return { error: "City and country are required for physical/hybrid events" };
    if (/^(united states|usa|us)$/i.test(value.country)) {
      value.country = "United States";
      if (!US_STATES.includes(value.state.toUpperCase()))
        return { error: "Choose a US state for a United States event" };
      value.state = value.state.toUpperCase();
    }
  }
  if (d.confirm !== true && d.confirm !== "true")
    return { error: "Confirm the details are accurate and you may use the image" };
  return { value };
}

/** Decode + magic-byte check an uploaded image data URL. */
export function decodeEventImage(dataUrl) {
  if (!dataUrl) return null;
  const m = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return { error: "Uploaded image must be JPG, PNG or WebP" };
  let bytes;
  try { bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); }
  catch { return { error: "Uploaded image could not be read" }; }
  if (!bytes.length || bytes.length > MAX_EVENT_IMAGE_BYTES)
    return { error: "Uploaded image must be under 1.8 MB (it is resized in your browser first)" };
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp = String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  const type = isJpeg ? "image/jpeg" : isPng ? "image/png" : isWebp ? "image/webp" : null;
  if (!type || type !== m[1]) return { error: "Uploaded file is not a valid JPG, PNG or WebP image" };
  return { bytes, type };
}


/** Detail-page slug: seeded ids drop the seed- prefix; paid user
 * events slugify the title and keep their id as a stable suffix. */
export const slugifyEvent = (t) => String(t || "event").toLowerCase()
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "event";
export const eventSlug = (e) => e?.slug || (String(e?.id || "").startsWith("seed-")
  ? String(e.id).slice(5)
  : `${slugifyEvent(e?.title)}-${String(e?.id || "").toLowerCase()}`);
export const eventPath = (e) => `/events/${eventSlug(e)}`;

/** Public shape: never leak contact details or raw image bytes. */
export function publicEvent(row, now = Date.now()) {
  const featuredUntil = row.featured_until ? Date.parse(String(row.featured_until).replace(" ", "T") + (String(row.featured_until).endsWith("Z") ? "" : "Z")) : NaN;
  return {
    id: row.id, slug: eventSlug(row), title: row.title, organizer: row.organizer, category: row.category,
    format: row.format, start_date: row.start_date, end_date: row.end_date,
    venue: row.venue || "", city: row.city || "", state: row.state || "",
    country: row.country || "", url: row.url, description: row.description,
    audience: row.audience || "",
    ticket_cost: normalizeTicketCost(row.ticket_cost),
    ticket_cost_basis: row.ticket_cost_basis || "",
    image_url: row.has_image ? `/api/events/image/${row.id}` : (row.image_url || ""),
    community: true,
    featured: row.payment_status === "paid" && Number.isFinite(featuredUntil) && featuredUntil > now &&
      row.end_date >= new Date(now).toISOString().slice(0, 10),
    featured_until: row.featured_until || null,
  };
}

export function eventLocationLabel(e) {
  if (e.format === "virtual") return "Virtual";
  return [e.city, e.state, e.country].filter(Boolean).join(", ");
}

/** Month key (YYYY-MM) an event is listed under: its start month. */
export const eventMonth = (e) => String(e.start_date || "").slice(0, 7);
