"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function ReceiptsPage() {
  return (
    <ExpenseList
      title="Bon & nota"
      description="Catat setiap pembelian beserta bonnya. Sisa dana langsung terbarui."
      statuses="DISBURSED,IN_USE,LPJ_REVISION"
      basePath="/dashboard/expense/receipts"
      emptyText="Belum ada dana yang bisa dipakai"
      roles={EXPENSE_PAGE_ROLES.bon}
    />
  );
}
