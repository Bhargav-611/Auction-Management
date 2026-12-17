"use client";

import React, { useEffect, useState } from "react";
import { Save, Settings } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import { ApiError, getAdminSettings, updateAdminSettings } from "@/lib/api";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

export default function AdminSettingsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [defaultCommission, setDefaultCommission] = useState("8");
  const [maxKycResubmissions, setMaxKycResubmissions] = useState("3");
  const [maxProductResubmissions, setMaxProductResubmissions] = useState("3");
  const [minRegHours, setMinRegHours] = useState("1");
  const [minAuctionMinutes, setMinAuctionMinutes] = useState("30");
  const [maxAuctionDays, setMaxAuctionDays] = useState("7");
  const [minParticipants, setMinParticipants] = useState("1");
  const [reauctionHours, setReauctionHours] = useState("24");
  const [termsPolicy, setTermsPolicy] = useState("");

  useEffect(() => {
    if (!user) return;
    getAdminSettings()
      .then((res) => {
        const s = res.data;
        if (s) {
          setDefaultCommission(String(s.default_commission_percentage));
          setMaxKycResubmissions(String(s.max_kyc_resubmissions));
          setMaxProductResubmissions(String(s.max_product_resubmissions));
          setMinRegHours(String(s.min_registration_hours));
          setMinAuctionMinutes(String(s.min_auction_duration_minutes));
          setMaxAuctionDays(String(s.max_auction_duration_days));
          setMinParticipants(String(s.min_eligible_participants));
          setReauctionHours(String(s.reauction_limit_hours));
          setTermsPolicy(s.terms_policy || "");
        }
      })
      .catch((err) => {
        toast({
          title: "Failed to load settings",
          description: err instanceof Error ? err.message : "Error.",
          variant: "error",
        });
      })
      .finally(() => setLoading(false));
  }, [toast, user]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAdminSettings({
        default_commission_percentage: Number(defaultCommission),
        max_kyc_resubmissions: Number(maxKycResubmissions),
        max_product_resubmissions: Number(maxProductResubmissions),
        min_registration_hours: Number(minRegHours),
        min_auction_duration_minutes: Number(minAuctionMinutes),
        max_auction_duration_days: Number(maxAuctionDays),
        min_eligible_participants: Number(minParticipants),
        reauction_limit_hours: Number(reauctionHours),
        terms_policy: termsPolicy.trim(),
      });
      toast({ title: "Platform settings saved", variant: "success" });
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Invalid settings.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Platform Rules & Policies"
      pageSubtitle="Configure global commission defaults, resubmission limits, auction durations, and terms."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2 border-b border-[var(--color-border)] pb-3">
            <Settings className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 className="text-base font-semibold">Global Configuration</h2>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Default Commission (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  required
                  value={defaultCommission}
                  onChange={(e) => setDefaultCommission(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max KYC Resubmissions</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  required
                  value={maxKycResubmissions}
                  onChange={(e) => setMaxKycResubmissions(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max Product Resubmissions</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  required
                  value={maxProductResubmissions}
                  onChange={(e) => setMaxProductResubmissions(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Reauction Cooldown (Hours)</label>
                <input
                  type="number"
                  min="0"
                  max="720"
                  required
                  value={reauctionHours}
                  onChange={(e) => setReauctionHours(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Min Registration Lead (Hours)</label>
                <input
                  type="number"
                  min="0"
                  max="720"
                  required
                  value={minRegHours}
                  onChange={(e) => setMinRegHours(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Min Auction Duration (Minutes)</label>
                <input
                  type="number"
                  min="1"
                  max="10080"
                  required
                  value={minAuctionMinutes}
                  onChange={(e) => setMinAuctionMinutes(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max Auction Duration (Days)</label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  required
                  value={maxAuctionDays}
                  onChange={(e) => setMaxAuctionDays(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Min Eligible Participants</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={minParticipants}
                  onChange={(e) => setMinParticipants(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Platform Terms &amp; Policy *</label>
              <textarea
                rows={5}
                required
                minLength={10}
                value={termsPolicy}
                onChange={(e) => setTermsPolicy(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" loading={saving}>
                <Save className="h-4 w-4" />
                Save Settings
              </Button>
            </div>
          </form>
        </Card>
      )}
    </DashboardShell>
  );
}
