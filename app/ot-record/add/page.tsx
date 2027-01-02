import { Suspense } from "react";
import { Spin } from "antd";
import AddRecordClient from "@/modules/overtime/components/AddRecordClient";

export default function AddRecordPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-50 px-4 py-5">
          <div className="mx-auto flex max-w-3xl justify-center rounded-xl border border-slate-200 bg-white p-5">
            <Spin />
          </div>
        </main>
      }
    >
      <AddRecordClient />
    </Suspense>
  );
}
