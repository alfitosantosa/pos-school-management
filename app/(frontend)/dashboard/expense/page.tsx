"use client";

import { useExpenseRequests, useExpenseSummary } from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import { Button, Card, CardTitle, Money, PageHeader, SectionEmpty, StatusBadge } from "@/components/expense/ui";
import { useSession } from "@/lib/authClients";
import { EXPENSE_TREASURER_ROLES, hasExpenseRole } from "@/lib/expense/constants";
import { AlertTriangle, ArrowRight, ClipboardCheck, FileClock, Plus, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

export default function ExpenseDashboardPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { data: userData } = useGetUserByIdBetterAuth(session?.user?.id as string);
  const canCreate = hasExpenseRole(userData?.role?.name, EXPENSE_TREASURER_ROLES);
  const { data: summary, isLoading } = useExpenseSummary();
  const { data: pending } = useExpenseRequests({ status: "SUBMITTED", limit: 5 });
  const { data: verifications } = useExpenseRequests({ status: "LPJ_SUBMITTED", limit: 5 });

  const stats = [
    { label: "Submitted", value: summary?.totalRequested, hint: "Total requested amount" },
    { label: "Disbursed", value: summary?.totalDisbursed, hint: "Funds transferred" },
    { label: "Used", value: summary?.totalReceipts, hint: "Expenses recorded with receipts" },
    { label: "Unaccounted", value: summary?.totalUnaccounted, hint: "Remaining funds in progress" },
  ];

  const counters = [
    { label: "LPJ overdue", value: summary?.overdueLpj ?? 0, icon: AlertTriangle, href: "/dashboard/expense/lpj" },
    { label: "Pending approval", value: summary?.pendingApprovals ?? 0, icon: ShieldCheck, href: "/dashboard/expense/approvals" },
    { label: "Needs verification", value: summary?.needsVerification ?? 0, icon: FileClock, href: "/dashboard/expense/verifications" },
  ];

  const actions = [
    ...(pending?.data ?? []).map((row) => ({ ...row, href: `/dashboard/expense/approvals/${row.id}`, kind: "Approval" })),
    ...(verifications?.data ?? []).map((row) => ({ ...row, href: `/dashboard/expense/verifications/${row.id}`, kind: "LPJ verification" })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Summary of in-progress funds, approvals, and accountability in one view."
        actions={
          <>
            <Button variant="outline" onClick={() => router.push("/dashboard/expense/requests")}>
              All requests
            </Button>
            {canCreate ? (
              <Button onClick={() => router.push("/dashboard/expense/requests/new")}>
                <Plus className="h-4 w-4" /> New request
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-5">
            <p className="text-[13px] text-zinc-500">{stat.label}</p>
            {isLoading ? (
              <div className="mt-2 h-7 w-32 animate-pulse rounded bg-zinc-100" />
            ) : (
              <p className="mt-2 text-[22px] font-semibold tracking-tight text-zinc-950">
                <Money value={stat.value} />
              </p>
            )}
            <p className="mt-1 text-[12px] text-zinc-400">{stat.hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {counters.map(({ label, value, icon: Icon, href }) => (
          <Link key={label} href={href} className="group">
            <Card className="flex items-center justify-between p-4 transition group-hover:border-zinc-300">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[13px] text-zinc-500">{label}</p>
                  <p className="text-[17px] font-semibold text-zinc-950">{value}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-zinc-400" />
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <CardTitle>Needs action</CardTitle>
          <span className="flex items-center gap-1.5 text-[12px] text-zinc-500">
            <ClipboardCheck className="h-3.5 w-3.5" />
            {actions.length} item
          </span>
        </div>
        {actions.length === 0 ? (
          <div className="p-5">
            <SectionEmpty title="No pending actions" description="All requests and LPJs have been processed." />
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {actions.map((row) => (
              <li key={`${row.kind}-${row.id}`}>
                <Link href={row.href} className="flex items-center gap-4 px-5 py-3 hover:bg-zinc-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-zinc-900">{row.name}</p>
                    <p className="text-[12px] text-zinc-500">
                      {row.number} · {row.unit} · {row.treasurerName}
                    </p>
                  </div>
                  <span className="text-[12px] text-zinc-500">{row.kind}</span>
                  <Money value={row.totalRequested} className="text-[13px] text-zinc-900" />
                  <StatusBadge status={row.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
