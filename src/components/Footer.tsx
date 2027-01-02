import { Link } from "react-router-dom";
import { Logo } from "@/components/Header";

const COLS: { title: string; links: { to: string; label: string }[] }[] = [
  { title: "Browse", links: [
    { to: "/", label: "Jobs" },
    { to: "/remote-jobs", label: "Categories" },
    { to: "/companies", label: "Companies hiring remotely" },
    { to: "/jobs/in", label: "Remote jobs by country" },
    { to: "/remote-jobs-worldwide", label: "Remote jobs open worldwide" },
    { to: "/remote-jobs-with-salary", label: "Remote jobs with salary stated" },
    { to: "/jobs/in/united-states", label: "Remote jobs in the United States" },
    { to: "/jobs/in/united-kingdom", label: "Remote jobs in the United Kingdom" },
    { to: "/remote-jobs/level/entry-level", label: "Entry-level remote jobs" },
    { to: "/jobs/in/nigeria", label: "Remote jobs in Nigeria" },
  ]},
  { title: "By continent", links: [
    { to: "/remote-jobs-in-europe", label: "Remote jobs in Europe" },
    { to: "/remote-jobs-in-asia", label: "Remote jobs in Asia" },
    { to: "/remote-jobs-in-north-america", label: "Remote jobs in North America" },
    { to: "/remote-jobs-in-south-america", label: "Remote jobs in South America" },
    { to: "/remote-jobs-in-oceania", label: "Remote jobs in Oceania" },
    { to: "/remote-jobs-for-africans", label: "Remote jobs for Africans" },
  ]},
  { title: "Job seekers", links: [
    { to: "/newsletter", label: "Newsletter" },
    { to: "/blog", label: "Blog" },
    { to: "/events", label: "Remote work events" },
    { to: "/tools", label: "Salary tools" },
    { to: "/resume-check", label: "AI resume check" },
    { to: "/tracker", label: "Job tracker" },
    { to: "/faq", label: "FAQ" },
    { to: "/answers", label: "Is Eplicant legit?" },
    { to: "/statistics", label: "Remote work statistics" },
    { to: "/pricing", label: "Pricing" },
  ]},
  { title: "Employers", links: [
    { to: "/submit", label: "Post job / List company" },
    { to: "/events#submit-event", label: "Submit an event" },
    { to: "/contact", label: "Contact" },
  ]},
  { title: "Compare", links: [
    { to: "/alternatives", label: "Alternatives compared" },
    { to: "/vs/remotive", label: "Eplicant vs Remotive" },
    { to: "/vs/remoteok", label: "Eplicant vs Remote OK" },
    { to: "/vs/we-work-remotely", label: "Eplicant vs We Work Remotely" },
    { to: "/vs/wellfound", label: "Eplicant vs Wellfound" },
  ]},
  { title: "Company", links: [
    { to: "/about", label: "About" },
    { to: "/write-for-us", label: "Write for us" },
    { to: "/terms", label: "Terms" },
    { to: "/privacy", label: "Privacy" },
  ]},
];

const BADGES: { href: string; src: string; alt: string }[] = [
  { href: "https://twelve.tools", src: "https://twelve.tools/badge0-white.svg", alt: "Featured on Twelve Tools" },
  { href: "https://saaslineup.com/product/eplicant?ref=badge", src: "https://saaslineup.com/badge/eplicant.svg", alt: "Featured on SaaS Lineup" },
  { href: "https://thedevtoolsdir.com/product/eplicant?ref=badge", src: "https://thedevtoolsdir.com/badge/eplicant.svg", alt: "Featured on The Dev Tools Dir" },
  { href: "https://themicrosaasdir.com/product/eplicant?ref=badge", src: "https://themicrosaasdir.com/badge/eplicant.svg", alt: "Featured on The Micro SaaS Dir" },
  { href: "https://tooldirs.com", src: "https://tooldirs.com/badge/badge_dark.svg", alt: "Featured on ToolDirs" },
  { href: "https://saascubes.com", src: "https://saascubes.com/images/badges/badge-light.png", alt: "Featured on SaaS Cubes" },
];

export function Footer() {
  return (
    <footer className="mt-14 bg-[hsl(206_57%_12.5%)] dark:bg-card md:mt-20 text-[#B9CCDD]">
      <div className="container py-10 md:py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_2.4fr] md:gap-12">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              A global fully remote job board, with where you can actually apply from stated up front.
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#8FA9BE]">
              Listings refresh regularly from employers' own hiring systems.
            </p>
            <p className="mt-3 text-sm">
              <a href="mailto:trylirn@gmail.com" className="transition-colors hover:text-white">trylirn@gmail.com</a>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 xl:grid-cols-6 sm:gap-8">
            {COLS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.08em] text-white">{col.title}</h2>
                <ul className="text-sm">
                  {col.links.map((l) => (
                    <li key={l.to + l.label}><Link to={l.to} className="flex min-h-11 items-center transition-colors hover:text-white">{l.label}</Link></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-12 border-t border-white/10 pt-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-white">Featured on</p>
          <div className="featured-marquee" aria-label="Featured on">
            <div className="featured-marquee-track">
              {[0, 1].map((half) => (
                <div key={half} className="featured-marquee-group" aria-hidden={half === 1 || undefined}>
                  {[...BADGES, ...BADGES].map((b, i) => {
                    // Marquee repeats badges for the loop; only the first
                    // set is a real (dofollow, focusable) link so crawlers
                    // do not see 24 duplicate directory links per page.
                    const duplicate = half === 1 || i >= BADGES.length;
                    return (
                    <a
                      key={`${half}-${i}-${b.href}`}
                      href={b.href}
                      target="_blank"
                      rel={duplicate ? "nofollow" : "dofollow"}
                      tabIndex={duplicate ? -1 : undefined}
                      aria-hidden={duplicate || undefined}
                      className="inline-flex min-h-11 shrink-0 items-center"
                    >
                      <img src={b.src} alt={duplicate ? "" : b.alt} height={40} loading="lazy" className="h-10 w-auto max-w-none" />
                    </a>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-[#8FA9BE] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Eplicant</p>
          <p>Apply on the employer's own site — Eplicant never asks for payment to apply.</p>
        </div>
      </div>
    </footer>
  );
}
