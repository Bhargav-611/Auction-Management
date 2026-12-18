import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthUser, getCurrentUser, logoutUser } from "@/api";
import { useToast } from "@/components/ui/ToastProvider";

interface UseAuthGuardOptions {
  requiredRole?: "USER" | "ADMIN";
  redirectUnauthenticatedTo?: string;
}

export function useAuthGuard(options: UseAuthGuardOptions = {}) {
  const { requiredRole, redirectUnauthenticatedTo = "/auth?mode=login" } = options;
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const reloadUser = useCallback(async () => {
    try {
      const res = await getCurrentUser();
      if (!res.data) {
        navigate(redirectUnauthenticatedTo, { replace: true });
        return null;
      }
      if (requiredRole && res.data.role !== requiredRole) {
        navigate(res.data.role === "ADMIN" ? "/admin" : "/dashboard", {
          replace: true,
        });
        return null;
      }
      setUser(res.data);
      return res.data;
    } catch {
      navigate(redirectUnauthenticatedTo, { replace: true });
      return null;
    } finally {
      setLoading(false);
    }
  }, [navigate, redirectUnauthenticatedTo, requiredRole]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void reloadUser();
    }, 0);
    return () => window.clearTimeout(id);
  }, [reloadUser]);

  const handleLogout = useCallback(async () => {
    await logoutUser();
    toast({ title: "Signed out", variant: "info" });
    navigate("/auth?mode=login");
  }, [navigate, toast]);

  return { user, setUser, loading, reloadUser, handleLogout };
}
