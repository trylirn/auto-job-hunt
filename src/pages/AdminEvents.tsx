import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { api } from "@/lib/api";

// Owner-only event approval (server enforces owner access). Approving
// publishes the event on /events automatically; approving a paid
// featured event starts its 30 pinned days.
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
  const act = async (id: string, status?: string) => {
    try {
      if (status) await api(`/api/admin/events/${id}/status`, { method: "POST", body: JSON.stringify({ status }) });
      else await api(`/api/admin/events/${id}`, { method: "DELETE" });
      await load();
    } catch (e: any) { setMsg(e?.message || "Action failed."); }
  };
  return (
    <main style={{ maxWidth: 900, margin: "40px auto", padding: 16 }}>
      <Helmet><title>Admin — events</title><meta name="robots" content="noindex,nofollow" /></Helmet>
      <h1>Event submissions (owner only)</h1>
      <p>Pending first. Approve &amp; publish puts the event on /events immediately.
        Paid featured events pin to the top for 30 days from approval.</p>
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
            Featured requested: {e.featured_requested ? "yes" : "no"} · Payment: {e.payment_status}
            {e.featured_until ? ` · Featured until ${e.featured_until}` : ""}
          </p>
          {e.has_image
            ? <img src={`/api/admin/events/${e.id}/image`} alt="" style={{ width: 280, aspectRatio: "16/10", objectFit: "cover", borderRadius: 8 }} />
            : e.image_url ? <img src={e.image_url} alt="" style={{ width: 280, aspectRatio: "16/10", objectFit: "cover", borderRadius: 8 }} /> : null}
          <p><a href={e.url} target="_blank" rel="noopener noreferrer">Official event site</a></p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => act(e.id, "approved")}>Approve &amp; publish</button>
            <button onClick={() => act(e.id, "needs_info")}>Needs info</button>
            <button onClick={() => act(e.id, "rejected")}>Reject</button>
            <button onClick={() => act(e.id, "pending")}>Back to pending</button>
            <button onClick={() => act(e.id)}>Delete</button>
          </div>
        </article>
      ))}
    </main>
  );
}
