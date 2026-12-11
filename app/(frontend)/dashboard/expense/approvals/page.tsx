"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function ApprovalsPage() {
  return (
    <ExpenseList
      title="Persetujuan"
      description="Tinjau pengajuan yang menunggu keputusan."
      statuses="SUBMITTED"
      basePath="/dashboard/expense/approvals"
      emptyText="Tidak ada pengajuan yang menunggu persetujuan"
      roles={EXPENSE_PAGE_ROLES.persetujuan}
    />
  );
}
