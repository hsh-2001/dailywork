"use client";

import { Button } from "antd";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { authSessionQueryKey, useAuthSession } from "@/modules/auth/hooks/auth-session.hook";
import { signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/modules/auth/server/firebase";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function AuthControls({ variant = "compact" }: { variant?: "compact" | "settings" }) {
  const { t } = useLanguage();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: user } = useAuthSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  if (!user) return null;
  const handleSignOut = async () => {
    setIsSigningOut(true);
    setSignOutError("");
    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST" });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(result?.message || "Unable to sign out. Please try again.");
      }
      await signOut(getFirebaseAuth()).catch(() => undefined);
      queryClient.setQueryData(authSessionQueryKey, null);
      router.replace("/auth/sign-in");
      router.refresh();
    } catch (cause) {
      setSignOutError(cause instanceof Error ? cause.message : "Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  return <div className={`flex ${variant === "settings" ? "w-full items-center justify-between gap-4" : "shrink-0 items-center gap-2"}`}>
    <div className="min-w-0">
      {variant === "settings" && <span className="block text-sm font-medium text-slate-800">{t("Account")}</span>}
      <span className={`block truncate text-xs text-slate-500 ${variant === "compact" ? "hidden max-w-40 sm:block" : "mt-0.5"}`}>{user.name || user.email}</span>
      {signOutError && <span role="alert" className="mt-1 block text-xs text-red-600">{t(signOutError)}</span>}
    </div>
    <Button
      type={variant === "settings" ? "default" : "text"}
      size={variant === "settings" ? "middle" : "small"}
      icon={<LogOut size={16} />}
      onClick={handleSignOut}
      loading={isSigningOut}
      aria-label={t("Sign out")}
      title={t("Sign out")}
      className={variant === "settings" ? "shrink-0" : "text-slate-500! hover:text-slate-900!"}
    >
      {variant === "settings" ? t("Sign out") : null}
    </Button>
  </div>;
}
