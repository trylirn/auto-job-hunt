import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { api } from "@/lib/api";

// Owner-only event moderation (server enforces owner access). There is
// NO approval step: a user event auto-publishes pinned for 30 days when
// the $25 Gumroad ping confirms payment, and unpaid submissions are
// never public. Admin here only unlists/rejects/deletes after the fact
// and corrects the ticket-cost label; admin cannot publish unpaid.
export default function AdminEvents() {
  const [events, setEvents] = useState<any[]>([]);
  const [msg, setMsg] = useState("Loading…");
  const load = useCallback(async () => {
    try {
      const d: any = await api("/api/admin/events");
      setEvents(d.events || []);
      setMsg(d.events?.length ? "" : "No event submissions yet.");
    } catch (e: any) { setMsg(e?.message || "Could not load events. Sign in as owner first."); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const [costs, setCosts] = useState<Record<string, string>>({});
  const act = async (id: string, status?: string) => {
    try {
      if (status === "delete") await api(`/api/admin/events/${id}`, { method: "DELETE" });
      else await api(`/api/admin/events/${id}/status`, { method: "POST",
        body: JSON.stringify({ ...(status ? { status } : {}),
          ...(costs[id] ? { ticket_cost: costs[id] } : {}) }) });
      await load();
    } catch (e: any) { setMsg(e?.message || "Action failed."); }
  };
  return (
    <main style={{ maxWidth: 900, margin: "40px auto", padding: 16 }}>
      <Helmet><title>Admin — events</title><meta name="robots" content="noindex,nofollow" /></Helmet>
      <h1>Event submissions (owner only)</h1>
      <p>No approval step: paid events publish automatically (pinned 30 days) when Gumroad
        confirms payment; unpaid submissions are invisible publicly. Use this page only to
        moderate — unlist, reject or delete — and to correct the ticket-cost label.</p>
      {msg && <p role="status">{msg}</p>}
      {events.map((e) => (
        <article key={e.id} style={{ border: "1px solid #ccc", borderRadius: 12, padding: 16, marginTop: 16 }}>
          <h2 style={{ margin: "0 0 4px" }}>{e.title}</h2>
          <p style={{ margin: 0 }}>
            {e.id} · {e.status} · {e.format} · {e.start_date} – {e.end_date} ·{" "}
            {[e.city, e.state, e.country].filter(Boolean).join(", ")} · {e.category}
          </p>
          <p>Organiser: {e.organizer} · Contact: {e.contact_name} &lt;{e.contact_email}&gt;</p>
          <p>{e.description}</p>
          <p>
            Ticket cost:{" "}
            <select aria-label={`Ticket cost for ${e.title}`}
              value={costs[e.id] ?? e.ticket_cost ?? "unknown"}
              onChange={(ev) => setCosts((c) => ({ ...c, [e.id]: ev.target.value }))}>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
              <option value="unknown">Cost not stated</option>
            </select>{" "}
            (verify on the official site, then Save ticket cost)
            {e.ticket_cost_basis ? ` · ${e.ticket_cost_basis}` : ""}
          </p>
          <p>
            Payment: {e.payment_status}
            {e.payment_status !== "paid" ? " — not listed publicly" : ""}
            {e.featured_until ? ` · Pinned until ${e.featured_until}` : ""}
          </p>
          {e.has_image
            ? <img src={`/api/admin/events/${e.id}/image`} alt="" style={{ width: 280, aspectRatio: "16/10", objectFit: "cover", borderRadius: 8 }} />
            : e.image_url ? <img src={e.image_url} alt="" style={{ width: 280, aspectRatio: "16/10", objectFit: "cover", borderRadius: 8 }} /> : null}
          <p><a href={e.url} target="_blank" rel="noopener noreferrer">Official event site</a></p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => act(e.id)}>Save ticket cost</button>
            {e.status === "approved" && e.payment_status === "paid"
              ? <button onClick={() => act(e.id, "pending")}>Unlist</button>
              : e.payment_status === "paid"
                ? <button onClick={() => act(e.id, "approved")}>Restore listing</button> : null}
            <button onClick={() => act(e.id, "rejected")}>Reject / block</button>
            <button onClick={() => act(e.id, "delete")}>Delete</button>
          </div>
        </article>
      ))}
    </main>
  );
}
