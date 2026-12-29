import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

// Server-side endpoint: upserts the contact into self-hosted Plunk
// (secret key never reaches the browser) and queues in D1 if Plunk is
// not configured yet, so no signup is lost during the migration.
const SUBSCRIBE_ENDPOINT = "/api/newsletter/subscribe";

type Status = "idle" | "loading" | "success" | "error";

/** Newsletter block (spec §6.7). variant "panel" = blue-800 block; "bare" = form only. */
export function NewsletterSignup({ variant = "panel", id = "newsletter" }:
  { variant?: "panel" | "inline" | "bare"; id?: string }) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, humans never fill this
  const [daily, setDaily] = useState(false); // unchecked opt-in, separate from weekly
  const [status, setStatus] = useState<Status>("idle");
  const inputId = `${id}-email`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || status === "loading") return;
    setStatus("loading");
    try {
      const res = await fetch(SUBSCRIBE_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          website,
          source: id,
          page: window.location.pathname,
          daily,
        }),
      });
      if (!res.ok) throw new Error("Request failed");
      setStatus("success");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  if (status === "success") {
    return (
      <p className={`flex items-center gap-2 py-2 text-[15px] font-medium ${variant === "panel" ? "justify-center text-white" : "text-ink"}`} role="status">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        You're in — first digest lands this week.
      </p>
    );
  }

  const form = (
    <>
      <form onSubmit={handleSubmit} className="flex w-full min-w-0 flex-col gap-2 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">Email address</label>
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <Input id={inputId} type="email" inputMode="email" required autoComplete="email"
          placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)}
          aria-invalid={status === "error"}
          className="h-12 w-full min-w-0 flex-1 rounded-lg border border-input bg-card text-base text-ink placeholder:text-muted-foreground focus-visible:ring-accent" />
        <Button type="submit" disabled={status === "loading"}
          className="h-12 w-full shrink-0 rounded-lg bg-accent px-6 sm:w-auto text-[15px] font-bold text-accent-foreground hover:bg-[#E06A14]">
          {status === "loading" ? "Joining…" : "Subscribe"}
        </Button>
      </form>
      <label className={`mt-2 flex items-start gap-2 text-sm ${variant === "panel" ? "text-blue-100" : "text-muted-foreground"}`}>
        <input type="checkbox" checked={daily} onChange={(e) => setDaily(e.target.checked)} className="mt-1" />
        Also send me a daily email with the newest remote jobs (separate from the weekly newsletter; unsubscribe any time).
      </label>
      {status === "error" && (
        <p className={`mt-2 text-sm ${variant === "panel" ? "text-orange-200" : "text-destructive"}`} role="alert">
          That didn't go through — check the email address and try again.
        </p>
      )}
    </>
  );

  if (variant === "bare" || variant === "inline") return <div>{form}</div>;

  return (
    <section aria-labelledby={`${id}-heading`}
      className="rounded-xl bg-[hsl(208_80%_29%)] px-5 py-7 text-white sm:px-10 sm:py-8 md:py-10">
      <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
        <div>
          <h2 id={`${id}-heading`} className="text-2xl text-white md:text-[1.625rem]">
            New remote jobs, labelled by eligibility, once a week.
          </h2>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-blue-100">
            One email with the freshest roles, labelled by who can apply.
            No spam, unsubscribe in one click.
          </p>
        </div>
        <div className="w-full min-w-0 md:w-[26rem]">{form}</div>
      </div>
    </section>
  );
}
