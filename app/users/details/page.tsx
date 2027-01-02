"use client";

import { Suspense } from "react";
import { Skeleton } from "antd";
import { useSearchParams } from "next/navigation";
import AdminUserDetailsClient from "@/modules/users/components/AdminUserDetailsClient";

export default function UserDetailsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-6 sm:px-6"><Skeleton active paragraph={{ rows: 5 }} /></div>}>
      <UserDetailsFromQuery />
    </Suspense>
  );
}

function UserDetailsFromQuery() {
  const searchParams = useSearchParams();
  return <AdminUserDetailsClient userId={searchParams.get("userId")} />;
}
