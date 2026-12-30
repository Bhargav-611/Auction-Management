import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Gavel, Menu, X } from "lucide-react";
import { AuthUser, getCurrentUser, getStoredAccessToken } from "@/api";

export default function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (!getStoredAccessToken()) return;
    let cancelled = false;
    getCurrentUser()
      .then((res) => {
        if (!cancelled && res.data) {
          setUser(res.data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const workspaceHref = user?.role === "ADMIN" ? "/admin" : "/dashboard";

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-[var(--color-accent)]">
            <Gavel className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <span className="font-serif text-lg font-semibold tracking-tight text-[var(--color-primary)]">
              Voltage Bids
            </span>
            <span className="hidden text-[11px] tracking-wider text-[var(--color-text-secondary)] uppercase sm:block">
              Fine Collectibles &amp; Auctions
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 sm:flex" aria-label="Public navigation">
          <Link
            to="/auctions"
            className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            Auctions
          </Link>
          <Link
            to="/auctions?view=past-sales"
            className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            Past Sales
          </Link>
          {user ? (
            <>
              <Link
                to={user.role === "ADMIN" ? "/admin/categories?tab=profile" : "/profile"}
                title={`${user.legal_first_name} ${user.legal_last_name || ""}`.trim() + ` (@${user.username}) · ${user.email}`}
                aria-label={`Logged in as ${user.username}`}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-[10px] font-semibold text-[var(--color-accent)] uppercase">
                  {(user.legal_first_name?.[0] || user.username?.[0] || "U") +
                    (user.legal_last_name?.[0] || "")}
                </span>
                <span className="max-w-[120px] truncate">@{user.username}</span>
              </Link>
              <Link
                to={workspaceHref}
                className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-1.5 text-sm font-medium text-[var(--color-text-inverse)] transition-colors hover:bg-[var(--color-primary-hover)]"
              >
                {user.role === "ADMIN" ? "Admin Console" : "Dashboard"}
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/auth?mode=login"
                className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)]"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=register"
                className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-1.5 text-sm font-medium text-[var(--color-text-inverse)] transition-colors hover:bg-[var(--color-primary-hover)]"
              >
                Create Account
              </Link>
            </>
          )}
        </nav>

        {/* Mobile Drawer Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-[var(--color-text)] sm:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 sm:hidden">
          <div
            className="fixed inset-0 bg-[var(--color-secondary)]/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-drawer)]">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
              <span className="font-serif text-base font-semibold text-[var(--color-primary)]">
                Voltage Bids
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-[var(--radius-sm)] p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-5 flex flex-col gap-2">
              <Link
                to="/auctions"
                onClick={() => setMobileOpen(false)}
                className="min-h-[42px] flex items-center rounded-[var(--radius-sm)] px-3 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
              >
                Browse Auctions
              </Link>
              <Link
                to="/auctions?view=past-sales"
                onClick={() => setMobileOpen(false)}
                className="min-h-[42px] flex items-center rounded-[var(--radius-sm)] px-3 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
              >
                Past Sales
              </Link>
              {user ? (
                <>
                  <Link
                    to={user.role === "ADMIN" ? "/admin/categories?tab=profile" : "/profile"}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[42px] items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm font-medium text-[var(--color-text)]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-[10px] font-semibold text-[var(--color-accent)] uppercase">
                      {(user.legal_first_name?.[0] || user.username?.[0] || "U") +
                        (user.legal_last_name?.[0] || "")}
                    </span>
                    <span className="truncate">@{user.username}</span>
                  </Link>
                  <Link
                    to={workspaceHref}
                    onClick={() => setMobileOpen(false)}
                    className="min-h-[42px] flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3 text-sm font-medium text-[var(--color-text-inverse)]"
                  >
                    {user.role === "ADMIN" ? "Admin Console" : "Dashboard"}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/auth?mode=login"
                    onClick={() => setMobileOpen(false)}
                    className="min-h-[42px] flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-sm font-medium text-[var(--color-text)]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/auth?mode=register"
                    onClick={() => setMobileOpen(false)}
                    className="min-h-[42px] flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3 text-sm font-medium text-[var(--color-text-inverse)]"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
