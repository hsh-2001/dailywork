"use client";

import { useMemo, useState } from "react";
import { Alert, Button, Empty, Input, Select, Skeleton, Table, Tag } from "antd";
import type { TableColumnsType } from "antd";
import { ArrowRight, Search, ShieldCheck, UserRoundCheck, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";
import { useAdminUsers } from "@/modules/users/hooks/admin-users.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { AdminUser } from "@/modules/users/dtos/adminUser";

export default function AdminUsersClient() {
  const { t } = useLanguage();
  const router = useRouter();
  const session = useAuthSession();
  const usersQuery = useAdminUsers();
  const [searchText, setSearchText] = useState("");
  const [accountFilter, setAccountFilter] = useState<"all" | "active" | "inactive">("all");
  const users = usersQuery.data?.users;
  const normalizedSearch = searchText.trim().toLocaleLowerCase();
  const visibleUsers = useMemo(() => (users ?? []).filter((user) => {
    const matchesSearch = !normalizedSearch ||
      [user.name, user.email, user.username].some((value) => value?.toLocaleLowerCase().includes(normalizedSearch));
    const matchesStatus = accountFilter === "all" || user.isActive === (accountFilter === "active");
    return matchesSearch && matchesStatus;
  }), [accountFilter, normalizedSearch, users]);
  const userRows = users ?? [];
  const activeCount = userRows.filter(({ isActive }) => isActive).length;
  const adminCount = userRows.filter(({ role }) => role === "ADMIN").length;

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

  const columns: TableColumnsType<AdminUser> = [
    {
      title: t("Display name"),
      dataIndex: "name",
      key: "name",
      sorter: (left, right) => (left.name ?? left.email).localeCompare(right.name ?? right.email),
      width: 220,
      render: (_name: string | null, user) => {
        const displayName = user.name?.trim() || user.email;
        const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase();
        return (
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
              {initials || "?"}
            </span>
            <span className="min-w-0 truncate font-semibold text-slate-800">{displayName}</span>
          </div>
        );
      },
    },
    {
      title: t("Email"),
      dataIndex: "email",
      key: "email",
      width: 245,
      sorter: (left, right) => left.email.localeCompare(right.email),
      render: (email: string) => <span className="text-slate-600">{email}</span>,
    },
    {
      title: t("Username"),
      dataIndex: "username",
      key: "username",
      width: 220,
      sorter: (left, right) => left.username.localeCompare(right.username),
      render: (username: string, user) => username === user.email
        ? <span className="text-slate-400">{t("Same as email")}</span>
        : <span className="text-slate-600">{username}</span>,
    },
    {
      title: t("Role"),
      dataIndex: "role",
      key: "role",
      width: 135,
      sorter: (left, right) => left.role.localeCompare(right.role),
      render: (_role: string, user) => (
        <Tag color={user.role === "ADMIN" ? "blue" : undefined} className="!mr-0 rounded-full! px-2.5!">
          {t(user.role === "ADMIN" ? "Administrator" : "User")}
        </Tag>
      ),
    },
    {
      title: t("Account active"),
      dataIndex: "isActive",
      key: "isActive",
      width: 140,
      sorter: (left, right) => Number(left.isActive) - Number(right.isActive),
      render: (_isActive: boolean, user) => (
        <Tag color={user.isActive ? "green" : "default"} className="!mr-0 rounded-full! px-2.5!">
          {t(user.isActive ? "Active" : "Inactive")}
        </Tag>
      ),
    },
    {
      title: t("Actions"),
      key: "actions",
      align: "right",
      width: 112,
      render: (_value: unknown, user) => (
        <Button
          type="primary"
          icon={<ArrowRight size={15} />}
          iconPlacement="end"
          style={{ background: "var(--app-accent)", borderColor: "var(--app-accent)" }}
          onClick={() => {
            const query = new URLSearchParams({ userId: user.userId });
            router.push(`/users/details?${query.toString()}`);
          }}
        >
          {t("Edit")}
        </Button>
      ),
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{t("Administration")}</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <UsersRound size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{t("User management")}</h1>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {t("Manage account status, display names, and access to workspace tools.")}
              </p>
            </div>
          </div>
        </header>

        <section aria-label={t("User account summary")} className="mb-4 grid gap-3 sm:grid-cols-3">
          {[
            { label: t("Total users"), value: userRows.length, icon: UsersRound, tone: "text-indigo-600 bg-indigo-50" },
            { label: t("Active accounts"), value: activeCount, icon: UserRoundCheck, tone: "text-emerald-600 bg-emerald-50" },
            { label: t("Administrators"), value: adminCount, icon: ShieldCheck, tone: "text-blue-600 bg-blue-50" },
          ].map(({ label, value, icon: Icon, tone }) => (
            <article key={label} className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.025]">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">{value}</p>
              </div>
            </article>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.025]">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">{t("Workspace accounts")}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {visibleUsers.length} {t("of")} {userRows.length} {t("users")}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Input
                aria-label={t("Search users")}
                allowClear
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder={t("Search name, email, or username")}
                prefix={<Search size={16} className="text-slate-400" aria-hidden="true" />}
                className="sm:w-72"
              />
              <Select
                aria-label={t("Filter account status")}
                value={accountFilter}
                onChange={setAccountFilter}
                className="w-full sm:w-40"
                options={[
                  { value: "all", label: t("All accounts") },
                  { value: "active", label: t("Active accounts") },
                  { value: "inactive", label: t("Inactive accounts") },
                ]}
              />
            </div>
          </div>
          <Table<AdminUser>
            rowKey="userId"
            columns={columns}
            dataSource={visibleUsers}
            pagination={{ pageSize: 8, showSizeChanger: false, showTotal: (total) => `${total} ${t("users")}` }}
            scroll={{ x: 950 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("No users match these filters.")} /> }}
          />
        </section>
      </div>
    </main>
  );
}
