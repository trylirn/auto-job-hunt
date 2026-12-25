import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { z } from "zod";
import {
  ArrowUpRight, Briefcase, Check, CheckCircle2, Globe2, Link2, Lock,
  Mail, Map, MapPin, Rocket, Star, Users,
} from "lucide-react";
import { CompanyListingForm } from "@/components/CompanyListingForm";
import { CompanyLogo } from "@/components/CompanyLogo";
import { EligibilityBadge } from "@/components/JobRow";
import { Layout } from "@/components/Layout";
import { StaticPageSeo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { api } from "@/lib/api";
import { REMOTE_CATEGORIES } from "@/data/remoteCategories";
import { SUBMIT_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";

const schema = z.object({
  title: z.string().trim().min(3, "Job title is too short").max(200),
  company: z.string().trim().min(2, "Company name is too short").max(150),
  company_website: z.string().trim().max(255).optional().or(z.literal("")),
  eligibility: z.enum(["worldwide", "regions", "countries"], {
    errorMap: () => ({ message: "Tell candidates where they may live" }),
  }),
  eligibility_detail: z.string().trim().max(200).optional().or(z.literal("")),
  job_type: z.string().min(1, "Select an employment type"),
  category: z.string().trim().max(100).optional().or(z.literal("")),
  salary: z.string().trim().max(100).optional().or(z.literal("")),
  apply_method: z.enum(["url", "email"]),
  apply_url: z.string().trim().max(500).optional().or(z.literal("")),
  apply_email: z.string().trim().max(255).optional().or(z.literal("")),
  description: z.string().trim().min(50, "Description needs at least 50 characters").max(10000),
  submitter_email: z.string().trim().email("Enter a valid email address").max(255),
  founder_name: z.string().trim().max(120).optional().or(z.literal("")),
  founder_title: z.string().trim().max(120).optional().or(z.literal("")),
  founder_email: z.string().trim().max(255).optional().or(z.literal("")),
  founder_linkedin: z.string().trim().max(500).optional().or(z.literal("")),
  hr_name: z.string().trim().max(120).optional().or(z.literal("")),
  hr_title: z.string().trim().max(120).optional().or(z.literal("")),
  hr_email: z.string().trim().max(255).optional().or(z.literal("")),
  hr_linkedin: z.string().trim().max(500).optional().or(z.literal("")),
  is_remote: z.literal(true, {
    errorMap: () => ({ message: "Eplicant only accepts fully remote roles" }),
  }),
}).superRefine((val, ctx) => {
  if (val.eligibility !== "worldwide" && !val.eligibility_detail?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom, path: ["eligibility_detail"],
      message: val.eligibility === "regions"
        ? "Name the regions candidates may live in (e.g. EMEA, Americas)"
        : "Name the countries candidates may live in",
    });
  }
  if (val.company_website) {
    const raw = val.company_website.trim();
    let ok = false;
    try {
      const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
      ok = u.protocol === "https:" && u.hostname.includes(".");
    } catch { ok = false; }
    if (!ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, path: ["company_website"],
        message: "Enter your company website (e.g. acme.com) or leave it blank",
      });
    }
  }
  if (val.apply_method === "url" && !z.string().url().safeParse(val.apply_url).success) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["apply_url"], message: "Enter a valid application URL" });
  }
  if (val.apply_method === "email" && !z.string().email().safeParse(val.apply_email).success) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["apply_email"], message: "Enter a valid application email address" });
  }
  for (const role of ["founder", "hr"] as const) {
    const email = val[`${role}_email`];
    if (email && !z.string().email().safeParse(email).success) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [`${role}_email`], message: "Enter a valid email or leave it blank" });
    }
    const linkedin = val[`${role}_linkedin`];
    if (linkedin && !/^https:\/\/(www\.)?linkedin\.com\//i.test(linkedin)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [`${role}_linkedin`], message: "Enter an https://linkedin.com URL or leave it blank" });
    }
  }
});

