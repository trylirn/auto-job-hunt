import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, LogOut, Settings, UserRound } from "lucide-react";
import { useClerk, useUser } from "@clerk/clerk-react";
import { useMe } from "@/hooks/useMembership";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Eplicant's own profile menu (avatar + dropdown): identity header,
 * Manage account, Account and billing (payments/unsubscribe), Sign
 * out. Works with Clerk when configured, otherwise the legacy
 * session auth. Non-members also get the orange Unlock button.
 */
function Avatar({ name, email, src }: { name?: string | null; email: string; src?: string | null }) {
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();
  return src ? (
    <img src={src} alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover" />
  ) : (
    <span aria-hidden="true"
      className="grid h-9 w-9 place-items-center rounded-full bg-[#F17821] text-sm font-bold text-white">
      {initial}
    </span>
  );
}

function Menu({ name, email, avatar, member, onManage, onSignOut }: {
  name?: string | null; email: string; avatar?: string | null; member?: boolean;
  onManage: () => void; onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 text-left text-[15px] font-medium text-ink transition-colors hover:bg-muted/70";
  return (
    <div className="flex shrink-0 items-center gap-2">
      {!member && (
        <Link to="/pricing"
          className="hidden h-11 items-center whitespace-nowrap rounded-full bg-[#F17821] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#d96a1a] sm:inline-flex">
          Unlock for $20/month
        </Link>
      )}
      <div ref={ref} className="relative">
        <button type="button" aria-expanded={open} aria-haspopup="menu"
          aria-label="Your account menu" onClick={() => setOpen((v) => !v)}
          className="grid h-11 w-11 place-items-center rounded-full transition-shadow hover:ring-2 hover:ring-[#F17821]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar name={name} email={email} src={avatar} />
        </button>
        {open && (
          <div role="menu" aria-label="Account"
            className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(19rem,calc(100vw-2rem))] origin-top-right rounded-2xl border border-border bg-card p-2 shadow-xl shadow-ink/10 animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150">
            <div className="flex items-center gap-3 px-3.5 py-3">
              <Avatar name={name} email={email} src={avatar} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-ink">{name || "Your account"}</p>
                <p className="truncate text-sm text-muted-foreground">{email}</p>
              </div>
            </div>
            <div className="border-t border-border/70 pt-1.5">
              <button type="button" role="menuitem" className={item}
                onClick={() => { setOpen(false); onManage(); }}>
                <Settings className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
                Manage account
              </button>
              <Link role="menuitem" to="/profile#payments" className={item} onClick={() => setOpen(false)}>
                <CreditCard className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
                Account and billing
              </Link>
            </div>
            <div className="mt-1.5 border-t border-border/70 pt-1.5">
              <button type="button" role="menuitem" className={cn(item, "text-red-700 hover:bg-red-50")}
                onClick={() => { setOpen(false); onSignOut(); }}>
                <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SignedOut() {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Link to="/pricing"
        className="hidden h-11 items-center whitespace-nowrap rounded-full bg-[#F17821] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#d96a1a] sm:inline-flex">
        Unlock for $20/month
      </Link>
      <Link to="/login" aria-label="Sign in"
        className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[15px] font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-ink">
        <UserRound className="h-5 w-5" aria-hidden="true" />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    </div>
  );
}

/** Clerk-backed menu: identity/sign-out/profile from Clerk. */
export function ClerkProfileMenu() {
  const { user, isLoaded } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  if (!isLoaded) return <span className="h-11 w-11 shrink-0" aria-hidden="true" />;
  if (!user) return <SignedOut />;
  return (
    <Menu
      name={user.fullName || me?.display_name}
      email={user.primaryEmailAddress?.emailAddress || me?.email || ""}
      avatar={user.imageUrl || me?.avatar_url}
      member={me?.member}
      onManage={() => openUserProfile()}
      onSignOut={async () => { await signOut(); await qc.invalidateQueries({ queryKey: ["me"] }); navigate("/"); }}
    />
  );
}

/** Legacy session-auth menu (fallback until Clerk keys are set). */
export function LegacyProfileMenu() {
  const { data: me, isLoading } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  if (isLoading) return <span className="h-11 w-11 shrink-0" aria-hidden="true" />;
  if (!me) return <SignedOut />;
  return (
    <Menu
      name={me.display_name}
      email={me.email}
      avatar={me.avatar_url}
      member={me.member}
      onManage={() => navigate("/profile")}
      onSignOut={async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => {});
        await qc.invalidateQueries({ queryKey: ["me"] });
        navigate("/");
      }}
    />
  );
}
