import { Suspense } from "react";
import AuthView from "@/components/AuthView";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-400">
          Loading registration...
        </div>
      }
    >
      <AuthView initialMode="register" />
    </Suspense>
  );
}
