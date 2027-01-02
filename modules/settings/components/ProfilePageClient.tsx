"use client";

import Link from "next/link";
import { Alert, Skeleton } from "antd";
import { ArrowLeft, UserRound } from "lucide-react";
import ProfileSettings from "@/modules/auth/components/ProfileSettings";
import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function ProfilePage() {
  const { t } = useLanguage();
  const userQuery = useAuthSession();
  const user = userQuery.data;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/settings" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft size={14} aria-hidden="true" /> {t("Settings")}
        </Link>
        <div className="mt-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{t("Your account")}</p>
          <h1 className="mt-0.5 text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">{t("Profile")}</h1>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500 sm:text-sm">{t("Manage your profile details.")}</p>
        </div>

        {userQuery.isLoading ? (
          <section className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
            <Skeleton active />
          </section>
        ) : userQuery.isError ? (
          <Alert className="mt-4" type="error" showIcon message={t("Unable to load your profile.")} />
        ) : user ? (
          <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-2.5 sm:px-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <UserRound size={16} className="text-slate-500" aria-hidden="true" />
                {t("Account details")}
              </div>
            </div>
            <ProfileSettings name={user.name ?? ""} email={user.email} />
          </section>
        ) : (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            {t("Please sign in to manage your profile.")}
          </p>
        )}
      </div>
    </main>
  );
}
