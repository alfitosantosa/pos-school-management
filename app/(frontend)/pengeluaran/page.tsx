"use client";

import { useExpenseRequests, useExpenseSummary } from "@/app/(hooks)/hooks/Expense/useExpense";
import { Card, CardTitle, Money, PageHeader, SectionEmpty, StatusBadge } from "@/components/expense/ui";
import { AlertTriangle, ArrowRight, ClipboardCheck, FileClock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import * as React from "react";

export default function PengeluaranDashboardPage() {
  const { data: summary, isLoading } = useExpenseSummary();
  const { data: pending } = useExpenseRequests({ status: "SUBMITTED", limit: 5 });
  const { data: verifications } = useExpenseRequests({ status: "LPJ_SUBMITTED", limit: 5 });

  const stats = [
    { label: "Diajukan", value: summary?.totalRequested, hint: "Total nilai pengajuan" },
    { label: "Dicairkan", value: summary?.totalDisbursed, hint: "Dana sudah ditransfer" },
    { label: "Dipakai", value: summary?.totalReceipts, hint: "Belanja tercatat bon" },
    { label: "Belum dipertanggungjawabkan", value: summary?.totalUnaccounted, hint: "Sisa dana berjalan" },
  ];

  const counters = [
    { label: "LPJ lewat tenggat", value: summary?.overdueLpj ?? 0, icon: AlertTriangle, href: "/pengeluaran/lpj" },
    { label: "Menunggu persetujuan", value: summary?.pendingApprovals ?? 0, icon: ShieldCheck, href: "/pengeluaran/persetujuan" },
    { label: "Perlu verifikasi", value: summary?.needsVerification ?? 0, icon: FileClock, href: "/pengeluaran/verifikasi" },
  ];

  const actions = [
    ...(pending?.data ?? []).map((row) => ({ ...row, href: `/pengeluaran/persetujuan/${row.id}`, kind: "Persetujuan" })),
    ...(verifications?.data ?? []).map((row) => ({ ...row, href: `/pengeluaran/verifikasi/${row.id}`, kind: "Verifikasi LPJ" })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Ringkasan dana berjalan, persetujuan, dan pertanggungjawaban dalam satu tampilan."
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
          <CardTitle>Perlu tindakan</CardTitle>
          <span className="flex items-center gap-1.5 text-[12px] text-zinc-500">
            <ClipboardCheck className="h-3.5 w-3.5" />
            {actions.length} item
          </span>
        </div>
        {actions.length === 0 ? (
          <div className="p-5">
            <SectionEmpty title="Tidak ada tindakan tertunda" description="Semua pengajuan dan LPJ sudah diproses." />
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
