import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Briefcase,
  CreditCard,
  FileCheck2,
  FolderTree,
  Gavel,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { AuthUser, getUnreadNotificationCount } from "@/api";
import { createAuctionSocket } from "@/utils/socket";
import { useToast } from "@/components/ui/ToastProvider";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";

interface DashboardShellProps {
  user: AuthUser | null;
  pageTitle: string;
  pageSubtitle?: string;
  onLogout: () => void;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
  badgeCount?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export default function DashboardShell({
  user,
  pageTitle,
  pageSubtitle,
  onLogout,
  children,
}: DashboardShellProps) {
  const { pathname } = useLocation();
  const { toast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getUnreadNotificationCount()
      .then((res) => {
        if (!cancelled) {
          setUnreadCount(Number(res.data?.unread_count ?? 0));
        }
      })
      .catch(() => {});

    const socket = createAuctionSocket();
    socket.on("connect", () => {
      socket.emit("notification:subscribe");
    });
    socket.on("notification:new", (notif: { title?: string; message?: string }) => {
      setUnreadCount((c) => c + 1);
      if (notif?.title) {
        toast({
          title: notif.title,
          description: notif.message,
          variant: "info",
        });
      }
    });

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [user, toast]);

  const userSections: NavSection[] = [
    {
      title: "Marketplace",
      items: [
        { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
        { href: "/auctions", label: "Browse Auctions", icon: Store, matchPrefix: "/auctions" },
      ],
    },
    {
      title: "Buyer",
      items: [
        { href: "/buyer/bids", label: "Participations & Bids", icon: Gavel },
        {
          href: "/orders?tab=purchase",
          label: "Purchases & Tracking",
          icon: ShoppingBag,
          matchPrefix: "/orders",
        },
        { href: "/payments", label: "Payments & Invoices", icon: CreditCard },
      ],
    },
    {
      title: "Seller",
      items: [
        { href: "/seller/products", label: "My Products", icon: Package },
        { href: "/seller/auctions", label: "My Auctions", icon: Briefcase },
        { href: "/disputes", label: "Disputes", icon: Scale, matchPrefix: "/disputes" },
      ],
    },
    {
      title: "Account",
      items: [
        { href: "/kyc", label: "KYC, Address & Bank", icon: ShieldCheck, matchPrefix: "/kyc" },
        { href: "/profile", label: "Profile", icon: UserCog },
      ],
    },
  ];

  const adminSections: NavSection[] = [
    {
      title: "Admin Console",
      items: [
        { href: "/admin", label: "Overview", icon: LayoutDashboard },
        { href: "/admin/kyc", label: "KYC Review", icon: ShieldCheck },
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/experts", label: "Experts", icon: Award },
      ],
    },
    {
      title: "Monitoring",
      items: [
        { href: "/admin/products", label: "Products & Reports", icon: FileCheck2 },
        { href: "/admin/auctions", label: "Auctions Monitor", icon: Gavel },
        { href: "/admin/orders", label: "Orders & Shipments", icon: ShoppingBag },
        { href: "/admin/finance", label: "Finance & Settlements", icon: CreditCard },
        { href: "/admin/disputes", label: "Disputes", icon: ShieldAlert },
      ],
    },
    {
      title: "Governance",
      items: [
        { href: "/admin/reports", label: "Reports", icon: BarChart3 },
        { href: "/admin/settings", label: "Platform Settings", icon: Settings },
        { href: "/admin/categories", label: "Categories & Profile", icon: FolderTree },
      ],
    },
  ];

  const sections = user?.role === "ADMIN" ? adminSections : userSections;

  function isItemActive(item: NavItem): boolean {
    const cleanHref = item.href.split("?")[0];
    if (pathname === cleanHref) return true;
    if (item.matchPrefix && cleanHref !== "/admin" && cleanHref !== "/dashboard") {
      return pathname.startsWith(`${item.matchPrefix}/`);
    }
    return false;
  }

  const navContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--color-border)] px-4">
        <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-[var(--color-accent)]">
            <Gavel className="h-4 w-4" />
          </span>
          {!isCompact && (
            <span className="truncate font-serif text-base font-semibold text-[var(--color-primary)]">
              Voltage Bids
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden rounded-[var(--radius-sm)] p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] lg:inline-flex"
        >
          {isCompact ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav
        className="flex-1 space-y-4 overflow-y-auto p-3"
        aria-label="Dashboard navigation"
      >
        {sections.map((section) => (
          <div key={section.title}>
            {!isCompact && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                {section.title}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setMobileOpen(false)}
                    title={isCompact ? item.label : undefined}
                    className={`flex min-h-[38px] items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                        : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[var(--color-accent)]" : ""
                        }`}
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCompact &&
                      item.badgeCount !== undefined &&
                      item.badgeCount > 0 && (
                        <span className="rounded-full bg-[var(--color-accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-text-inverse)] tabular-nums">
                          {item.badgeCount > 99 ? "99+" : item.badgeCount}
                        </span>
                      )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[var(--color-border)] p-3">
        {!isCompact && user && (
          <div className="mb-2.5 rounded-[var(--radius-sm)] bg-[var(--color-bg)] px-3 py-2">
            <p className="truncate text-xs font-semibold text-[var(--color-text)]">
              {user.legal_first_name} {user.legal_last_name || ""}
            </p>
            <p className="truncate text-[11px] text-[var(--color-text-secondary)]">
              @{user.username} · {user.role}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onLogout}
          title={isCompact ? "Sign Out" : undefined}
          className="flex min-h-[38px] w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCompact && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <aside
        className={`hidden shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-150 lg:block print:hidden ${
          collapsed ? "w-[68px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(collapsed)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[var(--color-secondary)]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] border-r border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-drawer)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
              className="absolute top-4 right-3 rounded-[var(--radius-sm)] p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-[var(--color-text)] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-[var(--color-text)] sm:text-lg">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="hidden truncate text-xs text-[var(--color-text-secondary)] sm:block">
                  {pageSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {user && user.role === "USER" && (
              <StatusBadge
                status={user.kyc_status}
                label={`KYC: ${user.kyc_status.replace(/_/g, " ")}`}
              />
            )}
            {user && user.role === "ADMIN" && (
              <span className="hidden items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-primary)] sm:inline-flex">
                <Activity className="h-3 w-3 text-[var(--color-accent)]" />
                Administrator
              </span>
            )}
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-accent)] px-1 text-[10px] font-bold text-[var(--color-text-inverse)] tabular-nums">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
            {user && (
              <Link
                to={user.role === "ADMIN" ? "/admin/categories?tab=profile" : "/profile"}
                title={`${user.legal_first_name} ${user.legal_last_name || ""}`.trim() + ` (@${user.username}) · ${user.email}`}
                aria-label={`Logged in as ${user.username}`}
                className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-[10px] font-semibold text-[var(--color-accent)] uppercase">
                  {(user.legal_first_name?.[0] || user.username?.[0] || "U") +
                    (user.legal_last_name?.[0] || "")}
                </span>
                <span className="hidden max-w-[120px] truncate md:inline">
                  @{user.username}
                </span>
              </Link>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onLogout}
              className="hidden sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
