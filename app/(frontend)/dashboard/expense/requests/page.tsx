"use client";

import { Suspense } from "react";
import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";
import { useSearchParams } from "next/navigation";

function ExpenseRequestsContent() {
  const searchParams = useSearchParams();
  return (
    <ExpenseList
      title="Pengajuan"
      description="Semua pengajuan dana, dari draf sampai selesai."
      basePath="/dashboard/expense/requests"
      showCreate
      initialSearch={searchParams.get("q") ?? ""}
      roles={EXPENSE_PAGE_ROLES.pengajuan}
    />
  );
}

export default function ExpenseRequestsPage() {
  return (
    <Suspense fallback={null}>
      <ExpenseRequestsContent />
    </Suspense>
  );
}
