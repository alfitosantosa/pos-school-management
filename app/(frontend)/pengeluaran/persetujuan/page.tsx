"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function PersetujuanPage() {
  return (
    <ExpenseList
      title="Persetujuan"
      description="Tinjau pengajuan yang menunggu keputusan."
      statuses="SUBMITTED"
      basePath="/pengeluaran/persetujuan"
      emptyText="Tidak ada pengajuan menunggu persetujuan"
      roles={EXPENSE_PAGE_ROLES.persetujuan}
    />
  );
}
