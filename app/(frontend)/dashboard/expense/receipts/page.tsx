"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function ReceiptsPage() {
  return (
    <ExpenseList
      title="Receipts & Notes"
      description="Record every purchase with its receipt. Remaining funds update in real time."
      statuses="DISBURSED,IN_USE,LPJ_REVISION"
      basePath="/dashboard/expense/receipts"
      emptyText="No funds available to spend yet"
      roles={EXPENSE_PAGE_ROLES.bon}
    />
  );
}
