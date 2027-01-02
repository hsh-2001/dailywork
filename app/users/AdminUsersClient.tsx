"use client";

import { Alert, Button, Skeleton, Table, Tag } from "antd";
import type { TableColumnsType } from "antd";
import { ArrowRight, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/auth-session.hook";
import { useAdminUsers } from "@/hooks/admin-users.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { AdminUser } from "@/shares/dtos/adminUser";

export default function AdminUsersClient() {
  const { t } = useLanguage();
  const router = useRouter();
  const session = useAuthSession();
  const usersQuery = useAdminUsers();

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
      render: (_name: string | null, user) => <span className="font-medium text-slate-800">{user.name || user.email}</span>,
    },
    {
      title: t("Email"),
      dataIndex: "email",
      key: "email",
      sorter: (left, right) => left.email.localeCompare(right.email),
    },
    {
      title: t("Username"),
      dataIndex: "username",
      key: "username",
      sorter: (left, right) => left.username.localeCompare(right.username),
    },
    {
      title: t("Role"),
      dataIndex: "role",
      key: "role",
      sorter: (left, right) => left.role.localeCompare(right.role),
      render: (_role: string, user) => (
        <Tag color={user.role === "ADMIN" ? "blue" : undefined}>
          {t(user.role === "ADMIN" ? "Administrator" : "User")}
        </Tag>
      ),
    },
    {
      title: t("Account active"),
      dataIndex: "isActive",
      key: "isActive",
      sorter: (left, right) => Number(left.isActive) - Number(right.isActive),
      render: (_isActive: boolean, user) => (
        <Tag color={user.isActive ? "green" : "default"}>{t(user.isActive ? "Active" : "Inactive")}</Tag>
      ),
    },
    {
      title: t("Actions"),
      key: "actions",
      align: "right",
      render: (_value: unknown, user) => (
        <Button
          type="primary"
          icon={<ArrowRight size={15} />}
          iconPlacement="end"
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
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{t("Administration")}</p>
        <div className="mt-1 flex items-start gap-3">
          <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <UsersRound size={19} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">{t("User management")}</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
              {t("Manage account status, display names, and access to workspace tools.")}
            </p>
          </div>
        </div>

        <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <Table<AdminUser>
            rowKey="userId"
            columns={columns}
            dataSource={usersQuery.data.users}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 760 }}
          />
        </section>
      </div>
    </main>
  );
}
