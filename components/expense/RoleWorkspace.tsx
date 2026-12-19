"use client";

import {
  useExpenseBudgets,
  useExpenseDashboard,
  useExpenseRequests,
  useExpenseSummary,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import {
  Button,
  Card,
  CardTitle,
  Money,
  SectionEmpty,
  StatusBadge,
} from "@/components/expense/ui";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/expense/money";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  ClipboardCheck,
  FileClock,
  Minus,
  Plus,
  ReceiptText,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

export type WorkspaceRole =
  "bendahara" | "kepala-sekolah" | "direktur" | "admin-keuangan" | "admin";

const COPY: Record<WorkspaceRole, { title: string; description: string }> = {
  bendahara: {
    title: "Ruang Bendahara Pengeluaran",
    description:
      "Susun draf pengajuan, catat bon, dan ajukan LPJ untuk unit Anda.",
  },
  "kepala-sekolah": {
    title: "Ruang Kepala Sekolah",
    description:
      "Periksa anggaran dan pengajuan unit Anda, lalu teruskan ke Direktur.",
  },
  direktur: {
    title: "Ruang Direktur",
    description:
      "Sahkan anggaran, putuskan pengajuan, dan pantau anggaran vs realisasi semua unit.",
  },
  "admin-keuangan": {
    title: "Ruang Admin Keuangan",
    description: "Catat pencairan serta verifikasi bon dan LPJ.",
  },
  admin: {
    title: "Ruang Admin",
    description:
      "Pantau seluruh modul pengeluaran dan kelola pengaturan sistem.",
  },
};

const PALETTE = [
  "#2563EB",
  "#7C3AED",
  "#059669",
  "#D97706",
  "#DC2626",
  "#0891B2",
  "#65A30D",
  "#9333EA",
  "#F59E0B",
  "#10B981",
];

const pct = (part: number | undefined, whole: number | undefined) => {
  if (!whole) return "0%";
  return `${Math.round(((part ?? 0) / whole) * 100)}%`;
};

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
  const { data: revisions } = useExpenseRequests({
    status: "NEED_REVISION",
    limit: 10,
  });
  const { data: submitted } = useExpenseRequests({
    status: "SUBMITTED",
    limit: 10,
  });
  const { data: approved } = useExpenseRequests({
    status: "APPROVED",
    limit: 10,
  });
  const { data: lpjQueue } = useExpenseRequests({
    status: "LPJ_SUBMITTED",
    limit: 10,
  });
  const { data: active } = useExpenseRequests({
    status: "IN_USE,DISBURSED",
    limit: 10,
  });
  const { data: budgets } = useExpenseBudgets({ status: "DISUSUN" });

  const awaitingEndorse = (budgets ?? []).filter(
    (account) => account.submittedAt,
  );
  const unitRows = dashboard?.byUnit ?? [];
  const totals = dashboard?.summary;
  const activity = (dashboard?.requests ?? []).slice(0, 7);
  const composition = unitRows.filter((row) => row.receipts > 0);
  const budgetUsage = totals?.budget
    ? Math.round(((totals.requested ?? 0) / totals.budget) * 100)
    : 0;

  const totalOf = (
    result: { pagination?: { total?: number }; data?: unknown[] } | undefined,
  ) => result?.pagination?.total ?? result?.data?.length ?? 0;
  const actions: { label: string; count: number; href: string }[] = {
    bendahara: [
      {
        label: "Draf saya menunggu dilengkapi",
        count: totalOf(drafts),
        href: "/dashboard/expense/requests",
      },
      {
        label: "Pengajuan perlu revisi",
        count: totalOf(revisions),
        href: "/dashboard/expense/requests",
      },
      {
        label: "Dana berjalan belum ber-LPJ",
        count: totalOf(active),
        href: "/dashboard/expense/receipts",
      },
      {
        label: "LPJ diajukan",
        count: totalOf(lpjQueue),
        href: "/dashboard/expense/lpj",
      },
    ],
    "kepala-sekolah": [
      {
        label: "Draf unit menunggu diteruskan",
        count: totalOf(drafts),
        href: "/dashboard/expense/requests",
      },
      {
        label: "Pengajuan menunggu Direktur",
        count: totalOf(submitted),
        href: "/dashboard/expense/requests",
      },
      {
        label: "Anggaran menunggu diteruskan",
        count: awaitingEndorse.length,
        href: "/dashboard/expense/budget",
      },
    ],
    direktur: [
      {
        label: "Pengajuan menunggu keputusan",
        count: dashboard?.pending.requests ?? 0,
        href: "/dashboard/expense/approvals",
      },
      {
        label: "Anggaran menunggu pengesahan",
        count: awaitingEndorse.length,
        href: "/dashboard/expense/budget",
      },
    ],
    "admin-keuangan": [
      {
        label: "Pengajuan siap dicairkan",
        count: totalOf(approved),
        href: "/dashboard/expense/disbursements",
      },
      {
        label: "LPJ menunggu verifikasi",
        count: totalOf(lpjQueue),
        href: "/dashboard/expense/verifications",
      },
      {
        label: "Pengajuan menunggu keputusan",
        count: dashboard?.pending.requests ?? 0,
        href: "/dashboard/expense/approvals",
      },
    ],
    admin: [
      {
        label: "Pengajuan menunggu keputusan",
        count: dashboard?.pending.requests ?? 0,
        href: "/dashboard/expense/approvals",
      },
      {
        label: "Pengajuan siap dicairkan",
        count: totalOf(approved),
        href: "/dashboard/expense/disbursements",
      },
      {
        label: "LPJ menunggu verifikasi",
        count: totalOf(lpjQueue),
        href: "/dashboard/expense/verifications",
      },
      {
        label: "Anggaran menunggu pengesahan",
        count: awaitingEndorse.length,
        href: "/dashboard/expense/budget",
      },
    ],
  }[role];

  const shortcuts: { label: string; href: string; icon: React.ReactNode }[] = [
    ...(role === "admin"
      ? [
          {
            label: "Pengaturan",
            href: "/dashboard/expense/settings",
            icon: <ShieldCheck className="h-4 w-4" />,
          },
        ]
      : []),
    ...(role === "bendahara" || role === "admin" || role === "admin-keuangan"
      ? [
          {
            label: "Bon dan nota",
            href: "/dashboard/expense/receipts",
            icon: <ReceiptText className="h-4 w-4" />,
          },
        ]
      : []),
    {
      label: "Laporan",
      href: "/dashboard/expense/reports",
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    ...(role === "direktur" ||
    role === "admin" ||
    role === "admin-keuangan" ||
    role === "kepala-sekolah"
      ? [
          {
            label: "Anggaran",
            href: "/dashboard/expense/budget",
            icon: <Wallet className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  const statCards: {
    label: string;
    value: React.ReactNode;
    hint: string;
    caption: string;
    direction: "up" | "down" | "flat";
  }[] = [
    {
      label: "Anggaran",
      value: <Money value={totals?.budget} />,
      hint: "terpakai dari anggaran",
      caption: `${budgetUsage}%`,
      direction: budgetUsage > 100 ? "down" : "up",
    },
    {
      label: "Dicairkan",
      value: <Money value={totals?.disbursed} />,
      hint: "Sudah ditransfer",
      caption: pct(totals?.disbursed, totals?.requested),
      direction: "up",
    },
    {
      label: "Realisasi",
      value: <Money value={totals?.receipts} />,
      hint: "Bon tercatat",
      caption: pct(totals?.receipts, totals?.disbursed),
      direction: "up",
    },
    {
      label: "Belum dipertanggungjawabkan",
      value: <Money value={totals?.unaccounted ?? summary?.totalUnaccounted} />,
      hint: "Dana cair belum ber-LPJ",
      caption: pct(totals?.unaccounted, totals?.disbursed),
      direction: "down",
    },
  ];

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary via-primary to-primary/85 p-6 text-primary-foreground shadow-sm">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary-foreground/10 blur-2xl"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-primary-foreground/70">
              {copy.title}
            </p>
            <p className="mt-4 text-xs text-primary-foreground/80">
              Total diajukan · 12 bulan terakhir
            </p>
            <p className="mt-1 text-[34px] font-semibold leading-none tracking-tight tabular-nums">
              <Money value={totals?.requested ?? summary?.totalRequested} />
            </p>
            <p className="mt-3 text-xs text-primary-foreground/70">
              {totals?.count ?? 0} pengajuan · {unitRows.length} unit ·{" "}
              {format(range.from, "d MMM yyyy", { locale: localeId })} –{" "}
              {format(range.to, "d MMM yyyy", { locale: localeId })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {role === "bendahara" ? (
              <Button
                className="bg-primary-foreground text-primary hover:bg-primary-foreground/90"
                onClick={() => router.push("/dashboard/expense/requests/new")}
              >
                <Plus className="h-4 w-4" /> Pengajuan baru
              </Button>
            ) : null}
            <Button
              className="bg-primary-foreground text-primary hover:bg-primary-foreground/90"
              onClick={() => router.push("/dashboard/expense/chart")}
            >
              <TrendingUp className="h-4 w-4" /> Ringkasan
            </Button>
            <Button
              variant="outline"
              className="border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground"
              onClick={() => router.push("/dashboard/expense/reports")}
            >
              <FileClock className="h-4 w-4" /> Ekspor
            </Button>
            {role === "direktur" ||
            role === "admin" ||
            role === "admin-keuangan" ? (
              <Button
                variant="outline"
                className="border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground"
                onClick={() => router.push("/dashboard/expense/budget")}
              >
                <Wallet className="h-4 w-4" /> Anggaran
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className="p-5">
            <p className="text-[13px] text-muted-foreground">{stat.label}</p>
            <p
              className={`mt-2 text-[22px] font-semibold tracking-tight tabular-nums ${stat.direction === "down" ? "text-amber-700" : "text-foreground"}`}
            >
              {stat.value}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 text-[12px] font-medium ${stat.direction === "down" ? "text-amber-600" : "text-emerald-600"}`}
              >
                {stat.direction === "up" ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : stat.direction === "down" ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : (
                  <Minus className="h-3.5 w-3.5" />
                )}
                {stat.caption}
              </span>
              <span className="text-[12px] text-muted-foreground">
                {stat.hint}
              </span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <CardTitle>Aktivitas terbaru</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Pengajuan terakhir pada periode ini.
              </p>
            </div>
            <Link
              href="/dashboard/expense/requests"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              Lihat semua <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {activity.length === 0 ? (
            <div className="p-5">
              <SectionEmpty
                title="Belum ada pengajuan"
                description="Aktivitas pengajuan akan muncul di sini."
              />
            </div>
          ) : (
            <>
              <div className="divide-y divide-zinc-100 lg:hidden">
                {activity.map((row) => (
                  <Link
                    key={row.id}
                    href={`/dashboard/expense/requests/${row.id}`}
                    className="block px-5 py-4 transition hover:bg-zinc-50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-foreground">
                          {row.name}
                        </p>
                        <p className="text-[12px] text-muted-foreground">
                          {row.number}
                        </p>
                      </div>
                      <StatusBadge status={row.status as never} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {format(new Date(row.createdAt), "d MMM yyyy", {
                          locale: localeId,
                        })}
                      </span>
                      <span>{row.unit}</span>
                      <span className="font-medium tabular-nums text-foreground">
                        {formatRupiah(row.requested)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="whitespace-nowrap">
                        Pengajuan
                      </TableHead>
                      <TableHead className="whitespace-nowrap">
                        Tanggal
                      </TableHead>
                      <TableHead className="whitespace-nowrap">Unit</TableHead>
                      <TableHead className="whitespace-nowrap text-right">
                        Nominal
                      </TableHead>
                      <TableHead className="whitespace-nowrap">
                        Status
                      </TableHead>
                      <TableHead className="w-[1%]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activity.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="py-3">
                          <p className="max-w-[220px] truncate text-[13px] font-medium text-foreground">
                            {row.name}
                          </p>
                          <p className="text-[12px] text-muted-foreground">
                            {row.number}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-3 text-[13px] text-muted-foreground">
                          {format(new Date(row.createdAt), "d MMM yyyy", {
                            locale: localeId,
                          })}
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-3 text-[13px]">
                          {row.unit}
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-3 text-right text-[13px] tabular-nums">
                          {formatRupiah(row.requested)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-3">
                          <StatusBadge status={row.status as never} />
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          <Link
                            href={`/dashboard/expense/requests/${row.id}`}
                            aria-label={`Buka ${row.number}`}
                            className="inline-flex"
                          >
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <CardTitle>Perlu tindakan</CardTitle>
            <ul className="mt-3 space-y-1">
              {actions.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted/50"
                  >
                    <span className="text-[13px] text-foreground">
                      {item.label}
                    </span>
                    <Badge
                      variant={item.count > 0 ? "default" : "secondary"}
                      className="tabular-nums"
                    >
                      {item.count}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <CardTitle>Realisasi per unit</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Porsi bon tercatat per unit.
            </p>
            {composition.length === 0 ? (
              <div className="mt-4">
                <SectionEmpty
                  title="Belum ada realisasi"
                  description="Bon yang dicatat akan muncul di sini."
                />
              </div>
            ) : (
              <>
                <div className="mt-4 h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={composition}
                        dataKey="receipts"
                        nameKey="unit"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {composition.map((row, index) => (
                          <Cell
                            key={row.unit}
                            fill={PALETTE[index % PALETTE.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatRupiah(Number(value))}
                        contentStyle={{
                          borderRadius: 10,
                          borderColor: "hsl(var(--border))",
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {composition.map((row, index) => (
                    <li
                      key={row.unit}
                      className="flex items-center gap-2 text-[12px]"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{
                          backgroundColor: PALETTE[index % PALETTE.length],
                        }}
                      />
                      <span className="min-w-0 flex-1 truncate text-muted-foreground">
                        {row.unit}
                      </span>
                      <span className="tabular-nums text-foreground">
                        {formatRupiah(row.receipts)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card className="p-5">
            <CardTitle>Pintasan</CardTitle>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {shortcuts.map((shortcut) => (
                <Button
                  key={shortcut.href}
                  variant="outline"
                  className="justify-start"
                  onClick={() => router.push(shortcut.href)}
                >
                  {shortcut.icon} {shortcut.label}
                </Button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {summary?.overdueLpj ? (
        <Card className="border-amber-200 bg-amber-50/40 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-800">
            <AlertTriangle className="h-4 w-4" /> {summary.overdueLpj} LPJ
            melewati batas waktu
          </p>
        </Card>
      ) : null}
    </div>
  );
}
