import { Briefcase, Building2, Globe, Linkedin, Lock, Mail, MapPin, Users } from "lucide-react";
import type { CompanySummary, Founder } from "@/hooks/useJobs";
import { LockCta } from "@/pages/Pricing";

/**
 * Prominent contacts panel on every company page and job page.
 * HR-first (Isaac, 2026-12-24): HR/people contacts are the contact
 * shown; founders appear only as a fallback when a company has no HR
 * contact yet (small companies). Within a person, email shows before
 * LinkedIn. Business contacts (website, company LinkedIn, careers,
 * office) are public; HR/founder email/LinkedIn are members-only —
 * the API strips them for non-members (contact_locked), so this only
 * ever renders a blurred preview for them. Exception: on a paid $25
 * featured job (company.free_for_all) contacts are free for everyone
 * for the 30 featured days. Sections render even when a
 * company has no researched contacts yet, honestly labelled.
 */
function PersonList({ people, compact, kind }: { people: Founder[]; compact: boolean; kind: string }) {
  return (
    <ul className={`mt-3 grid gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
      {people.map((f) => (
        <li key={f.name} className="rounded-lg border border-border bg-card p-4">
          <span className="font-semibold text-ink">{f.name}</span>
          {f.title && <span className="block text-[13px] text-muted-foreground">{f.title}</span>}
          {f.contact_locked ? (
            <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm" aria-label={`${kind} contact locked for members`}>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Linkedin className="h-4 w-4" aria-hidden="true" />
                <span className="select-none blur-[3px]" aria-hidden="true">linkedin.com/in/contact</span>
              </span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span className="select-none blur-[3px]" aria-hidden="true">name@company.com</span>
              </span>
              <Lock className="h-4 w-4 text-orange-700" aria-hidden="true" />
            </span>
          ) : (
            <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
              {f.email
                ? <a href={`mailto:${f.email}`} className="inline-flex min-h-11 items-center gap-1 break-all font-medium text-primary hover:underline"><Mail className="h-4 w-4 shrink-0" aria-hidden="true" />{f.email}</a>
                : <span className="text-muted-foreground">Email not listed yet</span>}
              {f.linkedin_url
                ? <a href={f.linkedin_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-medium text-primary hover:underline"><Linkedin className="h-4 w-4" aria-hidden="true" />LinkedIn profile</a>
                : <span className="text-muted-foreground">LinkedIn not listed yet</span>}
              {f.email && f.email_label && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${f.email_label === "likely" ? "bg-amber-50 text-amber-700" : "bg-muted"}`}>
                  {f.email_label === "likely" ? "Likely — not confirmed" : f.email_label === "verified" ? "Verified" : "Published"}
                </span>
              )}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function PeopleSection({ title, people, name, locked, compact }: {
  title: string; people: Founder[]; name: string; locked: boolean; compact: boolean;
}) {
  const kind = title.startsWith("Founders") ? "Founder" : "HR";
  return (
    <div className="mt-5">
      <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {people.length > 0 ? (
        <PersonList people={people} compact={compact} kind={kind} />
      ) : (
        <div className="mt-3 rounded-lg border border-dashed border-border bg-card p-4 text-sm text-ink-2">
          {locked ? (
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Linkedin className="h-4 w-4" aria-hidden="true" />
                <span className="select-none blur-[3px]" aria-hidden="true">linkedin.com/in/contact</span>
              </span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span className="select-none blur-[3px]" aria-hidden="true">name@company.com</span>
              </span>
              <span>{kind} contacts for {name} are coming soon — we are rolling contacts out in batches, company by company.</span>
            </p>
          ) : (
            <p>{kind} contacts for {name} are coming soon — contacts are rolling out in batches, and this company has not been added yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

export function FoundersContacts({ company, name, compact = false }: {
  company?: CompanySummary | null;
  name: string;
  compact?: boolean;
}) {
  const founders = company?.founders ?? [];
  const hiringManagers = company?.hiring_managers ?? [];
  const freeForAll = !!company?.free_for_all;
  const locked = !freeForAll && ([...founders, ...hiringManagers].some((f) => f.contact_locked) || company?.member === false);
  const business = [
    company?.website_url && { label: "Company website", href: company.website_url, Icon: Globe },
    company?.linkedin_url && { label: "Company LinkedIn", href: company.linkedin_url, Icon: Linkedin },
    company?.careers_url && { label: "Careers page", href: company.careers_url, Icon: Briefcase },
  ].filter(Boolean) as { label: string; href: string; Icon: typeof Globe }[];
  const place = company?.office_address || [company?.city, company?.country].filter(Boolean).join(", ");

  return (
    <section aria-labelledby="founders-contacts"
      className="rounded-xl border-2 border-[#FF6B35]/60 bg-orange-50/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="founders-contacts" className="flex items-center gap-2 text-[1.375rem] font-bold text-ink">
            <Users className="h-6 w-6 text-[#E06A14]" aria-hidden="true" />
            HR contacts
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            {locked
              ? `HR contacts at ${name} are members-only where available. Contacts are coming soon for more companies, rolling out in batches.`
              : freeForAll
                ? `HR contacts at ${name} are free for everyone on this featured job, where available — no membership needed.`
                : `HR contacts at ${name}, unlocked for you where available. More companies are coming soon as contacts roll out in batches.`}
          </p>
        </div>
        {company === undefined ? null : locked
          ? <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6B35]/15 px-3 py-1 text-xs font-bold text-orange-700"><Lock className="h-3.5 w-3.5" aria-hidden="true" />Members only</span>
          : <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">{freeForAll ? "Free on this job" : "Unlocked"}</span>}
      </div>

      {(business.length > 0 || place) && (
        <div className="mt-4 rounded-lg border border-border bg-card p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            <Building2 className="h-4 w-4" aria-hidden="true" />Business contact
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-medium">
            {business.map(({ label, href, Icon }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-primary hover:underline">
                <Icon className="h-4 w-4" aria-hidden="true" />{label}
              </a>
            ))}
            {place && (
              <span className="inline-flex min-h-11 items-center gap-1.5 text-ink-2">
                <MapPin className="h-4 w-4" aria-hidden="true" />{place}
              </span>
            )}
          </div>
        </div>
      )}

      {company === undefined ? (
        <p className="mt-4 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground" aria-busy="true">Loading HR and business contacts…</p>
      ) : (
        <>
          {hiringManagers.length > 0 ? (
            <PeopleSection title="HR / people team" people={hiringManagers} name={name} locked={locked} compact={compact} />
          ) : founders.length > 0 ? (
            <PeopleSection title="Founders (no HR contact yet)" people={founders} name={name} locked={locked} compact={compact} />
          ) : (
            <PeopleSection title="HR / people team" people={hiringManagers} name={name} locked={locked} compact={compact} />
          )}
        </>
      )}

      {locked && company !== undefined && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <LockCta what="HR contacts where available" />
          <span className="text-sm text-muted-foreground">From $6 for 7 days — apply links unlock too.</span>
        </div>
      )}
      <p className="mt-3 text-[13px] text-muted-foreground">
        Email labels: <strong>Published</strong> = listed on the company's own website.{" "}
        <strong>Verified</strong> = the mail server accepted the address and the domain is not catch-all.{" "}
        <strong>Likely — not confirmed</strong> = worked out from the company's email pattern; it has not been
        confirmed, so it may bounce or reach the wrong person. If your details appear here and you want them
        corrected or removed, email{" "}
        <a href="mailto:hello@eplicant.com?subject=Contact%20correction%20or%20removal" className="font-medium text-primary hover:underline">hello@eplicant.com</a>.
      </p>
    </section>
  );
}
