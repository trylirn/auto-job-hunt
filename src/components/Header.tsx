import { Link, NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChevronRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ClerkProfileMenu, LegacyProfileMenu } from "@/components/ProfileMenu";
import { useAuthProviders } from "@/lib/auth-config";
import { ThemeMenu } from "@/components/ThemeMenu";

const NAV = [
  { to: "/", label: "Jobs", end: true },
  { to: "/remote-jobs", label: "Categories", end: false },
  { to: "/companies", label: "Companies", end: false },
  { to: "/events", label: "Events", end: false },
  { to: "/blog", label: "Blog", end: false },
  { to: "/tracker", label: "Tracker", end: false },
  { to: "/pricing", label: "Pricing", end: false },
];
const MOBILE_EXTRA = [
  { to: "/submit", label: "Post job / List company" },
  { to: "/resume-check", label: "AI resume check" },
  { to: "/faq", label: "FAQ" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

/** Logo always sits in a white tile — the PNG has a baked-in white background. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex min-h-11 shrink-0 items-center gap-2 sm:gap-2.5" aria-label="Eplicant home">
      <img src="/logo.png" alt="" width={36} height={36} fetchPriority="high" decoding="async"
        className="h-8 w-8 rounded-lg border border-border bg-white object-contain p-0.5 sm:h-9 sm:w-9" />
      <span className={cn("text-lg font-bold leading-none tracking-[-0.02em] sm:text-xl", light ? "text-white" : "text-ink")}>
        Eplicant
      </span>
    </Link>
  );
}

export function Header() {
  const { clerk } = useAuthProviders();
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);

  // Close the dropdown on outside tap, Escape, or growing past the
  // mobile breakpoint (where the inline nav takes over).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !menuBtn.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); menuBtn.current?.focus(); }
    };
    const mq = window.matchMedia("(min-width: 1280px)");
    const onMq = () => { if (mq.matches) setOpen(false); };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn("relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-medium transition-colors duration-150 hover:bg-muted/70 2xl:px-3.5 2xl:text-[15px]",
      isActive
        ? "text-ink after:absolute after:inset-x-2.5 after:bottom-1 after:h-[3px] after:rounded-full after:bg-accent 2xl:after:inset-x-3.5"
        : "text-muted-foreground hover:text-ink");

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn("flex min-h-12 items-center justify-between gap-3 rounded-xl px-3.5 text-[15px] transition-colors",
      isActive
        ? "bg-blue-50 font-semibold text-primary"
        : "font-medium text-ink hover:bg-muted/70 active:bg-muted");

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur">
      <div className="relative mx-auto flex h-14 w-full max-w-[1440px] flex-nowrap items-center justify-between gap-2 px-4 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3 xl:gap-4 2xl:gap-8">
          <Logo />
          <nav aria-label="Primary" className="hidden min-w-0 items-center gap-0.5 xl:flex 2xl:gap-1.5">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={(s) => cn(linkClass(s), "desktopClass" in item && item.desktopClass)}>{item.label}</NavLink>
            ))}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <Button asChild className="hidden h-10 whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold md:inline-flex 2xl:h-11 2xl:px-5">
            <Link to="/submit"><span className="2xl:hidden">Post a job</span><span className="hidden 2xl:inline">Post job / List company</span></Link>
          </Button>
          <ThemeMenu />
          {clerk ? <ClerkProfileMenu /> : <LegacyProfileMenu />}
          <button ref={menuBtn} type="button" aria-expanded={open}
            aria-haspopup="true" aria-controls="mobile-nav-menu"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setOpen((v) => !v)}
            className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:hidden",
              open && "bg-muted text-ink")}>
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>

        {open && (
          <nav ref={menuRef} id="mobile-nav-menu" aria-label="Mobile"
            className="absolute right-4 top-[calc(100%+0.5rem)] z-50 max-h-[calc(100dvh-5.5rem)] w-[min(20rem,calc(100vw-2rem))] origin-top-right overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-2 shadow-xl shadow-ink/10 animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150 sm:right-6 xl:hidden">
            <ul>
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end} className={mobileLinkClass}>
                    {item.label}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </NavLink>
                </li>
              ))}
            </ul>
            <ul className="mt-1.5 border-t border-border/70 pt-1.5">
              {MOBILE_EXTRA.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={mobileLinkClass}>
                    {item.label}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
