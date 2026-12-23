import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Briefcase, CheckCircle2, Rocket } from "lucide-react";
import { CompanyListingForm } from "@/components/CompanyListingForm";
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
  title: string; company: string;
  eligibility: "" | "worldwide" | "regions" | "countries";
  eligibility_detail: string; job_type: string; category: string; salary: string;
  apply_method: "url" | "email"; apply_url: string; apply_email: string;
  description: string; submitter_email: string; is_remote: boolean;
  founder_name: string; founder_title: string; founder_email: string; founder_linkedin: string;
  hr_name: string; hr_title: string; hr_email: string; hr_linkedin: string;
};

const Submit = () => {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<"job" | "company">(
    searchParams.get("type") === "company" ? "company" : "job");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [published, setPublished] = useState<{ slug: string; title: string } | null>(null);
  const [form, setForm] = useState<FormState>({
    title: "", company: "", eligibility: "", eligibility_detail: "",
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
    try {
      const res = await api<{ ok: boolean; id: string; slug: string; checkout_url: string }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          title: d.title, company: d.company, location,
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

  return (
    <Layout>
      <StaticPageSeo path="/submit" />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>Post job / List company
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">
          {mode === "job" ? "Post a featured remote job" : "Get featured on Eplicant"}
        </h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] text-ink-2">
          {mode === "job"
            ? "Your job sits at the top of the board for 30 days for $25 via Gumroad — and for those 30 days applying is free for everyone: no membership gate on your apply link, founder/HR contacts or the resume check. Fully remote roles only — hybrid and on-site postings are removed."
            : "Show your company or product at the top of the job board for 30 days for $49 via Gumroad."}
        </p>
        <div className="mt-6 grid max-w-2xl grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-2" role="tablist" aria-label="What are you listing?">
          {([["job", Briefcase, "Post a job · $25"], ["company", Rocket, "List company · $49"]] as const).map(([k, Icon, text]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 font-semibold transition ${mode === k ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}>
              <Icon className="h-4 w-4 shrink-0" /> {text}
            </button>
          ))}
        </div>

        {mode === "company" ? (
          <div className="mt-8 max-w-2xl rounded-[10px] border border-border bg-card p-4 sm:p-5 md:p-6">
            <CompanyListingForm />
          </div>
        ) : published ? (
          <div className="mt-8 max-w-[640px] rounded-[10px] border border-green-700/30 bg-green-50 p-6" role="status">
            <CheckCircle2 className="h-8 w-8 text-green-700" aria-hidden="true" />
            <h2 className="mt-3 text-xl text-ink">Your listing is live</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              “{published.title}” is now published with its eligibility label, and
              candidates apply through your own link. Share it anywhere:
            </p>
            <p className="mt-3 break-all rounded-lg bg-white px-3 py-2.5 font-mono text-sm text-primary">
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
            <form onSubmit={onSubmit} noValidate className="min-w-0 rounded-[10px] border border-border bg-card p-4 sm:p-5 md:p-6">
              {(Object.keys(errors).length > 0 || serverError) && (
                <div id="form-errors" className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-destructive" role="alert">
                  <p className="font-semibold">Please fix the following:</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {serverError && <li>{serverError}</li>}
                    {Object.entries(errors).map(([k, msg]) => (
                      <li key={k}><a href={`#${k}`} className="underline underline-offset-2">{msg}</a></li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="title">Job title *</Label>
                  <Input id="title" value={form.title} onChange={(e) => update("title", e.target.value)}
                    placeholder="Programme Officer" required aria-invalid={!!errors.title}
                    aria-describedby={errors.title ? "title-error" : undefined} className={inputCls} />
                  {fieldError("title")}
                </div>
                <div>
                  <Label htmlFor="company">Company / organisation *</Label>
                  <Input id="company" value={form.company} onChange={(e) => update("company", e.target.value)}
                    placeholder="Acme Foundation" required aria-invalid={!!errors.company} className={inputCls} />
                  {fieldError("company")}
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
                <div className="sm:col-span-2">
                  <Label htmlFor="eligibility">Where may candidates live? *</Label>
                  <Select value={form.eligibility}
                    onValueChange={(v) => update("eligibility", v as FormState["eligibility"])}>
                    <SelectTrigger id="eligibility" className={inputCls}>
                      <SelectValue placeholder="Select eligibility" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="worldwide">Worldwide — anywhere</SelectItem>
                      <SelectItem value="regions">Named regions (e.g. EMEA, Americas)</SelectItem>
                      <SelectItem value="countries">Named countries</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    This becomes the eligibility label on your listing. Roles without
                    stated eligibility are labelled “eligibility not stated” and get
                    fewer qualified applicants — stating it is worth it.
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
                <div>
                  <Label htmlFor="salary">Salary range (optional)</Label>
                  <Input id="salary" value={form.salary} onChange={(e) => update("salary", e.target.value)}
                    placeholder="$60k–$80k" className={inputCls} />
                  <p className="mt-1.5 text-[13px] text-muted-foreground">Include the currency. Listings with salary get more applicants.</p>
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="apply_method">How should people apply? *</Label>
                  <Select value={form.apply_method}
                    onValueChange={(v) => update("apply_method", v as "url" | "email")}>
                    <SelectTrigger id="apply_method" className={inputCls}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="url">Through an application link</SelectItem>
                      <SelectItem value="email">By email only</SelectItem>
                    </SelectContent>
                  </Select>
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
                    <p className="mt-1.5 text-[13px] text-muted-foreground">
                      Applicants see an “Apply by email” button that opens a message to this address.
                    </p>
                    {fieldError("apply_email")}
                  </div>
                )}
                <div className="sm:col-span-2">
                  <Label htmlFor="description">Job description *</Label>
                  <Textarea id="description" rows={10} value={form.description}
                    onChange={(e) => update("description", e.target.value)}
                    placeholder={"Describe the role, responsibilities and requirements…\n\nLeave a blank line between paragraphs."}
                    required aria-invalid={!!errors.description} className="rounded-lg text-base" />
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    Plain text is fine — leave a blank line between paragraphs and your formatting is kept.
                  </p>
                  {fieldError("description")}
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="submitter_email">Your email *</Label>
                  <Input id="submitter_email" type="email" inputMode="email" value={form.submitter_email}
                    onChange={(e) => update("submitter_email", e.target.value)}
                    placeholder="you@example.com" required aria-invalid={!!errors.submitter_email} className={inputCls} />
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    Only used to manage your listing — never shown publicly.
                  </p>
                  {fieldError("submitter_email")}
                </div>
                <fieldset className="rounded-lg border border-border p-4 sm:col-span-2">
                  <legend className="px-1 font-semibold text-ink">Founder &amp; HR contacts (optional)</legend>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    Not mandatory — your job posts either way. If you share a founder or HR
                    contact, we show it free to everyone on your paid job page for the 30
                    featured days (and to Eplicant members after that). Only share details you are authorised to share, ideally
                    with the person's permission. See our <Link to="/privacy" className="font-medium text-primary hover:underline">privacy policy</Link>.
                  </p>
                  <div className="mt-4 grid gap-5 sm:grid-cols-2">
                    {([
                      ["founder", "Founder"], ["hr", "HR / hiring manager"],
                    ] as const).map(([role, label]) => (
                      <div key={role} className="grid gap-4">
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
                  </div>
                </fieldset>
                <div className="flex min-h-11 items-center gap-3 sm:col-span-2">
                  <Checkbox id="is_remote" className="shrink-0" checked={form.is_remote}
                    onCheckedChange={(v) => update("is_remote", !!v)} />
                  <Label htmlFor="is_remote" className="flex min-h-11 cursor-pointer items-center font-normal">
                    I confirm this role is fully remote *
                  </Label>
                </div>
                {fieldError("is_remote")}
              </div>
              <Button type="submit" disabled={submitting} className="mt-6 h-12 w-full rounded-lg text-[15px] font-semibold">
                {submitting ? "Opening Gumroad checkout…" : "Checkout · $25 for 30 days at the top"}
              </Button>
            </form>

            <aside className="min-w-0 rounded-[10px] bg-blue-50 p-5 sm:p-6" aria-label="What happens next">
              <h2 className="text-lg text-ink">What happens next</h2>
              <ol className="mt-4 list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-ink-2">
                <li>Pay $25 via Gumroad and your job publishes automatically at the top of the board for 30 days, labelled with the eligibility you stated. For those 30 days your apply link, founder/HR contacts and the resume check are free for every candidate — no membership gate.</li>
                <li>Candidates apply through your own link or email — Eplicant never sits between you and applicants.</li>
                <li>Listings are re-checked regularly; hybrid or on-site roles are removed.</li>
              </ol>
              <p className="mt-5 border-t border-primary/15 pt-4 text-[15px] leading-relaxed text-ink-2">
                <strong className="text-ink">Price: $25 for 30 days.</strong> One payment via
                Gumroad, no automatic renewal. Featured placement ends after 30 days.
              </p>
            </aside>
          </div>
        )}

        <ContentSections sections={SUBMIT_GUIDE} className="mt-14" />
      </div>
    </Layout>
  );
};

export default Submit;
