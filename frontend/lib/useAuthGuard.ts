"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthUser, getCurrentUser, logoutUser } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";

interface UseAuthGuardOptions {
  requiredRole?: "USER" | "ADMIN";
  redirectUnauthenticatedTo?: string;
}

export function useAuthGuard(options: UseAuthGuardOptions = {}) {
  const { requiredRole, redirectUnauthenticatedTo = "/auth?mode=login" } = options;
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const reloadUser = useCallback(async () => {
    try {
      const res = await getCurrentUser();
      if (!res.data) {
        router.replace(redirectUnauthenticatedTo);
        return null;
      }
      if (requiredRole && res.data.role !== requiredRole) {
        router.replace(res.data.role === "ADMIN" ? "/admin" : "/dashboard");
        return null;
      }
      setUser(res.data);
      return res.data;
    } catch {
      router.replace(redirectUnauthenticatedTo);
      return null;
    } finally {
      setLoading(false);
    }
  }, [requiredRole, redirectUnauthenticatedTo, router]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void reloadUser();
    }, 0);
    return () => window.clearTimeout(id);
  }, [reloadUser]);

  const handleLogout = useCallback(async () => {
    await logoutUser();
    toast({ title: "Signed out", variant: "info" });
    router.push("/auth?mode=login");
  }, [router, toast]);

  return { user, setUser, loading, reloadUser, handleLogout };
}
