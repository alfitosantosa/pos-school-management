"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function LpjPage() {
  return (
    <ExpenseList
      title="LPJ"
      description="Prepare accountability from recorded receipts."
      statuses="DISBURSED,IN_USE,LPJ_REVISION,LPJ_SUBMITTED"
      basePath="/dashboard/expense/lpj"
      emptyText="No LPJs to prepare yet"
      roles={EXPENSE_PAGE_ROLES.lpj}
    />
  );
}
