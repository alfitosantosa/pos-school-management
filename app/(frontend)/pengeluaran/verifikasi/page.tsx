"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function VerifikasiPage() {
  return (
    <ExpenseList
      title="Verifikasi"
      description="Periksa LPJ yang diajukan sebelum dinyatakan selesai."
      statuses="LPJ_SUBMITTED"
      basePath="/pengeluaran/verifikasi"
      emptyText="Tidak ada LPJ menunggu verifikasi"
      roles={EXPENSE_PAGE_ROLES.verifikasi}
    />
  );
}
