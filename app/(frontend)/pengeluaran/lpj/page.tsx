"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";

export default function LpjPage() {
  return (
    <ExpenseList
      title="LPJ"
      description="Susun pertanggungjawaban dari bon yang sudah tercatat."
      statuses="DISBURSED,IN_USE,LPJ_REVISION,LPJ_SUBMITTED"
      basePath="/pengeluaran/lpj"
      emptyText="Belum ada LPJ yang perlu disusun"
    />
  );
}
