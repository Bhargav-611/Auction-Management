import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import {
  ApiError,
  NotificationItem,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function NotificationsPage() {
  const { user, loading, handleLogout } = useAuthGuard();
  const { toast } = useToast();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setFetching(true);
    try {
      const res = await getNotifications();
      setItems(res.data || []);
    } catch (err) {
      toast({
        title: "Could not load notifications",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadNotifications]);

  async function handleMarkRead(notificationId: string | number) {
    try {
      await markNotificationRead(notificationId);
      setItems((prev) =>
        prev.map((n) =>
          String(n.notification_id) === String(notificationId)
            ? { ...n, is_read: true }
            : n
        )
      );
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof ApiError ? err.message : "Try again.",
        variant: "error",
      });
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast({ title: "All notifications marked read", variant: "success" });
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof ApiError ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setMarkingAll(false);
    }
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <DashboardShell
      user={user}
      pageTitle="Notifications"
      pageSubtitle="Live bid alerts, verification updates, order milestones and dispute activity."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--color-text-secondary)]">
              <strong className="text-[var(--color-text)]">{unreadCount}</strong> unread of{" "}
              <strong className="text-[var(--color-text)]">{items.length}</strong> total alerts
            </p>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={loadNotifications}>
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </Button>
              {unreadCount > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleMarkAllRead}
                  loading={markingAll}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark All Read
                </Button>
              )}
            </div>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <Card className="p-10 text-center">
              <Bell className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No notifications yet
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Auction events, verification decisions and order alerts will appear here.
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => (
                <Card
                  key={item.notification_id}
                  className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between ${
                    item.is_read
                      ? "bg-[var(--color-surface)]"
                      : "border-l-4 border-l-[var(--color-accent)] bg-[var(--color-surface)]"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {!item.is_read && (
                        <span
                          aria-label="Unread"
                          className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-accent)]"
                        />
                      )}
                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
                      {item.message}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">
                      {formatDateTime(item.created_at)}
                    </p>
                  </div>
                  {!item.is_read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkRead(item.notification_id)}
                      className="shrink-0"
                    >
                      Mark read
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
