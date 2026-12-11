"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function DisbursementsPage() {
  return (
    <ExpenseList
      title="Pencairan"
      description="Pengajuan disetujui yang siap dicairkan dan dipantau."
      statuses="APPROVED,DISBURSED,IN_USE"
      basePath="/dashboard/expense/disbursements"
      emptyText="Belum ada pengajuan yang siap dicairkan"
      roles={EXPENSE_PAGE_ROLES.pencairan}
    />
  );
}
