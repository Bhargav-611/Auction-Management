import React, { useCallback, useEffect, useState } from "react";
import { Percent, Save, Settings } from "lucide-react";
import {
  ApiError,
  CategoryItem,
  getAdminCommissionConfig,
  getAdminSettings,
  updateAdminCommissionConfig,
  updateAdminSettings,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminSettingsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [fetching, setFetching] = useState(true);
  const [updatedAt, setUpdatedAt] = useState("");

  // Platform settings
  const [maxKycResubmissions, setMaxKycResubmissions] = useState("3");
  const [maxProductResubmissions, setMaxProductResubmissions] = useState("3");
  const [minRegistrationHours, setMinRegistrationHours] = useState("1");
  const [minAuctionDurationMinutes, setMinAuctionDurationMinutes] = useState("15");
  const [maxAuctionDurationDays, setMaxAuctionDurationDays] = useState("30");
  const [minEligibleParticipants, setMinEligibleParticipants] = useState("1");
  const [reauctionLimitHours, setReauctionLimitHours] = useState("72");
  const [termsPolicy, setTermsPolicy] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Commission
  const [defaultCommission, setDefaultCommission] = useState("5");
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [savingCommission, setSavingCommission] = useState(false);

  const loadSettings = useCallback(async () => {
    setFetching(true);
    try {
      const [setRes, comRes] = await Promise.all([
        getAdminSettings(),
        getAdminCommissionConfig(),
      ]);
      if (setRes.data) {
        setMaxKycResubmissions(String(setRes.data.max_kyc_resubmissions));
        setMaxProductResubmissions(String(setRes.data.max_product_resubmissions));
        setMinRegistrationHours(String(setRes.data.min_registration_hours));
        setMinAuctionDurationMinutes(
          String(setRes.data.min_auction_duration_minutes)
        );
        setMaxAuctionDurationDays(String(setRes.data.max_auction_duration_days));
        setMinEligibleParticipants(String(setRes.data.min_eligible_participants));
        setReauctionLimitHours(String(setRes.data.reauction_limit_hours));
        setTermsPolicy(setRes.data.terms_policy || "");
        setUpdatedAt(setRes.data.updated_at || "");
      }
      if (comRes.data) {
        setDefaultCommission(String(comRes.data.default_commission_percentage));
        setCategories(comRes.data.categories || []);
      }
    } catch (err) {
      toast({
        title: "Failed to load platform settings",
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
      void loadSettings();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadSettings]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await updateAdminSettings({
        max_kyc_resubmissions: Number(maxKycResubmissions),
        max_product_resubmissions: Number(maxProductResubmissions),
        min_registration_hours: Number(minRegistrationHours),
        min_auction_duration_minutes: Number(minAuctionDurationMinutes),
        max_auction_duration_days: Number(maxAuctionDurationDays),
        min_eligible_participants: Number(minEligibleParticipants),
        reauction_limit_hours: Number(reauctionLimitHours),
        terms_policy: termsPolicy,
      });
      if (res.data?.updated_at) setUpdatedAt(res.data.updated_at);
      toast({ title: "Platform rules saved", variant: "success" });
    } catch (err) {
      toast({
        title: "Could not save settings",
        description: err instanceof ApiError ? err.message : "Check numeric bounds.",
        variant: "error",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveCommission(e: React.FormEvent) {
    e.preventDefault();
    setSavingCommission(true);
    try {
      const res = await updateAdminCommissionConfig({
        default_commission_percentage: Number(defaultCommission),
      });
      if (res.data) {
        setDefaultCommission(String(res.data.default_commission_percentage));
        setCategories(res.data.categories || []);
      }
      toast({ title: "Default commission updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Commission update failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setSavingCommission(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Platform Settings"
      pageSubtitle="Configure auction timing limits, resubmission quotas, commissions and terms."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : fetching ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2">
            <div className="mb-5 flex items-center justify-between border-b border-[var(--color-border)] pb-4">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-[var(--color-primary)]" />
                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  Auction & Compliance Rules
                </h2>
              </div>
              {updatedAt && (
                <span className="text-[11px] text-[var(--color-text-secondary)]">
                  Updated {formatDateTime(updatedAt)}
                </span>
              )}
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                    Max KYC Resubmissions
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxKycResubmissions}
                    onChange={(e) => setMaxKycResubmissions(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                    Max Product Resubmissions
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxProductResubmissions}
                    onChange={(e) => setMaxProductResubmissions(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                    Min Registration Hours Before Close
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={minRegistrationHours}
                    onChange={(e) => setMinRegistrationHours(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                    Min Auction Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minAuctionDurationMinutes}
                    onChange={(e) => setMinAuctionDurationMinutes(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                    Max Auction Duration (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxAuctionDurationDays}
                    onChange={(e) => setMaxAuctionDurationDays(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                    Min Eligible Participants
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minEligibleParticipants}
                    onChange={(e) => setMinEligibleParticipants(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                  Re-auction Eligibility Window (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  value={reauctionLimitHours}
                  onChange={(e) => setReauctionLimitHours(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                  Marketplace Terms & Conditions Policy
                </label>
                <textarea
                  rows={4}
                  value={termsPolicy}
                  onChange={(e) => setTermsPolicy(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
                <Button type="submit" loading={savingSettings}>
                  <Save className="h-4 w-4" />
                  Save Rules
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <div className="mb-5 flex items-center gap-2 border-b border-[var(--color-border)] pb-4">
              <Percent className="h-4 w-4 text-[var(--color-accent)]" />
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Commission Structure
              </h2>
            </div>

            <form onSubmit={handleSaveCommission} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-secondary)]">
                  Default Platform Commission (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.01"
                  value={defaultCommission}
                  onChange={(e) => setDefaultCommission(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                />
              </div>
              <Button type="submit" variant="accent" loading={savingCommission}>
                <Save className="h-4 w-4" />
                Update Commission
              </Button>
            </form>

            <div className="mt-6 border-t border-[var(--color-border)] pt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                Category Overrides ({categories.length})
              </h3>
              <ul className="space-y-1.5 text-xs">
                {categories.map((c) => (
                  <li
                    key={c.category_id}
                    className="flex items-center justify-between rounded-[var(--radius-sm)] bg-[var(--color-background)] px-3 py-2"
                  >
                    <span className="text-[var(--color-text)]">{c.category_name}</span>
                    <span className="font-mono font-medium text-[var(--color-primary)]">
                      {c.commission_percentage
                        ? `${c.commission_percentage}%`
                        : `${defaultCommission}% (default)`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
