"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";
import { useSearchParams } from "next/navigation";

export default function PengajuanPage() {
  const searchParams = useSearchParams();
  return (
    <ExpenseList
      title="Pengajuan"
      description="Semua pengajuan dana, dari draf hingga selesai."
      basePath="/pengeluaran/pengajuan"
      showCreate
      initialSearch={searchParams.get("q") ?? ""}
      roles={EXPENSE_PAGE_ROLES.pengajuan}
    />
  );
}
