import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WRITE_FOR_US } from "@/data/writeForUs";

// Guest-post pitch form: POSTs JSON to /api/write-for-us/pitch, which
// emails the pitch to the Eplicant inbox via Plunk (reply-to = sender).
// Honeypot + minimum-fill-time spam checks mirror the server.
// Submission type: sponsored article / paid link placement, or free
// guest post — free requires a reciprocal link URL (page linking back
// to Eplicant), shown only for free; sponsored may leave it blank.

export const PITCH_CATEGORIES = [
  ...WRITE_FOR_US.topicCategories,
  "Other",
];

type Fields = {
  name: string;
  email: string;
  website_or_company: string;
  submission_type: string;
  reciprocal_link_url: string;
  category: string;
  title: string;
  pitch: string;
  bio: string;
  sample_links: string;
  agree: boolean;
};

const EMPTY: Fields = {
  name: "",
  email: "",
  website_or_company: "",
  submission_type: "",
  reciprocal_link_url: "",
  category: "",
  title: "",
  pitch: "",
  bio: "",
  sample_links: "",
  agree: false,
};

type Status = "idle" | "sending" | "sent" | "error";

export function WriteForUsPitchForm() {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const startedAt = useRef<number>(Date.now());

  // Landing here from the no-JS form redirect (?submitted=1 / ?pitch_error=).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("submitted") === "1") {
      setStatus("sent");
      setMessage("Thanks — your pitch is on its way. We reply to pitches that fit within ten working days.");
    } else if (params.get("pitch_error")) {
      setStatus("error");
      setMessage(params.get("pitch_error") || "Please check the form and try again.");
    }
  }, []);

  const set = (key: keyof Fields, value: string | boolean) => {
    setFields((f) => ({ ...f, [key]: value }));
    setFieldErrors((e) => ({ ...e, [key]: "" }));
  };

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    // Mirror the server rule so free pitches fail fast, in place.
    const localErrors: Record<string, string> = {};
    if (!fields.submission_type)
      localErrors.submission_type =
        "Choose a submission type: sponsored article / paid link placement, or free guest post.";
    if (fields.submission_type === "free" && !fields.reciprocal_link_url.trim())
      localErrors.reciprocal_link_url =
        "For a free guest post, give the reciprocal link URL: the page on your site where you will link back to Eplicant.";
    if (Object.keys(localErrors).length) {
      setStatus("error");
      setMessage("Please check the highlighted fields and try again.");
      setFieldErrors(localErrors);
      return;
    }
    setStatus("sending");
    setMessage("");
    setFieldErrors({});
    try {
      const res = await fetch("/api/write-for-us/pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          reciprocal_link_url:
            fields.submission_type === "free" ? fields.reciprocal_link_url.trim() : "",
          company_website_confirm: honeypot,
          started_at: startedAt.current,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatus("sent");
        setMessage(
          "Thanks — your pitch is on its way. We reply to pitches that fit within ten working days; if you have not heard by then, treat it as a pass.",
        );
        setFields(EMPTY);
        startedAt.current = Date.now();
      } else {
        setStatus("error");
        setMessage(data.error || "We could not send your pitch. Please check the form and try again.");
        if (data.fields) setFieldErrors(data.fields);
      }
    } catch {
      setStatus("error");
      setMessage("We could not send your pitch just now. Please check your connection and try again.");
    }
  }

  const errorFor = (key: string) =>
    fieldErrors[key] ? (
      <p id={`pitch-${key}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
        {fieldErrors[key]}
      </p>
    ) : null;
  const describedBy = (key: string) => (fieldErrors[key] ? `pitch-${key}-error` : undefined);
  const invalid = (key: string) => (fieldErrors[key] ? true : undefined);

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label="Send your guest-post pitch"
      className="rounded-[10px] border border-border bg-card p-5 sm:p-6"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="pitch-name">Your name *</Label>
          <Input id="pitch-name" name="name" autoComplete="name" required maxLength={120}
            className="mt-1.5" value={fields.name} aria-invalid={invalid("name")}
            aria-describedby={describedBy("name")}
            onChange={(e) => set("name", e.target.value)} />
          {errorFor("name")}
        </div>
        <div>
          <Label htmlFor="pitch-email">Email address *</Label>
          <Input id="pitch-email" name="email" type="email" autoComplete="email" required maxLength={254}
            className="mt-1.5" value={fields.email} aria-invalid={invalid("email")}
            aria-describedby={describedBy("email")}
            onChange={(e) => set("email", e.target.value)} />
          {errorFor("email")}
        </div>
        <div>
          <Label htmlFor="pitch-website">Website or company</Label>
          <Input id="pitch-website" name="website_or_company" autoComplete="organization" maxLength={200}
            className="mt-1.5" placeholder="Where you work, or your own site"
            value={fields.website_or_company}
            onChange={(e) => set("website_or_company", e.target.value)} />
        </div>
        <div>
          <Label htmlFor="pitch-category">Topic category *</Label>
          <select id="pitch-category" name="category" required
            className="mt-1.5 flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={fields.category} aria-invalid={invalid("category")}
            aria-describedby={describedBy("category")}
            onChange={(e) => set("category", e.target.value)}>
            <option value="">Choose a topic…</option>
            {PITCH_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {errorFor("category")}
        </div>
        <div>
          <Label htmlFor="pitch-submission-type">Submission type *</Label>
          <select id="pitch-submission-type" name="submission_type" required
            className="mt-1.5 flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={fields.submission_type} aria-invalid={invalid("submission_type")}
            aria-describedby={describedBy("submission_type")}
            onChange={(e) => set("submission_type", e.target.value)}>
            <option value="">Choose a submission type…</option>
            {WRITE_FOR_US.submissionTypes.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          {fields.submission_type === "sponsored" && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              Sponsored pieces are disclosed to readers. We will reply with next steps.
            </p>
          )}
          {errorFor("submission_type")}
        </div>
      </div>

      {fields.submission_type === "free" && (
        <div className="mt-5">
          <Label htmlFor="pitch-reciprocal-link">Reciprocal link URL *</Label>
          <Input id="pitch-reciprocal-link" name="reciprocal_link_url" type="url" required maxLength={500}
            className="mt-1.5" placeholder="https://your-site.com/the-page-that-links-to-eplicant"
            value={fields.reciprocal_link_url} aria-invalid={invalid("reciprocal_link_url")}
            aria-describedby={describedBy("reciprocal_link_url") || "pitch-reciprocal-help"}
            onChange={(e) => set("reciprocal_link_url", e.target.value)} />
          <p id="pitch-reciprocal-help" className="mt-1.5 text-sm text-muted-foreground">
            For a free guest post we expect a quality reciprocal link back to Eplicant.
            Give the page on your site where that link will appear.
          </p>
          {errorFor("reciprocal_link_url")}
        </div>
      )}

      <div className="mt-5">
        <Label htmlFor="pitch-title">Proposed title *</Label>
        <Input id="pitch-title" name="title" required maxLength={200} className="mt-1.5"
          placeholder="A working title is fine — we can sharpen it together"
          value={fields.title} aria-invalid={invalid("title")}
          aria-describedby={describedBy("title")}
          onChange={(e) => set("title", e.target.value)} />
        {errorFor("title")}
      </div>

      <div className="mt-5">
        <Label htmlFor="pitch-pitch">Your pitch and outline *</Label>
        <Textarea id="pitch-pitch" name="pitch" required rows={6} maxLength={6000} className="mt-1.5"
          placeholder="What will the article teach, and to whom? Then the main sections, in order, a line each. Mention your proposed word count (1,200 to 2,500) and any conflict of interest."
          value={fields.pitch} aria-invalid={invalid("pitch")}
          aria-describedby={describedBy("pitch")}
          onChange={(e) => set("pitch", e.target.value)} />
        {errorFor("pitch")}
      </div>

      <div className="mt-5">
        <Label htmlFor="pitch-bio">Why you are qualified / short bio *</Label>
        <Textarea id="pitch-bio" name="bio" required rows={4} maxLength={3000} className="mt-1.5"
          placeholder="The role, team or job search your experience comes from — this becomes the basis of your author bio."
          value={fields.bio} aria-invalid={invalid("bio")}
          aria-describedby={describedBy("bio")}
          onChange={(e) => set("bio", e.target.value)} />
        {errorFor("bio")}
      </div>

      <div className="mt-5">
        <Label htmlFor="pitch-samples">Links to writing samples</Label>
        <Textarea id="pitch-samples" name="sample_links" rows={2} maxLength={1500} className="mt-1.5"
          placeholder="One or two published pieces in your own name, one link per line. First-time writers are welcome — leave this blank."
          value={fields.sample_links} aria-invalid={invalid("sample_links")}
          aria-describedby={describedBy("sample_links")}
          onChange={(e) => set("sample_links", e.target.value)} />
        {errorFor("sample_links")}
      </div>

      {/* Honeypot: hidden from people, filled by bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label>
          Company website (leave blank)
          <input name="company_website_confirm" type="text" tabIndex={-1} autoComplete="off"
            value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </label>
      </div>

      <div className="mt-5">
        <label htmlFor="pitch-agree" className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-2">
          <input id="pitch-agree" name="agree" type="checkbox" required
            className="mt-1 h-4 w-4 shrink-0"
            checked={fields.agree} aria-invalid={invalid("agree")}
            aria-describedby={describedBy("agree")}
            onChange={(e) => set("agree", e.target.checked)} />
          <span>
            I understand this would be an original, unpublished article; sponsored pieces
            are disclosed to readers, and a free guest post includes a quality reciprocal
            link back to Eplicant. *
          </span>
        </label>
        {errorFor("agree")}
      </div>

      {status === "sent" && (
        <p role="status" className="mt-5 rounded-lg border border-border bg-background p-4 text-sm leading-relaxed text-ink">
          {message}
        </p>
      )}
      {status === "error" && (
        <p role="alert" className="mt-5 rounded-lg border border-destructive/40 bg-background p-4 text-sm leading-relaxed text-destructive">
          {message}
        </p>
      )}

      <Button type="submit" disabled={status === "sending"} className="mt-6 min-h-11 rounded-lg">
        {status === "sending" ? "Sending your pitch…" : "Send your pitch"}
      </Button>
      <p className="mt-3 text-sm text-muted-foreground">
        We only use your details to reply to this pitch. Prefer email? Write to{" "}
        <a href={`mailto:${WRITE_FOR_US.email}?subject=${encodeURIComponent(WRITE_FOR_US.pitchSubject)}`}
          className="font-medium text-primary underline underline-offset-2">
          {WRITE_FOR_US.email}
        </a>
        .
      </p>
    </form>
  );
}
