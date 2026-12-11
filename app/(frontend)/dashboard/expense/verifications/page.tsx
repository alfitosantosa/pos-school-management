"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function ExpenseVerificationsPage() {
  return (
    <ExpenseList
      title="Verifikasi"
      description="Tinjau LPJ yang diajukan sebelum ditandai selesai."
      statuses="LPJ_SUBMITTED"
      basePath="/dashboard/expense/verifications"
      emptyText="Tidak ada LPJ yang menunggu verifikasi"
      roles={EXPENSE_PAGE_ROLES.verifikasi}
    />
  );
}
