"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function BonPage() {
  return (
    <ExpenseList
      title="Bon & Nota"
      description="Catat setiap belanja dengan notanya. Sisa dana terlihat berjalan."
      statuses="DISBURSED,IN_USE,LPJ_REVISION"
      basePath="/pengeluaran/bon"
      emptyText="Belum ada dana yang bisa dibelanjakan"
      roles={EXPENSE_PAGE_ROLES.bon}
    />
  );
}
