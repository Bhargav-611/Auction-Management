import React, { useCallback, useEffect, useState } from "react";
import { Building2, CheckCircle2, Save, ShieldCheck, UserCog } from "lucide-react";
import {
  ApiError,
  BankDetailsData,
  getMyBankDetails,
  updateMyBankDetails,
  updateMyProfile,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function ProfilePage() {
  const { user, setUser, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [username, setUsername] = useState("");
  const [legalFirstName, setLegalFirstName] = useState("");
  const [legalLastName, setLegalLastName] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [bankData, setBankData] = useState<BankDetailsData | null>(null);
  const [bankLoading, setBankLoading] = useState(true);
  const [accountHolderName, setAccountHolderName] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  const syncUserFields = useCallback((u: typeof user) => {
    if (!u) return;
    setUsername(u.username || "");
    setLegalFirstName(u.legal_first_name || "");
    setLegalLastName(u.legal_last_name || "");
    setMobileNo(u.mobile_no || "");
    setDateOfBirth(u.date_of_birth ? String(u.date_of_birth).slice(0, 10) : "");
  }, []);

  const loadBank = useCallback(async () => {
    setBankLoading(true);
    try {
      const res = await getMyBankDetails();
      if (res.data) {
        setBankData(res.data);
        if (res.data.account_holder_name) {
          setAccountHolderName(res.data.account_holder_name);
        }
      }
    } catch {
      // Bank details only exist once KYC is started
    } finally {
      setBankLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      syncUserFields(user);
      void loadBank();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, syncUserFields, loadBank]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateMyProfile({
        username: username.trim(),
        legal_first_name: legalFirstName.trim(),
        legal_last_name: legalLastName.trim() || null,
        mobile_no: mobileNo.trim(),
        date_of_birth: dateOfBirth || null,
      });
      if (res.data) {
        setUser(res.data);
      }
      toast({ title: "Profile updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Profile update failed",
        description: err instanceof ApiError ? err.message : "Could not save profile.",
        variant: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    if (!accountHolderName.trim() || !ifscCode.trim()) {
      toast({
        title: "Required fields missing",
        description: "Account holder name and valid 11-character IFSC code are required.",
        variant: "warning",
      });
      return;
    }
    setSavingBank(true);
    try {
      const res = await updateMyBankDetails({
        account_holder_name: accountHolderName.trim(),
        ifsc_code: ifscCode.trim().toUpperCase(),
      });
      if (res.data) {
        setBankData(res.data);
      }
      setIfscCode("");
      toast({
        title: "Bank settlement details saved",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Failed to update bank details",
        description:
          err instanceof ApiError
            ? err.message
            : "Submit KYC first or check IFSC format (e.g. HDFC0001234).",
        variant: "error",
      });
    } finally {
      setSavingBank(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Profile & Bank Details"
      pageSubtitle="Manage your legal identity and seller settlement bank coordinates."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <div className="mb-5 flex items-center justify-between border-b border-[var(--color-border)] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] text-[var(--color-primary)]">
                  <UserCog className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[var(--color-text)]">
                    Personal Identity
                  </h2>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Email: {user.email}
                  </p>
                </div>
              </div>
              <StatusBadge status={user.status} />
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    Legal First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={legalFirstName}
                    onChange={(e) => setLegalFirstName(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    Legal Last Name
                  </label>
                  <input
                    type="text"
                    value={legalLastName}
                    onChange={(e) => setLegalLastName(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    required
                    value={mobileNo}
                    onChange={(e) => setMobileNo(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4">
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Member since {formatDateTime(user.created_at)}
                </p>
                <Button type="submit" loading={savingProfile}>
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <div className="mb-5 flex items-center justify-between border-b border-[var(--color-border)] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] text-[var(--color-primary)]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[var(--color-text)]">
                    Payout Bank Details
                  </h2>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Used for seller auction settlements
                  </p>
                </div>
              </div>
              <StatusBadge status={user.kyc_status} />
            </div>

            {bankLoading ? (
              <p className="text-sm text-[var(--color-text-secondary)]">
                Loading bank record...
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs">
                  {bankData?.has_bank_details ? (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 font-semibold text-[var(--color-success)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Bank coordinates on file
                      </p>
                      <p className="text-[var(--color-text)]">
                        Holder: <strong>{bankData.account_holder_name}</strong>
                      </p>
                      <p className="text-[var(--color-text-secondary)]">
                        IFSC: <span className="font-mono">{bankData.masked_ifsc}</span>
                      </p>
                    </div>
                  ) : (
                    <p className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      No bank details linked yet. Submit your KYC dossier first, or update below once created.
                    </p>
                  )}
                </div>

                <form onSubmit={handleSaveBank} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      required
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder="Full legal name matching bank passbook"
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={11}
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                      placeholder="e.g. HDFC0001234"
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm uppercase text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>

                  <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
                    <Button type="submit" variant="secondary" loading={savingBank}>
                      <Save className="h-4 w-4" />
                      Update Bank Details
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
