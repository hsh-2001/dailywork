"use client";

import { useState } from "react";
import { Alert, App as AntdApp, Button, Checkbox, Input, Skeleton, Switch, Tag } from "antd";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useAuthSession } from "@/hooks/auth-session.hook";
import { useAdminUsers, useUpdateAdminUser } from "@/hooks/admin-users.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { AdminPermission, AdminUser } from "@/shares/dtos/adminUser";

const permissionGroups = [
  { key: "dashboard", label: "Dashboard", actions: ["view"] },
  { key: "daily-tracking", label: "Daily tracking", actions: ["view", "create", "update", "delete"] },
  { key: "money-records", label: "Money records", actions: ["view", "create", "update", "delete"] },
  { key: "overtime", label: "Overtime tools", actions: ["view", "create", "update", "delete"] },
  { key: "settings", label: "Settings", actions: ["view", "update"] },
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
        <div className="mt-1 flex items-start gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">{t("Permissions")}: {user.name || user.email}</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
              {user.email}
            </p>
          </div>
        </div>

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
      <div className="flex flex-col gap-4 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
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

      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:px-5">
        <div>
          <label htmlFor={`user-name-${user.userId}`} className="mb-1.5 block text-xs font-medium text-slate-600">
            {t("Display name")}
          </label>
          <div className="flex gap-2">
            <Input
              id={`user-name-${user.userId}`}
              value={name}
              maxLength={255}
              disabled={saving}
              onChange={(event) => setName(event.target.value)}
            />
            <Button
              disabled={saving || !name.trim() || name.trim() === (user.name ?? "")}
              onClick={() => void onSave({ userId: user.userId, name: name.trim() })}
            >
              {t("Save")}
            </Button>
          </div>
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-xs font-medium text-slate-600">{t("Permissions")}</legend>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[440px] table-fixed text-left">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th scope="col" className="w-[40%] px-3 py-2">{t("Feature")}</th>
                  {["view", "create", "update", "delete"].map((action) => (
                    <th scope="col" key={action} className="px-2 py-2 text-center">{t(action[0].toUpperCase() + action.slice(1))}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permissionGroups.map((group) => (
                  <tr key={group.key}>
                    <th scope="row" className="px-3 py-2.5 text-xs font-medium text-slate-800">{t(group.label)}</th>
                    {["view", "create", "update", "delete"].map((action) => {
                      const key = `${group.key}.${action}`;
                      const permission = permissions.find((item) => item.key === key);
                      const supported = group.actions.some((supportedAction) => supportedAction === action) && !!permission;
                      const checked = isAdmin || user.permissions.includes(key);
                      const required = key === "dashboard.view" || key === "settings.view";
                      return (
                        <td key={action} className="px-2 py-2.5 text-center">
                          {supported ? (
                            <Checkbox
                              checked={checked}
                              disabled={saving || isAdmin || required}
                              onChange={(event) => {
                                const nextPermissions = new Set(user.permissions);
                                if (event.target.checked) {
                                  nextPermissions.add(key);
                                  if (action !== "view") nextPermissions.add(`${group.key}.view`);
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
                            />
                          ) : <span className="text-xs text-slate-300" aria-hidden="true">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">{t("Create, update, and delete require View access. Dashboard and Settings view access stay enabled.")}</p>
          {isAdmin && <p className="mt-2 text-[11px] text-slate-500">{t("Administrator accounts always have all permissions.")}</p>}
        </fieldset>
      </div>
    </section>
  );
}
