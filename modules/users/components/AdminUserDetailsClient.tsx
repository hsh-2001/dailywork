"use client";

import { useState } from "react";
import { Alert, App as AntdApp, Button, Checkbox, Input, Skeleton, Switch, Tag } from "antd";
import Link from "next/link";
import { ArrowLeft, ChartNoAxesCombined, CircleDollarSign, Clock3, LayoutDashboard, Settings2, ShieldCheck, UserRound } from "lucide-react";
import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";
import { useAdminUsers, useUpdateAdminUser } from "@/modules/users/hooks/admin-users.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { AdminPermission, AdminUser } from "@/modules/users/dtos/adminUser";

const permissionGroups = [
  { key: "dashboard", label: "Dashboard", description: "Open the personal dashboard.", icon: LayoutDashboard, actions: ["view"] },
  { key: "daily-tracking", label: "Daily tracking", description: "View and update daily tracking and wellbeing reminders.", icon: ChartNoAxesCombined, actions: ["view", "create", "update", "delete"] },
  { key: "money-records", label: "Money records", description: "View and manage personal income and outcome records.", icon: CircleDollarSign, actions: ["view", "create", "update", "delete"] },
  { key: "overtime", label: "Overtime tools", description: "Use OT Records, projects, and overtime estimates.", icon: Clock3, actions: ["view", "create", "update", "delete"] },
  { key: "settings", label: "Settings", description: "Open personal settings.", icon: Settings2, actions: ["view", "update"] },
] as const;

export default function AdminUserDetailsClient({ userId }: { userId: string | null }) {
  const { t } = useLanguage();
  const { message } = AntdApp.useApp();
  const session = useAuthSession();
  const usersQuery = useAdminUsers();
  const updateUser = useUpdateAdminUser();

  const saveUser = async (update: Parameters<typeof updateUser.mutateAsync>[0]) => {
    try {
      await updateUser.mutateAsync(update);
      message.success(t("User updated."));
    } catch {
      message.error(t("Unable to update user."));
    }
  };

  if (session.isPending || usersQuery.isPending) {
    return <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6"><Skeleton active paragraph={{ rows: 5 }} /></div>;
  }

  if (session.data?.role !== "ADMIN") {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <Alert type="error" showIcon message={t("Administrator access required")} />
        </div>
      </main>
    );
  }

  if (usersQuery.isError || !usersQuery.data) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <Alert type="error" showIcon message={t("Unable to load users")} />
        </div>
      </main>
    );
  }

  const user = usersQuery.data.users.find((item) => item.userId === userId);

  if (!user) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-4">
          <Link href="/users" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft size={15} aria-hidden="true" /> {t("User management")}
          </Link>
          <Alert type="error" showIcon message={t("Unable to load users")} />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/users" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft size={15} aria-hidden="true" /> {t("User management")}
        </Link>
        <header className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{t("User management")}</p>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{t("Permissions")}</h1>
            <p className="mt-1 text-sm text-slate-600">{t("Manage access for this account.")}</p>
          </div>
          <Tag color={user.role === "ADMIN" ? "blue" : undefined} icon={user.role === "ADMIN" ? <ShieldCheck size={12} /> : undefined} className="!mr-0 w-fit rounded-full! px-3! py-1!">
            {t(user.role === "ADMIN" ? "Administrator" : "User")}
          </Tag>
        </header>

        <div className="mt-5 space-y-3">
          <AdminUserCard
            key={user.userId}
            user={user}
            permissions={usersQuery.data.permissions.filter(({ isAdminOnly }) => !isAdminOnly)}
            saving={updateUser.isPending}
            onSave={saveUser}
          />
        </div>
      </div>
    </main>
  );
}

