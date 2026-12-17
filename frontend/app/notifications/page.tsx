"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import {
  NotificationItem,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

export default function NotificationsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard();
  const { toast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getNotifications();
      setItems(res.data || []);
    } catch (err) {
      toast({
        title: "Failed to load notifications",
        description: err instanceof Error ? err.message : "Error loading alerts.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadNotifications, user]);

  async function handleReadOne(id: string | number) {
    try {
      await markNotificationRead(id);
      setItems((prev) =>
        prev.map((n) =>
          String(n.notification_id) === String(id) ? { ...n, is_read: true } : n
        )
      );
    } catch {}
  }

  async function handleReadAll() {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast({ title: "All notifications marked read", variant: "success" });
    } catch {} finally {
      setMarkingAll(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Notifications"
      pageSubtitle="Auction reminders, outbid alerts, verification updates, and settlements."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--color-text-secondary)]">
              {items.filter((i) => !i.is_read).length} unread notifications
            </p>
            {items.some((i) => !i.is_read) && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={markingAll}
                onClick={handleReadAll}
              >
                <CheckCheck className="h-4 w-4" />
                Mark All Read
              </Button>
            )}
          </div>

          {items.length === 0 ? (
            <Card className="p-8 text-center">
              <Bell className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                No notifications yet.
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {items.map((n) => (
                <Card
                  key={n.notification_id}
                  className={`p-4 transition-colors ${
                    n.is_read
                      ? ""
                      : "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/35"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        {n.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                        {n.message}
                      </p>
                      <p className="mt-2 text-[11px] text-[var(--color-text-secondary)]">
                        {formatDateTime(n.created_at)}
                      </p>
                    </div>
                    {!n.is_read && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleReadOne(n.notification_id)}
                      >
                        Mark Read
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
