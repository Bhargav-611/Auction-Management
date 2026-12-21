import { useAuthGuard } from "@/hooks/useAuthGuard";
import DashboardShell from "@/components/layout/DashboardShell";
import ProfileFormCard from "@/components/account/ProfileFormCard";
import { DashboardSkeleton } from "@/components/ui/Skeleton";

export default function ProfilePage() {
  const { user, setUser, loading, handleLogout } = useAuthGuard();

  return (
    <DashboardShell
      user={user}
      pageTitle="Profile"
      pageSubtitle="Manage your personal identity and contact details."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="max-w-2xl">
          <ProfileFormCard user={user} onUserUpdated={setUser} />
        </div>
      )}
    </DashboardShell>
  );
}
