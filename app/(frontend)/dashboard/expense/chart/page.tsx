"use client";

import { useExpenseDashboard } from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetMajors } from "@/app/(hooks)/hooks/Majors/useMajors";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import { DatePickerWithRange } from "@/components/date/datePicker";
import Loading from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/lib/authClients";
import {
  EXPENSE_ADMIN_ROLES,
  EXPENSE_DIRECTOR_ROLES,
  EXPENSE_FINANCE_ADMIN_ROLES,
  EXPENSE_PAGE_ROLES,
  EXPENSE_STATUS_LABEL,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { format, subMonths } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  Activity,
  BarChart2,
  Building2,
  CalendarDays,
  ClipboardList,
  Download,
  PieChart as PieIcon,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { unauthorized, useRouter } from "next/navigation";
import * as React from "react";
import type { DateRange } from "react-day-picker";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const fmt = (v: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    notation: v >= 1_000_000_000 ? "compact" : "standard",
  }).format(v);

const fmtFull = (v: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(v);

const fmtNum = (v: number) => new Intl.NumberFormat("id-ID").format(v);

/** Label sumbu: ringkas supaya tidak terpotong (20 jt, 1,5 jt). */
const fmtAxis = (v: number) =>
  new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v);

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

const monthLabel = (year: number, month: number) =>
  format(new Date(year, month - 1, 1), "MMM yy", { locale: localeId });

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: any[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-background/95 backdrop-blur shadow-xl p-3 min-w-[180px]">
      <p className="text-xs font-semibold text-muted-foreground mb-2">
        {label}
      </p>
      {payload.map((p, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-4 text-xs"
        >
          <span className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: p.color }}
            />
            <span className="text-muted-foreground">{p.name}</span>
          </span>
          <span className="font-semibold">
            {p.name === "Pengajuan" ? fmtNum(p.value) : fmt(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function KPICard({
  title,
  value,
  sub,
  icon: Icon,
  trend,
  color,
  loading,
}: {
  title: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  trend?: { value: number; label: string };
  color: string;
  loading?: boolean;
}) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{ backgroundColor: color }}
      />
      <CardContent className="pt-5 pb-4">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-3 w-20" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-muted-foreground font-medium">
                {title}
              </span>
              <div
                className="h-9 w-9 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: color + "18" }}
              >
                <Icon className="h-5 w-5" style={{ color }} />
              </div>
            </div>
            <div className="text-2xl font-bold tracking-tight">{value}</div>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
            {trend && (
              <div className="flex items-center gap-1 mt-2">
                {trend.value >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 text-green-600" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5 text-red-500" />
                )}
                <span
                  className={`text-xs font-medium ${trend.value >= 0 ? "text-green-600" : "text-red-500"}`}
                >
                  {trend.value >= 0 ? "+" : ""}
                  {trend.value}%
                </span>
                <span className="text-xs text-muted-foreground">
                  {trend.label}
                </span>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-48 text-center gap-2">
      <BarChart2 className="h-10 w-10 text-muted-foreground/40" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="space-y-2 p-4">
      {[80, 60, 90, 50, 70, 40, 85].map((h, i) => (
        <div key={i} className="flex items-end gap-1" style={{ height: 16 }}>
          <Skeleton
            className="h-full w-full rounded"
            style={{ opacity: h / 100 }}
          />
        </div>
      ))}
    </div>
  );
}

function ExpenseChart({
  userUnit,
  isAdmin,
  canReview,
}: {
  userUnit?: string;
  isAdmin: boolean;
  canReview: boolean;
}) {
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: subMonths(new Date(), 3),
    to: new Date(),
  });
  const [selectedUnit, setSelectedUnit] = React.useState<string>(
    isAdmin ? "all" : (userUnit ?? "all"),
  );
  const [activeTab, setActiveTab] = React.useState("overview");
  const { data: majors = [] } = useGetMajors();

  const queryUnit = React.useMemo(() => {
    if (!isAdmin) return userUnit;
    return selectedUnit === "all" ? undefined : selectedUnit;
  }, [isAdmin, selectedUnit, userUnit]);

  const { data, isLoading, refetch, isFetching } = useExpenseDashboard({
    from: dateRange?.from,
    to: dateRange?.to,
    unit: queryUnit,
  });

  const summary = data?.summary ?? {
    requested: 0,
    approved: 0,
    disbursed: 0,
    receipts: 0,
    count: 0,
    budget: 0,
    unaccounted: 0,
  };
  const byMonth = data?.byMonth ?? [];
  const byUnit = data?.byUnit ?? [];
  const byUnitMonthly = data?.byUnitMonthly ?? [];
  const requests = data?.requests ?? [];
  const pending = data?.pending ?? { requests: 0, budgets: 0 };
  const router = useRouter();

  const usedPct =
    summary.disbursed > 0
      ? Math.round((summary.receipts / summary.disbursed) * 100)
      : 0;

  const monthlyChartData = byMonth.map((d) => ({
    period: monthLabel(d.year, d.month),
    Total: d.requested,
    Pengajuan: d.count,
    Dicairkan: d.disbursed,
    Terpakai: d.receipts,
  }));

  const unitPieData = byUnit.map((d) => ({
    name: d.unit,
    value: d.requested,
    count: d.count,
  }));

  const unitNames = Array.from(new Set(byUnitMonthly.map((d) => d.unit)));
  const periodKeys = Array.from(
    new Set(byUnitMonthly.map((d) => monthLabel(d.year, d.month))),
  ).sort((a, b) => {
    const idx = (p: string) => {
      const entry = byMonth.find((m) => monthLabel(m.year, m.month) === p);
      return entry ? entry.year * 12 + entry.month : 0;
    };
    return idx(a) - idx(b);
  });

  const multiLineData = periodKeys.map((period) => {
    const row: Record<string, string | number> = { period };
    unitNames.forEach((unit) => {
      const entry = byUnitMonthly.find(
        (d) => monthLabel(d.year, d.month) === period && d.unit === unit,
      );
      row[unit] = entry?.requested ?? 0;
    });
    return row;
  });

  const dateLabel =
    dateRange?.from && dateRange?.to
      ? `${format(dateRange.from, "d MMM yyyy", { locale: localeId })} – ${format(dateRange.to, "d MMM yyyy", { locale: localeId })}`
      : "Belum dipilih";

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Ringkasan Pengeluaran
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Anggaran, ajuan, dan realisasi pengeluaran per unit
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs gap-1.5 py-1.5">
            <CalendarDays className="h-3 w-3" />
            {dateLabel}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/dashboard/expense/reports")}
          >
            <Download className="h-3.5 w-3.5 mr-1.5" />
            Ekspor
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 mr-1.5 ${isFetching ? "animate-spin" : ""}`}
            />
            Muat ulang
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="py-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm font-medium text-muted-foreground">
                Periode:
              </span>
            </div>

            <DatePickerWithRange date={dateRange} setDate={setDateRange} />

            {isAdmin && (
              <>
                <Separator orientation="vertical" className="h-8" />
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm font-medium text-muted-foreground">
                    Unit:
                  </span>
                </div>
                <Select value={selectedUnit} onValueChange={setSelectedUnit}>
                  <SelectTrigger className="w-52 h-9">
                    <SelectValue placeholder="Semua unit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua unit</SelectItem>
                    {(majors as any[]).map((m) => (
                      <SelectItem key={m.id} value={m.name}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}

            <div className="ml-auto flex items-center gap-1.5">
              {[
                { label: "1 Bln", months: 1 },
                { label: "3 Bln", months: 3 },
                { label: "6 Bln", months: 6 },
                { label: "1 Thn", months: 12 },
              ].map(({ label, months }) => (
                <Button
                  key={label}
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() =>
                    setDateRange({
                      from: subMonths(new Date(), months),
                      to: new Date(),
                    })
                  }
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total dianggarkan"
          value={isLoading ? "—" : fmt(summary.budget)}
          sub="Akun yang sudah disahkan"
          icon={Wallet}
          color="#2563EB"
          loading={isLoading}
        />
        <KPICard
          title="Sudah dicairkan"
          value={isLoading ? "—" : fmt(summary.disbursed)}
          sub={
            summary.requested > 0
              ? `${Math.round((summary.disbursed / summary.requested) * 100)}% dari total diajukan`
              : "Belum ada ajuan"
          }
          icon={ClipboardList}
          color="#7C3AED"
          loading={isLoading}
        />
        <KPICard
          title="Sudah dibelanjakan"
          value={isLoading ? "—" : fmt(summary.receipts)}
          sub={`${usedPct}% dari dana dicairkan`}
          icon={Activity}
          color="#059669"
          loading={isLoading}
        />
        <KPICard
          title="Belum dipertanggungjawabkan"
          value={isLoading ? "—" : fmt(summary.unaccounted)}
          sub="Dana cair dikurangi bon valid dan kembalian"
          icon={Building2}
          color="#D97706"
          loading={isLoading}
        />
      </div>

      {canReview && (pending.requests > 0 || pending.budgets > 0) ? (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Perlu keputusan</p>
              <p className="text-xs text-muted-foreground">
                {pending.requests} pengajuan menunggu keputusan ·{" "}
                {pending.budgets} akun anggaran menunggu pengesahan
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => router.push("/dashboard/expense/approvals")}
            >
              Buka antrean
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid grid-cols-4 w-full max-w-2xl">
          <TabsTrigger value="overview" className="gap-1.5 text-xs">
            <Activity className="h-3.5 w-3.5" />
            Ringkasan
          </TabsTrigger>
          <TabsTrigger value="unit" className="gap-1.5 text-xs">
            <PieIcon className="h-3.5 w-3.5" />
            Per Unit
          </TabsTrigger>
          <TabsTrigger value="comparison" className="gap-1.5 text-xs">
            <BarChart2 className="h-3.5 w-3.5" />
            Perbandingan
          </TabsTrigger>
          <TabsTrigger value="requests" className="gap-1.5 text-xs">
            <ClipboardList className="h-3.5 w-3.5" />
            Pengajuan
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Pengajuan Bulanan</CardTitle>
                <CardDescription className="text-xs">
                  Total nominal pengajuan per bulan dalam periode terpilih
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <ChartSkeleton />
                ) : monthlyChartData.length === 0 ? (
                  <EmptyChart message="Tidak ada data dalam rentang tanggal ini" />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart
                      data={monthlyChartData}
                      margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="gradExpense"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#2563EB"
                            stopOpacity={0.2}
                          />
                          <stop
                            offset="95%"
                            stopColor="#2563EB"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis
                        dataKey="period"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={fmtAxis}
                        width={44}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="Total"
                        stroke="#2563EB"
                        strokeWidth={2.5}
                        fill="url(#gradExpense)"
                        dot={{ r: 3, fill: "#2563EB" }}
                        activeDot={{ r: 5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Jumlah Pengajuan</CardTitle>
                <CardDescription className="text-xs">
                  Banyak pengajuan per bulan
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <ChartSkeleton />
                ) : monthlyChartData.length === 0 ? (
                  <EmptyChart message="Tidak ada data" />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={monthlyChartData}
                      margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#f0f0f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="period"
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                        width={28}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar
                        dataKey="Pengajuan"
                        fill="#7C3AED"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      >
                        {monthlyChartData.map((_, i) => (
                          <Cell
                            key={i}
                            fill={`hsl(${258 + i * 8}, 70%, ${55 + (i % 3) * 5}%)`}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {!isLoading && byMonth.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Rincian Bulanan</CardTitle>
                <CardDescription className="text-xs">
                  Breakdown lengkap per bulan
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y lg:hidden">
                  {byMonth.map((row, i) => {
                    const pct =
                      summary.requested > 0
                        ? Math.round((row.requested / summary.requested) * 100)
                        : 0;
                    return (
                      <div key={i} className="space-y-2 px-4 py-4 text-sm">
                        <div className="flex items-center justify-between">
                          <p className="font-medium">
                            {monthLabel(row.year, row.month)}
                          </p>
                          <span className="text-xs text-muted-foreground">
                            {pct}%
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                          <div>
                            <span className="text-muted-foreground">
                              Jumlah
                            </span>
                            <p>{fmtNum(row.count)}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Ajuan</span>
                            <p className="font-semibold text-blue-600">
                              {fmtFull(row.requested)}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">
                              Dicairkan
                            </span>
                            <p>{fmt(row.disbursed)}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">
                              Terpakai
                            </span>
                            <p>{fmt(row.receipts)}</p>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted">
                          <div
                            className="h-1.5 rounded-full bg-blue-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Periode
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Jumlah
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Ajuan
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Dicairkan
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Terpakai
                        </th>
                        <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Porsi
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {byMonth.map((row, i) => {
                        const pct =
                          summary.requested > 0
                            ? Math.round(
                                (row.requested / summary.requested) * 100,
                              )
                            : 0;
                        return (
                          <tr
                            key={i}
                            className={`border-b ${i % 2 === 1 ? "bg-muted/20" : ""} hover:bg-muted/30 transition-colors`}
                          >
                            <td className="px-4 py-2.5 font-medium">
                              {monthLabel(row.year, row.month)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums">
                              {fmtNum(row.count)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-blue-600">
                              {fmtFull(row.requested)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                              {fmt(row.disbursed)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                              {fmt(row.receipts)}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-muted rounded-full h-1.5 max-w-[80px]">
                                  <div
                                    className="bg-blue-500 h-1.5 rounded-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-xs text-muted-foreground tabular-nums w-8 text-right">
                                  {pct}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-blue-50 dark:bg-blue-950/30 border-t-2">
                        <td className="px-4 py-3 font-bold text-sm">Total</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums">
                          {fmtNum(summary.count)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-blue-700">
                          {fmtFull(summary.requested)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-muted-foreground">
                          {fmt(summary.disbursed)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-muted-foreground">
                          {fmt(summary.receipts)}
                        </td>
                        <td className="px-4 py-3" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="unit" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Distribusi per Unit</CardTitle>
                <CardDescription className="text-xs">
                  Porsi total pengajuan per unit
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <ChartSkeleton />
                ) : unitPieData.length === 0 ? (
                  <EmptyChart message="Tidak ada data per unit" />
                ) : (
                  <div className="flex flex-col items-center">
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={unitPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={90}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {unitPieData.map((_, i) => (
                            <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: any) =>
                            value ? [fmtFull(Number(value)), "Total"] : ["", ""]
                          }
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 w-full mt-2">
                      {unitPieData.map((d, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-sm shrink-0"
                            style={{
                              backgroundColor: PALETTE[i % PALETTE.length],
                            }}
                          />
                          <span className="text-muted-foreground truncate">
                            {d.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Anggaran vs Ajuan vs Realisasi
                </CardTitle>
                <CardDescription className="text-xs">
                  Perbandingan per unit dalam periode terpilih
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <ChartSkeleton />
                ) : byUnit.length === 0 ? (
                  <EmptyChart message="Tidak ada data per unit" />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={byUnit}
                      layout="vertical"
                      margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="#f0f0f0"
                      />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={fmtAxis}
                      />
                      <YAxis
                        dataKey="unit"
                        type="category"
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                        width={120}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar
                        dataKey="budget"
                        name="Anggaran"
                        fill="#94A3B8"
                        radius={[0, 3, 3, 0]}
                        maxBarSize={14}
                      />
                      <Bar
                        dataKey="requested"
                        name="Ajuan"
                        fill="#2563EB"
                        radius={[0, 3, 3, 0]}
                        maxBarSize={14}
                      />
                      <Bar
                        dataKey="receipts"
                        name="Realisasi"
                        fill="#059669"
                        radius={[0, 3, 3, 0]}
                        maxBarSize={14}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {!isLoading && byUnit.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Rincian per Unit</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y lg:hidden">
                  {byUnit.map((row, i) => {
                    const pct =
                      summary.requested > 0
                        ? Math.round((row.requested / summary.requested) * 100)
                        : 0;
                    return (
                      <div key={i} className="space-y-2 px-4 py-4 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-sm"
                              style={{
                                backgroundColor: PALETTE[i % PALETTE.length],
                              }}
                            />
                            <p className="truncate font-medium">{row.unit}</p>
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {pct}%
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                          <div>
                            <span className="text-muted-foreground">
                              Anggaran
                            </span>
                            <p>{fmtFull(row.budget)}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Ajuan</span>
                            <p className="font-semibold">
                              {fmtFull(row.requested)}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">
                              Realisasi
                            </span>
                            <p>{fmt(row.receipts)}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">
                              Dicairkan
                            </span>
                            <p>{fmt(row.disbursed)}</p>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted">
                          <div
                            className="h-1.5 rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: PALETTE[i % PALETTE.length],
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          #
                        </th>
                        <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Unit
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Anggaran
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Ajuan
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Realisasi
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Dicairkan
                        </th>
                        <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground">
                          Kontribusi
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {byUnit.map((row, i) => {
                        const pct =
                          summary.requested > 0
                            ? Math.round(
                                (row.requested / summary.requested) * 100,
                              )
                            : 0;
                        return (
                          <tr
                            key={i}
                            className={`border-b ${i % 2 === 1 ? "bg-muted/20" : ""} hover:bg-muted/30 transition-colors`}
                          >
                            <td className="px-4 py-2.5 text-muted-foreground text-xs">
                              {i + 1}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                                  style={{
                                    backgroundColor:
                                      PALETTE[i % PALETTE.length],
                                  }}
                                />
                                <span className="font-medium">{row.unit}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                              {fmtFull(row.budget)}
                            </td>
                            <td
                              className="px-4 py-2.5 text-right tabular-nums font-semibold"
                              style={{ color: PALETTE[i % PALETTE.length] }}
                            >
                              {fmtFull(row.requested)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                              {fmt(row.receipts)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                              {fmt(row.disbursed)}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-muted rounded-full h-1.5 max-w-[80px]">
                                  <div
                                    className="h-1.5 rounded-full"
                                    style={{
                                      width: `${pct}%`,
                                      backgroundColor:
                                        PALETTE[i % PALETTE.length],
                                    }}
                                  />
                                </div>
                                <span className="text-xs text-muted-foreground tabular-nums w-8 text-right">
                                  {pct}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="comparison" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Tren Bulanan per Unit
                </CardTitle>
                <CardDescription className="text-xs">
                  Perbandingan pengajuan antar unit dalam satu grafik
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <ChartSkeleton />
                ) : multiLineData.length === 0 ? (
                  <EmptyChart message="Tidak ada data perbandingan" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart
                      data={multiLineData}
                      margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis
                        dataKey="period"
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => fmt(v).replace("Rp", "").trim()}
                        width={52}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      {unitNames.map((name, i) => (
                        <Line
                          key={name}
                          type="monotone"
                          dataKey={name}
                          stroke={PALETTE[i % PALETTE.length]}
                          strokeWidth={2}
                          dot={{ r: 3 }}
                          activeDot={{ r: 5 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {isAdmin && byUnitMonthly.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    Perbandingan Bulanan (Batang)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Grouped bar chart per unit per bulan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart
                      data={multiLineData}
                      margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#f0f0f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="period"
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 9 }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => fmt(v).replace("Rp", "").trim()}
                        width={52}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      {unitNames.map((name, i) => (
                        <Bar
                          key={name}
                          dataKey={name}
                          fill={PALETTE[i % PALETTE.length]}
                          radius={[3, 3, 0, 0]}
                          maxBarSize={32}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
        <TabsContent value="requests" className="mt-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Pengajuan</CardTitle>
              <CardDescription className="text-xs">
                Pengajuan terbaru dalam periode terpilih. Klik baris untuk
                membuka detail.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y lg:hidden">
                {requests.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() =>
                      router.push(`/dashboard/expense/requests/${row.id}`)
                    }
                    className="block w-full space-y-2 px-4 py-4 text-left text-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{row.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.number} · {row.unit}
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-xs">
                        {EXPENSE_STATUS_LABEL[
                          row.status as keyof typeof EXPENSE_STATUS_LABEL
                        ] ?? row.status}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <div>
                        <span className="text-muted-foreground">Anggaran</span>
                        <p>{fmtFull(row.budget)}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Ajuan</span>
                        <p className="font-semibold">
                          {fmtFull(row.requested)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Realisasi</span>
                        <p>{fmt(row.receipts)}</p>
                      </div>
                    </div>
                  </button>
                ))}
                {requests.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada pengajuan pada periode ini.
                  </p>
                ) : null}
              </div>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">
                        Pengajuan
                      </th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                        Anggaran
                      </th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                        Ajuan
                      </th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">
                        Realisasi
                      </th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((row, i) => (
                      <tr
                        key={row.id}
                        className={`border-b ${i % 2 === 1 ? "bg-muted/20" : ""} hover:bg-muted/30 transition-colors cursor-pointer`}
                        onClick={() =>
                          router.push(`/dashboard/expense/requests/${row.id}`)
                        }
                      >
                        <td className="px-4 py-2.5">
                          <p className="font-medium">{row.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {row.number} · {row.unit}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                          {fmtFull(row.budget)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                          {fmtFull(row.requested)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {fmt(row.receipts)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge variant="outline" className="text-xs">
                            {EXPENSE_STATUS_LABEL[
                              row.status as keyof typeof EXPENSE_STATUS_LABEL
                            ] ?? row.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {requests.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada pengajuan pada periode ini.
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ExpenseChartPage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );

  if (isPending || isLoading) return <Loading />;

  const role = userData?.role?.name;
  if (!hasExpenseRole(role, [...EXPENSE_PAGE_ROLES.laporan])) {
    unauthorized();
    return null;
  }

  // Hanya Direktur, Admin Keuangan, dan Admin yang boleh memilih unit lain; Bendahara & Kepala Sekolah terkunci ke unitnya.
  const isAdmin = hasExpenseRole(role, [
    ...EXPENSE_DIRECTOR_ROLES,
    ...EXPENSE_FINANCE_ADMIN_ROLES,
    ...EXPENSE_ADMIN_ROLES,
  ]);
  // Panel "Perlu keputusan" hanya untuk pemutus: Direktur, Admin Keuangan, Admin (PRD §7).
  return (
    <ExpenseChart
      isAdmin={isAdmin}
      canReview={isAdmin}
      userUnit={userData?.major?.name}
    />
  );
}
