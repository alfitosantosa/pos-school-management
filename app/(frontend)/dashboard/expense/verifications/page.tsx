"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function VerificationsPage() {
  return (
    <ExpenseList
      title="Verifikasi LPJ"
      description="LPJ yang sudah diajukan Bendahara Pengeluaran dan menunggu verifikasi."
      statuses="LPJ_SUBMITTED"
      basePath="/dashboard/expense/verifications"
      emptyText="Tidak ada LPJ yang menunggu verifikasi"
      roles={EXPENSE_PAGE_ROLES.verifikasi}
    />
  );
}
