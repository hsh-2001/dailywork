"use client";

import { Switch, notification } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthSession, authSessionQueryKey } from "@/hooks/auth-session.hook";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function BonusPreference() {
  const session = useAuthSession();
  const queryClient = useQueryClient();
  const { t } = useLanguage();
  const enabled = session.data?.isUseBonus ?? true;

  async function save(isUseBonus: boolean) {
    try {
      const response = await fetch("/api/v1/user-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isUseBonus }),
      });
      if (!response.ok) throw new Error("Unable to save bonus preference");
      await queryClient.invalidateQueries({ queryKey: authSessionQueryKey });
      notification.success({ title: t("Bonus preference saved.") });
    } catch {
      notification.error({ title: t("Unable to save bonus preference.") });
    }
  }

  return (
    <section className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-medium text-slate-800">{t("Bonus features")}</h2>
        <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{t("Show bonus estimates in the dashboard and bonus report.")}</p>
      </div>
      <Switch aria-label={t("Use bonus features")} checked={enabled} loading={session.isLoading} onChange={save} />
    </section>
  );
}
