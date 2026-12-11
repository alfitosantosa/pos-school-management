"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";
import { useSearchParams } from "next/navigation";

export default function ExpenseRequestsPage() {
  const searchParams = useSearchParams();
  return (
    <ExpenseList
      title="Requests"
      description="All fund requests, from draft to completed."
      basePath="/dashboard/expense/requests"
      showCreate
      initialSearch={searchParams.get("q") ?? ""}
      roles={EXPENSE_PAGE_ROLES.pengajuan}
    />
  );
}
