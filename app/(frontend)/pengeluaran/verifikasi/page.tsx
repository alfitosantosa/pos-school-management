"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";

export default function VerifikasiPage() {
  return (
    <ExpenseList
      title="Verifikasi"
      description="Periksa LPJ yang diajukan sebelum dinyatakan selesai."
      statuses="LPJ_SUBMITTED"
      basePath="/pengeluaran/verifikasi"
      emptyText="Tidak ada LPJ menunggu verifikasi"
    />
  );
}
