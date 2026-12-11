"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function PencairanPage() {
  return (
    <ExpenseList
      title="Pencairan"
      description="Pengajuan disetujui yang siap dicairkan dan dipantau."
      statuses="APPROVED,DISBURSED,IN_USE"
      basePath="/pengeluaran/pencairan"
      emptyText="Belum ada pengajuan siap cair"
      roles={EXPENSE_PAGE_ROLES.pencairan}
    />
  );
}
