"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function LpjPage() {
  return (
    <ExpenseList
      title="LPJ"
      description="Susun pertanggungjawaban dari bon yang sudah dicatat."
      statuses="DISBURSED,IN_USE,LPJ_REVISION,LPJ_SUBMITTED"
      basePath="/dashboard/expense/lpj"
      emptyText="Belum ada LPJ yang perlu disusun"
      roles={EXPENSE_PAGE_ROLES.lpj}
    />
  );
}
