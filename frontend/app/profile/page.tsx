"use client";

import React, { useEffect, useState } from "react";
import { Building2, Save, UserCog } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiError,
  BankDetailsData,
  getMyBankDetails,
  updateMyBankDetails,
  updateMyProfile,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15";

export default function ProfilePage() {
  const { user, setUser, loading, handleLogout } = useAuthGuard();
  const { toast } = useToast();

  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [dob, setDob] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [bankInfo, setBankInfo] = useState<BankDetailsData | null>(null);
  const [accountHolder, setAccountHolder] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      setUsername(user.username);
      setFirstName(user.legal_first_name);
      setLastName(user.legal_last_name || "");
      setMobileNo(user.mobile_no);
      setDob(user.date_of_birth ? user.date_of_birth.slice(0, 10) : "");
    }, 0);

    if (user.role === "USER") {
      getMyBankDetails()
        .then((res) => {
          if (res.data) {
            setBankInfo(res.data);
            setAccountHolder(res.data.account_holder_name || "");
          }
        })
        .catch(() => {});
    }
    return () => window.clearTimeout(id);
  }, [user]);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateMyProfile({
        username: username.trim(),
        legal_first_name: firstName.trim(),
        legal_last_name: lastName.trim() || null,
        mobile_no: mobileNo.trim(),
        date_of_birth: dob || null,
      });
      if (res.data) setUser(res.data);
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

  async function handleBankSave(e: React.FormEvent) {
    e.preventDefault();
    setSavingBank(true);
    try {
      const res = await updateMyBankDetails({
        account_holder_name: accountHolder.trim(),
        ifsc_code: ifscCode.trim().toUpperCase(),
      });
      if (res.data) setBankInfo(res.data);
      setIfscCode("");
      toast({ title: "Bank payout details saved", variant: "success" });
    } catch (err) {
      toast({
        title: "Bank update failed",
        description: err instanceof ApiError ? err.message : "Invalid bank details.",
        variant: "error",
      });
    } finally {
      setSavingBank(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Profile & Payout Bank"
      pageSubtitle="Update personal contact details and settlement bank information."
      onLogout={handleLogout}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : !user ? null : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-[var(--color-accent)]" />
                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  Personal Profile
                </h2>
              </div>
              <StatusBadge status={user.status} />
            </div>

            <form onSubmit={handleProfileSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                    Legal First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                    Legal Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    required
                    value={mobileNo}
                    onChange={(e) => setMobileNo(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-text-secondary)]">
                  Registered Email (Read-only)
                </label>
                <input
                  type="email"
                  value={user.email}
                  disabled
                  className={`${INPUT_CLASS} bg-[var(--color-bg)] text-[var(--color-text-secondary)]`}
                />
              </div>

              <Button type="submit" variant="primary" loading={savingProfile}>
                <Save className="h-4 w-4" />
                Save Profile
              </Button>
            </form>
          </Card>

          {user.role === "USER" && (
            <Card className="p-6">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[var(--color-accent)]" />
                  <h2 className="text-base font-semibold text-[var(--color-text)]">
                    Settlement Bank Details
                  </h2>
                </div>
                {bankInfo?.has_bank_details && (
                  <StatusBadge status="APPROVED" label="On File" />
                )}
              </div>

              {bankInfo?.has_bank_details && (
                <div className="mt-4 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 text-xs">
                  <p>
                    <span className="text-[var(--color-text-secondary)]">Account Holder:</span>{" "}
                    <strong>{bankInfo.account_holder_name}</strong>
                  </p>
                  <p className="mt-1">
                    <span className="text-[var(--color-text-secondary)]">IFSC:</span>{" "}
                    <code className="font-mono">{bankInfo.masked_ifsc}</code>
                  </p>
                </div>
              )}

              <form onSubmit={handleBankSave} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                    Account Holder Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text)]">
                    IFSC Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HDFC0001234"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    className={`${INPUT_CLASS} font-mono uppercase`}
                  />
                </div>
                <Button type="submit" variant="secondary" loading={savingBank}>
                  <Save className="h-4 w-4" />
                  Update Bank Details
                </Button>
              </form>
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
