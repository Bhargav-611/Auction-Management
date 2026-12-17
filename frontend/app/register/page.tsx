import { Suspense } from "react";
import AuthView from "@/components/AuthView";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] text-sm text-[var(--color-text-secondary)]">
          Loading registration...
        </div>
      }
    >
      <AuthView initialMode="register" />
    </Suspense>
  );
}
