import { Link } from "react-router-dom";
import { Logo } from "@/components/Header";

const COLS: { title: string; links: { to: string; label: string }[] }[] = [
  { title: "Browse", links: [
    { to: "/", label: "Jobs" },
    { to: "/remote-jobs", label: "Categories" },
    { to: "/companies", label: "Companies" },
    { to: "/jobs/in", label: "Jobs by country" },
    { to: "/jobs/in/united-states", label: "United States" },
    { to: "/jobs/in/united-kingdom", label: "United Kingdom" },
    { to: "/jobs/in/usa-global", label: "Work from anywhere" },
  ]},
  { title: "Job seekers", links: [
    { to: "/newsletter", label: "Newsletter" },
    { to: "/blog", label: "Blog" },
    { to: "/tools", label: "Salary tools" },
    { to: "/faq", label: "FAQ" },
  ]},
  { title: "Employers", links: [
    { to: "/submit", label: "Post a job" },
    { to: "/contact", label: "Contact" },
  ]},
  { title: "Company", links: [
    { to: "/about", label: "About" },
    { to: "/terms", label: "Terms" },
    { to: "/privacy", label: "Privacy" },
  ]},
];

export function Footer() {
  return (
    <footer className="mt-20 bg-ink text-[#B9CCDD]">
      <div className="container py-14">
        <div className="grid gap-12 md:grid-cols-[1.4fr_2.4fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              Fully remote jobs, with where you can actually apply from stated up front.
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#8FA9BE]">
              Listings refresh every 2 hours from employers' own hiring systems.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.08em] text-white">{col.title}</h2>
                <ul className="space-y-2.5 text-sm">
                  {col.links.map((l) => (
                    <li key={l.to + l.label}><Link to={l.to} className="transition-colors hover:text-white">{l.label}</Link></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-[#8FA9BE] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Eplicant</p>
          <p>Apply on the employer's own site — Eplicant never asks for payment to apply.</p>
        </div>
      </div>
    </footer>
  );
}
