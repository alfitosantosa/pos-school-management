"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";

export default function PencairanPage() {
  return (
    <ExpenseList
      title="Pencairan"
      description="Pengajuan disetujui yang siap dicairkan dan dipantau."
      statuses="APPROVED,DISBURSED,IN_USE"
      basePath="/pengeluaran/pencairan"
      emptyText="Belum ada pengajuan siap cair"
    />
  );
}
