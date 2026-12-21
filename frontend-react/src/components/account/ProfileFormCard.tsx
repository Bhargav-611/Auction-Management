import React, { useEffect, useState } from "react";
import { Save, UserCog } from "lucide-react";
import { ApiError, AuthUser, updateMyProfile } from "@/api";
import { formatDateTime } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface ProfileFormCardProps {
  user: AuthUser;
  onUserUpdated: (user: AuthUser) => void;
}

export default function ProfileFormCard({
  user,
  onUserUpdated,
}: ProfileFormCardProps) {
  const { toast } = useToast();

  const [username, setUsername] = useState(user.username || "");
  const [legalFirstName, setLegalFirstName] = useState(user.legal_first_name || "");
  const [legalLastName, setLegalLastName] = useState(user.legal_last_name || "");
  const [mobileNo, setMobileNo] = useState(user.mobile_no || "");
  const [dateOfBirth, setDateOfBirth] = useState(
    user.date_of_birth ? String(user.date_of_birth).slice(0, 10) : ""
  );
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setUsername(user.username || "");
    setLegalFirstName(user.legal_first_name || "");
    setLegalLastName(user.legal_last_name || "");
    setMobileNo(user.mobile_no || "");
    setDateOfBirth(
      user.date_of_birth ? String(user.date_of_birth).slice(0, 10) : ""
    );
  }, [user]);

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
        onUserUpdated(res.data);
      }
      toast({ title: "Profile updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Profile update failed",
        description:
          err instanceof ApiError ? err.message : "Could not save profile.",
        variant: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  return (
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
  );
}
