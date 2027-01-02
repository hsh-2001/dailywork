"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import OTRecordDetailClient from "../[id]/OTRecordDetailClient";

export default function OTRecordDetailPage() {
  return (
    <Suspense fallback={null}>
      <OTRecordDetailFromQuery />
    </Suspense>
  );
}

function OTRecordDetailFromQuery() {
  const searchParams = useSearchParams();
  return <OTRecordDetailClient recordParam={searchParams.get("record")} />;
}
