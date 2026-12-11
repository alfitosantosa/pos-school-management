"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function DisbursementsPage() {
  return (
    <ExpenseList
      title="Disbursements"
      description="Approved requests ready for disbursement and monitoring."
      statuses="APPROVED,DISBURSED,IN_USE"
      basePath="/dashboard/expense/disbursements"
      emptyText="No requests ready for disbursement"
      roles={EXPENSE_PAGE_ROLES.pencairan}
    />
  );
}
