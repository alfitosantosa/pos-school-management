"use client";

import { ExpenseList } from "@/components/expense/ExpenseList";
import { EXPENSE_PAGE_ROLES } from "@/lib/expense/constants";

export default function ExpenseVerificationsPage() {
  return (
    <ExpenseList
      title="Verifications"
      description="Review submitted LPJs before marking them complete."
      statuses="LPJ_SUBMITTED"
      basePath="/dashboard/expense/verifications"
      emptyText="No LPJs awaiting verification"
      roles={EXPENSE_PAGE_ROLES.verifikasi}
    />
  );
}
