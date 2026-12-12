"use client";

import { useExpenseBudgets, useExpenseDashboard, useExpenseRequests, useExpenseSummary } from "@/app/(hooks)/hooks/Expense/useExpense";
import { Button, Card, CardTitle, Money, PageHeader, SectionEmpty, StatusBadge } from "@/components/expense/ui";
import { BUDGET_STATUS_LABEL, BUDGET_STATUS_STYLE } from "@/lib/expense/constants";
import { formatRupiah } from "@/lib/expense/money";
import { AlertTriangle, ArrowRight, ClipboardCheck, FileClock, Plus, ReceiptText, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

export type WorkspaceRole = "bendahara" | "kepala-sekolah" | "direktur" | "admin-keuangan" | "admin";

const COPY: Record<WorkspaceRole, { title: string; description: string }> = {
  bendahara: {
    title: "Ruang Bendahara Pengeluaran",
    description: "Susun draf pengajuan, catat bon, dan ajukan LPJ untuk unit Anda.",
  },
  "kepala-sekolah": {
    title: "Ruang Kepala Sekolah",
    description: "Periksa anggaran dan pengajuan unit Anda, lalu teruskan ke Direktur.",
  },
  direktur: {
    title: "Ruang Direktur",
    description: "Sahkan anggaran, putuskan pengajuan, dan pantau anggaran vs realisasi semua unit.",
  },
  "admin-keuangan": {
    title: "Ruang Admin Keuangan",
    description: "Catat pencairan serta verifikasi bon dan LPJ.",
  },
  admin: {
    title: "Ruang Admin",
    description: "Pantau seluruh modul pengeluaran dan kelola pengaturan sistem.",
  },
};

function Queue({ title, hint, rows, href }: { title: string; hint: string; rows: { id: string; name: string; number: string; unit: string; purpose?: string | null; totalRequested: string; status: string }[]; href: string }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
        <div>
          <CardTitle>{title}</CardTitle>
          <p className="mt-1 text-xs text-zinc-500">{hint}</p>
        </div>
        <Link href={href} className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900">
          Buka <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {rows.length === 0 ? (
        <div className="p-5">
          <SectionEmpty title="Kosong" description="Tidak ada item pada antrean ini." />
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {rows.map((row) => (
            <li key={row.id}>
              <Link href={`${href}/${row.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-zinc-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-zinc-900">{row.purpose ?? row.name}</p>
                  <p className="text-[12px] text-zinc-500">
                    {row.name} · {row.number} · {row.unit}
                  </p>
                </div>
                <Money value={row.totalRequested} className="text-[13px]" />
                <StatusBadge status={row.status as never} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function BudgetQueue({ rows, href = "/dashboard/expense/budget" }: { rows: { id: string; name: string; unit: string; academicYear: string; amount: string; status: keyof typeof BUDGET_STATUS_LABEL }[]; href?: string }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
        <div>
          <CardTitle>Anggaran menunggu</CardTitle>
          <p className="mt-1 text-xs text-zinc-500">Akun yang sudah diperiksa Kepala Sekolah dan menunggu keputusan Direktur.</p>
        </div>
        <Link href={href} className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900">
          Buka <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {rows.length === 0 ? (
        <div className="p-5">
          <SectionEmpty title="Kosong" description="Tidak ada akun yang menunggu pengesahan." />
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {rows.map((row) => (
            <li key={row.id}>
              <Link href={href} className="flex items-center gap-4 px-5 py-3 hover:bg-zinc-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-zinc-900">{row.name}</p>
                  <p className="text-[12px] text-zinc-500">
                    {row.unit} · {row.academicYear}
                  </p>
                </div>
                <Money value={row.amount} className="text-[13px]" />
                <span className={`inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium ${BUDGET_STATUS_STYLE[row.status]}`}>
                  {BUDGET_STATUS_LABEL[row.status]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function RoleWorkspace({ role }: { role: WorkspaceRole }) {
  const router = useRouter();
  const copy = COPY[role];
  const { data: summary } = useExpenseSummary();
  const range = React.useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setMonth(from.getMonth() - 12);
    return { from, to };
  }, []);
  const { data: dashboard } = useExpenseDashboard(range);
  const { data: drafts } = useExpenseRequests({ status: "DRAFT", limit: 10 });
  const { data: revisions } = useExpenseRequests({ status: "NEED_REVISION", limit: 10 });
  const { data: submitted } = useExpenseRequests({ status: "SUBMITTED", limit: 10 });
  const { data: approved } = useExpenseRequests({ status: "APPROVED", limit: 10 });
  const { data: lpjQueue } = useExpenseRequests({ status: "LPJ_SUBMITTED", limit: 10 });
  const { data: active } = useExpenseRequests({ status: "IN_USE,DISBURSED", limit: 10 });
  const { data: budgets } = useExpenseBudgets({ status: "DISUSUN" });

  const awaitingEndorse = (budgets ?? []).filter((account) => account.submittedAt);
  const unitRows = dashboard?.byUnit ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <>
            <Button variant="outline" onClick={() => router.push("/dashboard/expense/chart")}>
              Ringkasan
            </Button>
            {role === "bendahara" ? (
              <Button onClick={() => router.push("/dashboard/expense/requests/new")}>
                <Plus className="h-4 w-4" /> Pengajuan baru
              </Button>
            ) : null}
            {role === "direktur" || role === "admin" ? (
              <Button variant="outline" className="justify-start" onClick={() => router.push("/dashboard/expense/budget")}>
                <Wallet className="h-4 w-4" /> Anggaran
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Card className="p-5">
          <p className="text-[13px] text-zinc-500">Diajukan</p>
          <p className="mt-2 text-[22px] font-semibold tracking-tight text-zinc-950">
            <Money value={summary?.totalRequested} />
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">Total dalam cakupan Anda</p>
        </Card>
        <Card className="p-5">
          <p className="text-[13px] text-zinc-500">Dicairkan</p>
          <p className="mt-2 text-[22px] font-semibold tracking-tight text-zinc-950">
            <Money value={summary?.totalDisbursed} />
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">Sudah ditransfer</p>
        </Card>
        <Card className="p-5">
          <p className="text-[13px] text-zinc-500">Realisasi</p>
          <p className="mt-2 text-[22px] font-semibold tracking-tight text-zinc-950">
            <Money value={summary?.totalReceipts} />
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">Bon tercatat</p>
        </Card>
        <Card className="p-5">
          <p className="text-[13px] text-zinc-500">Belum dipertanggungjawabkan</p>
          <p className="mt-2 text-[22px] font-semibold tracking-tight text-amber-700">
            <Money value={summary?.totalUnaccounted} />
          </p>
          <p className="mt-1 text-[12px] text-zinc-400">Dana cair belum ber-LPJ</p>
        </Card>
      </div>

      {role === "bendahara" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Queue title="Draf saya" hint="Lengkapi lalu minta Kepala Sekolah meneruskan." rows={drafts?.data ?? []} href="/dashboard/expense/requests" />
          <Queue title="Perlu revisi" hint="Pengajuan yang dikembalikan Direktur." rows={revisions?.data ?? []} href="/dashboard/expense/requests" />
          <Queue title="Dana berjalan" hint="Catat bon dan susun LPJ." rows={active?.data ?? []} href="/dashboard/expense/receipts" />
          <Queue title="LPJ diajukan" hint="Menunggu verifikasi Admin Keuangan." rows={lpjQueue?.data ?? []} href="/dashboard/expense/lpj" />
        </div>
      ) : null}

      {role === "kepala-sekolah" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Queue title="Draf unit" hint="Periksa lalu teruskan ke Direktur." rows={drafts?.data ?? []} href="/dashboard/expense/requests" />
          <Queue title="Diajukan ke Direktur" hint="Sudah diteruskan, menunggu keputusan." rows={submitted?.data ?? []} href="/dashboard/expense/requests" />
          <BudgetQueue rows={awaitingEndorse} />
          <Card className="p-5">
            <CardTitle>Realisasi unit</CardTitle>
            <ul className="mt-3 divide-y divide-zinc-100 text-sm">
              {unitRows.map((row) => (
                <li key={row.unit} className="flex items-center justify-between py-2">
                  <span className="text-zinc-700">{row.unit}</span>
                  <span className="tabular-nums text-zinc-900">{formatRupiah(row.receipts)}</span>
                </li>
              ))}
              {unitRows.length === 0 ? <li className="py-4 text-zinc-500">Belum ada data.</li> : null}
            </ul>
          </Card>
        </div>
      ) : null}

      {role === "direktur" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Queue title="Pengajuan menunggu keputusan" hint="Urut terlama, semua unit." rows={submitted?.data ?? []} href="/dashboard/expense/approvals" />
          <BudgetQueue rows={awaitingEndorse} />
          <Card className="lg:col-span-2 p-5">
            <CardTitle>Anggaran vs ajuan vs realisasi per unit</CardTitle>
            <div className="mt-3 overflow-x-auto w-full">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-zinc-400">
                    <th className="pb-2 font-medium">Unit</th>
                    <th className="pb-2 text-right font-medium">Anggaran</th>
                    <th className="pb-2 text-right font-medium">Ajuan</th>
                    <th className="pb-2 text-right font-medium">Realisasi</th>
                    <th className="pb-2 text-right font-medium">Sisa</th>
                  </tr>
                </thead>
                <tbody>
                  {unitRows.map((row) => (
                    <tr key={row.unit} className="border-b border-zinc-50">
                      <td className="py-2.5 text-zinc-900">{row.unit}</td>
                      <td className="py-2.5 text-right tabular-nums">{formatRupiah(row.budget)}</td>
                      <td className="py-2.5 text-right tabular-nums">{formatRupiah(row.requested)}</td>
                      <td className="py-2.5 text-right tabular-nums">{formatRupiah(row.receipts)}</td>
                      <td className="py-2.5 text-right tabular-nums text-zinc-500">{formatRupiah(row.budget - row.requested)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {unitRows.length === 0 ? <p className="py-6 text-center text-sm text-zinc-500">Belum ada anggaran atau pengajuan.</p> : null}
            </div>
          </Card>
        </div>
      ) : null}

      {role === "admin-keuangan" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Queue title="Menunggu pencairan" hint="Pengajuan Disetujui, catat transfer." rows={approved?.data ?? []} href="/dashboard/expense/disbursements" />
          <Queue title="Menunggu verifikasi LPJ" hint="Cocokkan bon, kembalian, dan dana cair." rows={lpjQueue?.data ?? []} href="/dashboard/expense/verifications" />
          <BudgetQueue rows={awaitingEndorse} />
          <Card className="p-5">
            <CardTitle>Pintasan</CardTitle>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Button variant="outline" className="justify-start" onClick={() => router.push("/dashboard/expense/receipts")}>
                <ReceiptText className="h-4 w-4" /> Bon dan nota
              </Button>
              <Button variant="outline" className="justify-start" onClick={() => router.push("/dashboard/expense/reports")}>
                <FileClock className="h-4 w-4" /> Laporan
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {role === "admin" ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Queue title="Menunggu keputusan Direktur" hint="Pengajuan Diajukan." rows={submitted?.data ?? []} href="/dashboard/expense/approvals" />
          <Queue title="Menunggu pencairan" hint="Pengajuan Disetujui." rows={approved?.data ?? []} href="/dashboard/expense/disbursements" />
          <BudgetQueue rows={awaitingEndorse} />
          <Card className="p-5">
            <CardTitle>Administrasi</CardTitle>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <Button variant="outline" className="justify-start" onClick={() => router.push("/dashboard/expense/settings")}>
                <ShieldCheck className="h-4 w-4" /> Pengaturan
              </Button>
              <Button variant="outline" className="justify-start" onClick={() => router.push("/dashboard/expense/budget")}>
                <Wallet className="h-4 w-4" /> Anggaran
              </Button>
              <Button variant="outline" className="justify-start" onClick={() => router.push("/dashboard/expense/reports")}>
                <ClipboardCheck className="h-4 w-4" /> Laporan
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {summary?.overdueLpj ? (
        <Card className="border-amber-200 bg-amber-50/40 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-800">
            <AlertTriangle className="h-4 w-4" /> {summary.overdueLpj} LPJ melewati batas waktu
          </p>
        </Card>
      ) : null}
    </div>
  );
}
