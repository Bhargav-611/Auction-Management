import AuthView from "@/components/auth/AuthView";

export default function AuthPage({
  initialMode = "login",
}: {
  initialMode?: "login" | "register";
}) {
  return <AuthView initialMode={initialMode} />;
}