type FormState = {
  title: string; company: string; company_website: string;
  eligibility: "" | "worldwide" | "regions" | "countries";
  eligibility_detail: string; job_type: string; category: string; salary: string;
  apply_method: "url" | "email"; apply_url: string; apply_email: string;
  description: string; submitter_email: string; is_remote: boolean;
  founder_name: string; founder_title: string; founder_email: string; founder_linkedin: string;
  hr_name: string; hr_title: string; hr_email: string; hr_linkedin: string;
};

/** Numbered form section so a long form reads as a few short steps. */
function Section({ step, title, hint, children }: {
  step: number; title: string; hint?: string; children: React.ReactNode;
}) {
  return (
    <fieldset className="border-t border-border pt-6 first:border-t-0 first:pt-0">
      <legend className="float-left mb-4 flex w-full items-baseline gap-2.5">
        <span className="flex h-6 w-6 shrink-0 translate-y-0.5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {step}
        </span>
        <span className="text-base font-bold text-ink">{title}</span>
        {hint && <span className="text-[13px] font-normal text-muted-foreground">{hint}</span>}
      </legend>
      <div className="clear-both grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

const ELIGIBILITY_OPTIONS = [
  {
    value: "worldwide", icon: Globe2, title: "Worldwide",
    text: "Candidates may live anywhere in the world.",
  },
  {
    value: "regions", icon: Map, title: "Named regions",
    text: "e.g. EMEA, Americas, Asia-Pacific.",
  },
  {
    value: "countries", icon: MapPin, title: "Named countries",
    text: "Only the countries you list below.",
  },
] as const;

const Submit = () => {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<"job" | "company">(
    searchParams.get("type") === "company" ? "company" : "job");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [published, setPublished] = useState<{ slug: string; title: string } | null>(null);
  const [form, setForm] = useState<FormState>({
    title: "", company: "", company_website: "", eligibility: "", eligibility_detail: "",
    job_type: "", category: "", salary: "", apply_method: "url",
    apply_url: "", apply_email: "", description: "", submitter_email: "",
    founder_name: "", founder_title: "", founder_email: "", founder_linkedin: "",
    hr_name: "", hr_title: "", hr_email: "", hr_linkedin: "",
    is_remote: false,
  });
  const update = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      document.getElementById("form-errors")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setErrors({});
    setSubmitting(true);
    const d = parsed.data;
    const location = d.eligibility === "worldwide"
      ? "Remote — worldwide"
      : `Remote — ${d.eligibility_detail!.trim()}`;
    const applyTarget = d.apply_method === "email"
      ? `mailto:${d.apply_email}?subject=${encodeURIComponent(`Application - ${d.title}`)}`
      : d.apply_url!;
    const cleanDescription = d.description
      .replace(/\r\n/g, "\n").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
      .replace(/<[^>]+>/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    const website = d.company_website?.trim()
      ? (/^[a-z][a-z0-9+.-]*:\/\//i.test(d.company_website.trim())
        ? d.company_website.trim() : `https://${d.company_website.trim()}`)
      : null;
    try {
      const res = await api<{ ok: boolean; id: string; slug: string; checkout_url: string }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          title: d.title, company: d.company, company_website: website, location,
          job_type: d.job_type, category: d.category || null,
          salary: d.salary || null, apply_url: applyTarget, url: applyTarget,
          description: cleanDescription, submitter_email: d.submitter_email,
          contacts: {
            founder: { name: d.founder_name, title: d.founder_title, email: d.founder_email, linkedin_url: d.founder_linkedin },
            hr: { name: d.hr_name, title: d.hr_title, email: d.hr_email, linkedin_url: d.hr_linkedin },
          },
          is_remote: true, listing_type: "job",
        }),
      });
      if (res.checkout_url) { window.location.href = res.checkout_url; return; }
      setServerError("Checkout could not be opened — your job has not been published or charged. Please try again.");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Something went wrong — please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (k: string) =>
    errors[k] ? <p id={`${k}-error`} className="mt-1.5 text-sm font-medium text-destructive" role="alert">{errors[k]}</p> : null;
  const inputCls = "h-11 rounded-lg text-base";
  const hintCls = "mt-1.5 text-[13px] text-muted-foreground";

  const previewLocation = form.eligibility === "worldwide"
    ? "Remote — worldwide"
    : form.eligibility && form.eligibility_detail.trim()
      ? `Remote — ${form.eligibility_detail.trim()}`
      : "Remote";
  const checklist = [
    ["Job title & company", form.title.trim().length >= 3 && form.company.trim().length >= 2],
    ["Who can apply", !!form.eligibility && (form.eligibility === "worldwide" || !!form.eligibility_detail.trim())],
    ["How to apply", form.apply_method === "url" ? !!form.apply_url.trim() : !!form.apply_email.trim()],
    ["Description (50+ characters)", form.description.trim().length >= 50],
    ["Your email", /.+@.+\..+/.test(form.submitter_email.trim())],
    ["Fully remote confirmed", form.is_remote],
  ] as const;
  const doneCount = checklist.filter(([, done]) => done).length;

  return (
    <Layout>
      <StaticPageSeo path="/submit" />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>Post job / List company
        </nav>
        <p className="mt-6 font-mono text-xs font-semibold uppercase tracking-[0.25em] text-[#F17821]">
          For employers
        </p>
        <h1 className="mt-2 max-w-3xl text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold leading-tight text-ink">
          {mode === "job"
            ? "Put your remote job at the top of the board"
            : "Put your company at the top of the board"}
        </h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-2">
          {mode === "job"
            ? "One payment, no account, no renewal. Your job is featured for 30 days — and for those 30 days applying is free for every candidate: no membership gate on your apply link, your HR/founder contacts or the resume check."
            : "Show your company or product to remote job seekers as a featured card at the top of the board for 30 days. No account, no logo upload — your website link is enough."}
        </p>
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-ink-2">
          {([
            [Star, "Featured at the top for 30 days"],
            [Users, mode === "job" ? "Free for every candidate to apply" : "Seen by remote job seekers first"],
            [Lock, "One Gumroad payment, no renewal"],
            [CheckCircle2, "Publishes automatically after payment"],
          ] as const).map(([Icon, text]) => (
            <li key={text} className="inline-flex items-center gap-1.5">
              <Icon className="h-4 w-4 text-[#F17821]" aria-hidden="true" /> {text}
            </li>
          ))}
        </ul>

        <div className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-2" role="tablist" aria-label="What are you listing?">
          {([
            ["job", Briefcase, "Post a job", "$25", "A featured remote role at the top of the board for 30 days."],
            ["company", Rocket, "List company", "$49", "A featured company or product card at the top for 30 days."],
          ] as const).map(([k, Icon, title, price, text]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)}
              className={`rounded-2xl border p-4 text-left transition sm:p-5 ${mode === k
                ? "border-[#F17821] bg-orange-50/60 shadow-sm ring-1 ring-[#F17821]"
                : "border-border bg-card hover:border-[#F17821]/60"}`}>
              <span className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-bold text-ink">
                  <Icon className="h-5 w-5 text-[#F17821]" aria-hidden="true" /> {title}
                </span>
                <span className="text-lg font-bold text-ink">{price}
                  <span className="text-[13px] font-medium text-muted-foreground"> / 30 days</span>
                </span>
              </span>
              <span className="mt-1.5 block text-sm leading-relaxed text-ink-2">{text}</span>
            </button>
          ))}
        </div>

        {mode === "company" ? (
          <div className="mt-8 grid items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(0,640px)_1fr]">
            <div className="rounded-[10px] border border-border bg-card p-4 sm:p-5 md:p-6">
              <CompanyListingForm />
            </div>
            <aside className="min-w-0 rounded-[10px] bg-blue-50 p-5 sm:p-6" aria-label="What happens next">
              <h2 className="text-lg font-bold text-ink">What happens next</h2>
              <ol className="mt-4 list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-ink-2">
                <li>Pay $49 via Gumroad and your card publishes automatically at the top of the board for 30 days, with your site's favicon as its logo — nothing to upload.</li>
                <li>Clicking your card opens your product link, or your website if you gave no product link.</li>
                <li>Your company also joins the permanent companies directory.</li>
              </ol>
              <p className="mt-5 border-t border-primary/15 pt-4 text-[15px] leading-relaxed text-ink-2">
                <strong className="text-ink">Price: $49 for 30 days.</strong> One payment via
                Gumroad, no automatic renewal. Featured placement ends after 30 days.
              </p>
            </aside>
          </div>
        ) : published ? (
          <div className="mt-8 max-w-[640px] rounded-[10px] border border-green-700/30 bg-green-50 p-6" role="status">
            <CheckCircle2 className="h-8 w-8 text-green-700" aria-hidden="true" />
            <h2 className="mt-3 text-xl text-ink">Your listing is live</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              “{published.title}” is now published with its eligibility label, and
              candidates apply through your own link. Share it anywhere:
            </p>
            <p className="mt-3 break-all rounded-lg bg-card px-3 py-2.5 font-mono text-sm text-primary">
              https://eplicant.com/job/{published.slug}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild className="rounded-lg"><Link to={`/job/${published.slug}`}>View listing</Link></Button>
              <Button variant="outline" className="rounded-lg" onClick={() => setPublished(null)}>
                Post another job
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(0,640px)_1fr]">
            <form onSubmit={onSubmit} noValidate className="min-w-0 space-y-8 rounded-[10px] border border-border bg-card p-4 sm:p-5 md:p-6">
              {(Object.keys(errors).length > 0 || serverError) && (
                <div id="form-errors" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
                  <p className="font-semibold">Please fix the following:</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {serverError && <li>{serverError}</li>}
                    {Object.entries(errors).map(([k, msg]) => (
                      <li key={k}><a href={`#${k}`} className="underline underline-offset-2">{msg}</a></li>
                    ))}
                  </ul>
                </div>
              )}

              <Section step={1} title="The role">
                <div className="sm:col-span-2">
                  <Label htmlFor="title">Job title *</Label>
                  <Input id="title" value={form.title} onChange={(e) => update("title", e.target.value)}
                    placeholder="Programme Officer" required aria-invalid={!!errors.title}
                    aria-describedby={errors.title ? "title-error" : undefined} className={inputCls} />
                  <p className={hintCls}>Use the title candidates search for, not an internal code.</p>
                  {fieldError("title")}
                </div>
                <div>
                  <Label htmlFor="company">Company / organisation *</Label>
                  <Input id="company" value={form.company} onChange={(e) => update("company", e.target.value)}
                    placeholder="Acme Foundation" required aria-invalid={!!errors.company} className={inputCls} />
                  {fieldError("company")}
                </div>
                <div>
                  <Label htmlFor="company_website">Company website (optional)</Label>
                  <Input id="company_website" value={form.company_website}
                    onChange={(e) => update("company_website", e.target.value)}
                    placeholder="acme.org" inputMode="url"
                    aria-invalid={!!errors.company_website} className={inputCls} />
                  <p className={hintCls}>No logo upload — your listing uses this site's favicon.</p>
                  {fieldError("company_website")}
                </div>
                <div>
                  <Label htmlFor="job_type">Employment type *</Label>
                  <Select value={form.job_type} onValueChange={(v) => update("job_type", v)}>
                    <SelectTrigger id="job_type" className={inputCls}><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {["Full-time", "Part-time", "Contract", "Freelance", "Internship", "Volunteer"].map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldError("job_type")}
                </div>
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Select value={form.category} onValueChange={(v) => update("category", v)}>
                    <SelectTrigger id="category" className={inputCls}><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {REMOTE_CATEGORIES.map((c) => (
                        <SelectItem key={c.slug} value={c.name}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="salary">Salary range (optional)</Label>
                  <Input id="salary" value={form.salary} onChange={(e) => update("salary", e.target.value)}
                    placeholder="$60k–$80k" className={inputCls} />
                  <p className={hintCls}>Include the currency. Listings with salary get more, better-matched applicants.</p>
                </div>
              </Section>

              <Section step={2} title="Who can apply?" hint="the first thing candidates check">
                <div className="sm:col-span-2">
                  <div className="grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Where may candidates live?">
                    {ELIGIBILITY_OPTIONS.map(({ value, icon: Icon, title, text }) => (
                      <button key={value} type="button" role="radio" id={value === "worldwide" ? "eligibility" : undefined}
                        aria-checked={form.eligibility === value}
                        onClick={() => update("eligibility", value)}
                        className={`rounded-xl border p-3.5 text-left transition ${form.eligibility === value
                          ? "border-[#F17821] bg-orange-50/60 ring-1 ring-[#F17821]"
                          : "border-border bg-card hover:border-[#F17821]/60"}`}>
                        <span className="flex items-center gap-1.5 font-bold text-ink">
                          <Icon className="h-4 w-4 text-[#F17821]" aria-hidden="true" /> {title}
                        </span>
                        <span className="mt-1 block text-[13px] leading-snug text-ink-2">{text}</span>
                      </button>
                    ))}
                  </div>
                  <p className={hintCls}>
                    This becomes the eligibility label on your listing. Choose worldwide only
                    if you can genuinely employ someone anywhere — clear eligibility means
                    fewer, far better-matched applications.
                  </p>
                  {fieldError("eligibility")}
                </div>
                {(form.eligibility === "regions" || form.eligibility === "countries") && (
                  <div className="sm:col-span-2">
                    <Label htmlFor="eligibility_detail">
                      {form.eligibility === "regions" ? "Regions *" : "Countries *"}
                    </Label>
                    <Input id="eligibility_detail" value={form.eligibility_detail}
                      onChange={(e) => update("eligibility_detail", e.target.value)}
                      placeholder={form.eligibility === "regions" ? "EMEA" : "Kenya, Nigeria, Ghana"}
                      required aria-invalid={!!errors.eligibility_detail} className={inputCls} />
                    {fieldError("eligibility_detail")}
                  </div>
                )}
              </Section>

              <Section step={3} title="How should people apply?">
                <div className="sm:col-span-2">
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1.5" role="radiogroup" aria-label="How should people apply?">
                    {([
                      ["url", Link2, "Application link"],
                      ["email", Mail, "By email"],
                    ] as const).map(([value, Icon, text]) => (
                      <button key={value} type="button" role="radio" aria-checked={form.apply_method === value}
                        onClick={() => update("apply_method", value)}
                        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 font-semibold transition ${form.apply_method === value
                          ? "bg-card text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}>
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {text}
                      </button>
                    ))}
                  </div>
                  <p className={hintCls}>
                    Applications go straight to you — Eplicant never sits between you and applicants.
                  </p>
                </div>
                {form.apply_method === "url" ? (
                  <div className="sm:col-span-2">
                    <Label htmlFor="apply_url">Application URL *</Label>
                    <Input id="apply_url" type="url" value={form.apply_url}
                      onChange={(e) => update("apply_url", e.target.value)}
                      placeholder="https://…" required aria-invalid={!!errors.apply_url} className={inputCls} />
                    {fieldError("apply_url")}
                  </div>
                ) : (
                  <div className="sm:col-span-2">
                    <Label htmlFor="apply_email">Application email *</Label>
                    <Input id="apply_email" type="email" inputMode="email" value={form.apply_email}
                      onChange={(e) => update("apply_email", e.target.value)}
                      placeholder="jobs@organisation.org" required aria-invalid={!!errors.apply_email} className={inputCls} />
                    <p className={hintCls}>
                      Applicants see an “Apply by email” button that opens a message to this address.
                    </p>
                    {fieldError("apply_email")}
                  </div>
                )}
              </Section>

              <Section step={4} title="Job description">
                <div className="sm:col-span-2">
                  <Label htmlFor="description">Description *</Label>
                  <Textarea id="description" rows={10} value={form.description}
                    onChange={(e) => update("description", e.target.value)}
                    placeholder={"What the role does, what success looks like, the requirements that are truly required, and the time-zone overlap you expect…\n\nLeave a blank line between paragraphs."}
                    required aria-invalid={!!errors.description} className="rounded-lg text-base" />
                  <p className={hintCls}>
                    Plain text is fine — blank lines between paragraphs are kept.{" "}
                    <span className={form.description.trim().length >= 50 ? "font-semibold text-green-700" : ""}>
                      {form.description.trim().length}/50 characters minimum
                    </span>
                  </p>
                  {fieldError("description")}
                </div>
              </Section>

              <Section step={5} title="HR & founder contacts" hint="optional">
                <p className="text-[13px] leading-relaxed text-muted-foreground sm:col-span-2">
                  Not mandatory — your job posts either way. If you share an HR or founder
                  contact, we show it free to everyone on your paid job page for the 30
                  featured days (and to Eplicant members after that). Only share details you
                  are authorised to share, ideally with the person's permission. See our{" "}
                  <Link to="/privacy" className="font-medium text-primary hover:underline">privacy policy</Link>.
                </p>
                {([
                  ["hr", "HR / hiring manager"], ["founder", "Founder"],
                ] as const).map(([role, label]) => (
                  <div key={role} className="grid content-start gap-4 rounded-xl border border-border p-4">
                    <h3 className="font-semibold text-ink">{label} contact</h3>
                    <div>
                      <Label htmlFor={`${role}_name`}>{label} name (optional)</Label>
                      <Input id={`${role}_name`} value={form[`${role}_name`]}
                        onChange={(e) => update(`${role}_name`, e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <Label htmlFor={`${role}_title`}>{label} title (optional)</Label>
                      <Input id={`${role}_title`} value={form[`${role}_title`]}
                        onChange={(e) => update(`${role}_title`, e.target.value)}
                        placeholder={role === "founder" ? "Co-founder / CEO" : "Head of Talent"} className={inputCls} />
                    </div>
                    <div>
                      <Label htmlFor={`${role}_email`}>{label} email (optional)</Label>
                      <Input id={`${role}_email`} type="email" inputMode="email" value={form[`${role}_email`]}
                        onChange={(e) => update(`${role}_email`, e.target.value)}
                        aria-invalid={!!errors[`${role}_email`]} className={inputCls} />
                      {fieldError(`${role}_email`)}
                    </div>
                    <div>
                      <Label htmlFor={`${role}_linkedin`}>{label} LinkedIn (optional)</Label>
                      <Input id={`${role}_linkedin`} type="url" value={form[`${role}_linkedin`]}
                        onChange={(e) => update(`${role}_linkedin`, e.target.value)}
                        placeholder="https://www.linkedin.com/in/…" aria-invalid={!!errors[`${role}_linkedin`]} className={inputCls} />
                      {fieldError(`${role}_linkedin`)}
                    </div>
                  </div>
                ))}
              </Section>

              <Section step={6} title="Your details">
                <div className="sm:col-span-2">
                  <Label htmlFor="submitter_email">Your email *</Label>
                  <Input id="submitter_email" type="email" inputMode="email" value={form.submitter_email}
                    onChange={(e) => update("submitter_email", e.target.value)}
                    placeholder="you@example.com" required aria-invalid={!!errors.submitter_email} className={inputCls} />
                  <p className={hintCls}>
                    For your receipt and to manage your listing — never shown publicly.
                  </p>
                  {fieldError("submitter_email")}
                </div>
                <div className="sm:col-span-2">
                  <div className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-4">
                    <Checkbox id="is_remote" className="shrink-0" checked={form.is_remote}
                      onCheckedChange={(v) => update("is_remote", !!v)} />
                    <Label htmlFor="is_remote" className="flex min-h-11 cursor-pointer items-center font-normal">
                      I confirm this role is fully remote *
                    </Label>
                  </div>
                  <p className={hintCls}>Hybrid and on-site postings are removed — this board is fully remote only.</p>
                  {fieldError("is_remote")}
                </div>
              </Section>

              <div className="border-t border-border pt-6">
                <button type="submit" disabled={submitting}
                  className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[#F17821] px-6 text-base font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {submitting ? "Opening Gumroad checkout…" : "Checkout · $25 for 30 days at the top"}
                  {!submitting && <ArrowUpRight className="h-5 w-5" aria-hidden="true" />}
                </button>
                <p className="mt-3 text-center text-sm text-muted-foreground">
                  One payment via Gumroad. No automatic renewal. Your job publishes
                  automatically once payment confirms — nothing is charged before checkout.
                </p>
              </div>
            </form>

            <aside className="min-w-0 space-y-5 lg:sticky lg:top-6" aria-label="Preview and summary">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                  Live preview — how candidates see it
                </p>
                <div className="overflow-hidden rounded-[10px] border border-border">
                  <div className="job-row job-row-featured" aria-label="Preview of your featured job listing">
                    <CompanyLogo company={form.company.trim() || "Your company"}
                      website={form.company_website}
                      className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-contain p-1 sm:h-11 sm:w-11" size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[1.0625rem] leading-snug text-ink">
                        {form.title.trim() || "Your job title"}
                        <span className="ml-2 inline-block rounded-full border border-accent bg-card px-2 py-px align-middle text-[11px] font-bold uppercase tracking-wide text-orange-700">
                          Featured
                        </span>
                      </p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[13px] text-muted-foreground">
                        <span className="break-words font-medium text-ink-2">
                          {form.company.trim() || "Your company"}
                        </span>
                        <EligibilityBadge location={previewLocation} />
                        {form.job_type && <span>{form.job_type}</span>}
                        {form.salary.trim() && (
                          <span className="font-medium tabular-nums text-ink-2">{form.salary.trim()}</span>
                        )}
                      </p>
                      {form.category && (
                        <p className="mt-1 hidden text-[13px] text-muted-foreground md:block">{form.category}</p>
                      )}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-[13px] text-muted-foreground">
                  Featured jobs sit above regular listings, highlighted like this, for 30 days.
                </p>
              </div>

              <div className="rounded-[10px] border border-border bg-card p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-bold text-ink">Ready to post?</h2>
                  <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                    {doneCount}/{checklist.length}
                  </span>
                </div>
                <ul className="mt-3 space-y-2 text-sm">
                  {checklist.map(([text, done]) => (
                    <li key={text} className={`flex items-center gap-2 ${done ? "text-ink" : "text-muted-foreground"}`}>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${done ? "bg-green-50 text-green-700" : "bg-muted text-muted-foreground"}`}>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      {text}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[10px] bg-blue-50 p-5 sm:p-6">
                <h2 className="text-lg font-bold text-ink">What happens next</h2>
                <ol className="mt-4 list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-ink-2">
                  <li>Pay $25 via Gumroad and your job publishes automatically at the top of the board for 30 days, labelled with the eligibility you stated.</li>
                  <li>For those 30 days your apply link, HR/founder contacts and the resume check are free for every candidate — no membership gate.</li>
                  <li>Candidates apply through your own link or email. Listings are re-checked regularly; hybrid or on-site roles are removed.</li>
                </ol>
                <p className="mt-5 border-t border-primary/15 pt-4 text-[15px] leading-relaxed text-ink-2">
                  <strong className="text-ink">Price: $25 for 30 days.</strong> One payment via
                  Gumroad, no automatic renewal. Featured placement ends after 30 days.
                </p>
              </div>
            </aside>
          </div>
        )}

        <ContentSections sections={SUBMIT_GUIDE} className="mt-14" />
      </div>
    </Layout>
  );
};

export default Submit;