function AdminUserCard({
  user,
  permissions,
  saving,
  onSave,
}: {
  user: AdminUser;
  permissions: AdminPermission[];
  saving: boolean;
  onSave: (update: { userId: string; name?: string; isActive?: boolean; permissions?: string[] }) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(user.name ?? "");
  const isAdmin = user.role === "ADMIN";

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-4 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200">
            <UserRound size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-slate-900">{user.name || user.email}</h2>
            <Tag color={isAdmin ? "blue" : undefined} icon={isAdmin ? <ShieldCheck size={12} /> : undefined}>
              {t(isAdmin ? "Administrator" : "User")}
            </Tag>
          </div>
          <p className="mt-1 break-all text-xs text-slate-500">{user.email}</p>
          <p className="mt-0.5 break-all text-[11px] text-slate-400">{t("Username")}: {user.username}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2 sm:min-w-52">
          <div>
            <p className="text-xs font-medium text-slate-700">{t("Account active")}</p>
            <p className="text-[11px] text-slate-500">{t(user.isActive ? "Can sign in" : "Sign-in disabled")}</p>
          </div>
          <Switch
            checked={user.isActive}
            disabled={saving || isAdmin}
            aria-label={`${t("Account active")}: ${user.email}`}
            onChange={(isActive) => void onSave({ userId: user.userId, isActive })}
          />
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <label htmlFor={`user-name-${user.userId}`} className="mb-1.5 block text-xs font-semibold text-slate-700">{t("Display name")}</label>
            <Input
              id={`user-name-${user.userId}`}
              value={name}
              maxLength={255}
              disabled={saving}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <Button
            disabled={saving || !name.trim() || name.trim() === (user.name ?? "")}
            onClick={() => void onSave({ userId: user.userId, name: name.trim() })}
          >
            {t("Save")}
          </Button>
        </div>

        <fieldset className="min-w-0">
          <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <legend className="text-sm font-semibold text-slate-900">{t("Permissions")}</legend>
              <p className="mt-1 text-xs text-slate-500">{t("Choose which workspace tools this user can access.")}</p>
            </div>
            <span className="text-xs text-slate-500">{t("Changes save automatically")}</span>
          </div>
          {isAdmin ? (
            <div className="mb-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2.5 text-sm text-blue-900">
              <p className="font-medium">{t("Administrator accounts always have all permissions.")}</p>
              <p className="mt-0.5 text-xs text-blue-800">{t("Permission controls are managed by the administrator role.")}</p>
            </div>
          ) : null}
          <div className="grid gap-3 lg:grid-cols-2">
            {permissionGroups.map((group) => {
              const Icon = group.icon;
              const viewKey = `${group.key}.view`;
              const viewEnabled = isAdmin || user.permissions.includes(viewKey);
              return (
                <section key={group.key} className={`rounded-xl border p-3 transition-colors ${viewEnabled ? "border-slate-200 bg-white" : "border-slate-200/80 bg-slate-50/70"}`}>
                  <div className="flex items-start gap-3">
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${viewEnabled ? "bg-indigo-50 text-indigo-600" : "bg-slate-100 text-slate-500"}`}>
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{t(group.label)}</h3>
                        <Tag color={viewEnabled ? "green" : undefined} className="!mr-0 rounded-full!">{t(viewEnabled ? "Enabled" : "No access")}</Tag>
                      </div>
                      <p className="mt-0.5 text-xs leading-5 text-slate-500">{t(group.description)}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-3">
                    {group.actions.map((action) => {
                      const key = `${group.key}.${action}`;
                      const permission = permissions.find((item) => item.key === key);
                      if (!permission) return null;
                      const checked = isAdmin || user.permissions.includes(key);
                      const required = key === "dashboard.view" || key === "settings.view";
                      return (
                        <Checkbox
                          key={key}
                          checked={checked}
                          disabled={saving || isAdmin || required}
                          onChange={(event) => {
                            const nextPermissions = new Set(user.permissions);
                            if (event.target.checked) {
                              nextPermissions.add(key);
                              if (action !== "view") nextPermissions.add(viewKey);
                            } else if (action === "view") {
                              for (const granted of nextPermissions) {
                                if (granted === key || granted.startsWith(`${group.key}.`)) nextPermissions.delete(granted);
                              }
                            } else {
                              nextPermissions.delete(key);
                            }
                            void onSave({ userId: user.userId, permissions: [...nextPermissions] });
                          }}
                          aria-label={`${t(group.label)} ${t(action[0].toUpperCase() + action.slice(1))}`}
                        >
                          <span className="text-xs text-slate-700">{t(action[0].toUpperCase() + action.slice(1))}</span>
                        </Checkbox>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">{t("Create, update, and delete require View access. Dashboard and Settings view access stay enabled.")}</p>
        </fieldset>
      </div>
    </section>
  );
}
