import { Link, NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const NAV = [
  { to: "/", label: "Jobs", end: true },
  { to: "/remote-jobs", label: "Categories", end: false },
  { to: "/companies", label: "Companies", end: false },
  { to: "/blog", label: "Blog", end: false },
];
const MOBILE_EXTRA = [
  { to: "/newsletter", label: "Newsletter" },
  { to: "/faq", label: "FAQ" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

/** Logo always sits in a white tile — the PNG has a baked-in white background. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Eplicant home">
      <img src="/logo.png" alt="" width={36} height={36} fetchPriority="high" decoding="async"
        className="h-9 w-9 rounded-lg border border-border bg-white object-contain p-0.5" />
      <span className={cn("text-xl font-bold leading-none tracking-[-0.02em]", light ? "text-white" : "text-ink")}>
        Eplicant
      </span>
    </Link>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn("relative px-3 py-2 text-[15px] font-medium transition-colors duration-150",
      isActive
        ? "text-ink after:absolute after:inset-x-3 after:-bottom-[13px] after:h-[3px] after:rounded-full after:bg-accent"
        : "text-muted-foreground hover:text-ink");

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card">
      <div className="container flex h-[60px] items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <Logo />
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>{item.label}</NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <NavLink to="/newsletter"
            className={({ isActive }) => cn("hidden px-3 py-2 text-[15px] font-medium lg:block",
              isActive ? "text-ink" : "text-muted-foreground hover:text-ink")}>
            Newsletter
          </NavLink>
          <Button asChild className="h-10 rounded-lg px-[18px] text-[15px] font-semibold">
            <Link to="/submit">Post a job</Link>
          </Button>
          <button ref={menuBtn} type="button" aria-expanded={open}
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-2.5 text-muted-foreground hover:bg-muted hover:text-ink md:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Mobile" className="border-t border-border bg-card md:hidden">
          <ul className="container py-2">
            {[...NAV, ...MOBILE_EXTRA].map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={"end" in item ? Boolean(item.end) : false}
                  onClick={() => { setOpen(false); menuBtn.current?.focus(); }}
                  className={({ isActive }) => cn("flex h-12 items-center border-b border-border/60 text-[15px] font-medium last:border-0",
                    isActive ? "text-primary" : "text-ink")}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
