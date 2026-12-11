"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function ApprovalsPage() {
  return (
    <ExpenseList
      title="Approvals"
      description="Review requests awaiting a decision."
      statuses="SUBMITTED"
      basePath="/dashboard/expense/approvals"
      emptyText="No requests pending approval"
      roles={EXPENSE_PAGE_ROLES.persetujuan}
    />
  );
}
