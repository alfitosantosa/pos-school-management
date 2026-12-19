"use client";

import {
  useExpenseReport,
  useExpenseRequests,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import { useGetMajors } from "@/app/(hooks)/hooks/Majors/useMajors";
import type { ExpenseRequestRow } from "@/app/(types)/types/expense-types";
import {
  Button,
  Card,
  Money,
  PageHeader,
  SectionEmpty,
  SoftBadge,
  StatusBadge,
} from "@/components/expense/ui";
import {
  EXPENSE_APPROVER_ROLES,
  EXPENSE_STATUS_LABEL,
  EXPENSE_TREASURER_ROLES,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { exportExpenseReportToExcel } from "@/app/(action)/createExcel/expense/exportExpense";
import { exportExpenseReportToPdf } from "@/app/(action)/createPDF/expense/expenseDocuments";
import { useSession } from "@/lib/authClients";
import { AlertTriangle, FileSpreadsheet, FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import * as React from "react";

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const isOverdue = (row: ExpenseRequestRow) =>
  !!row.lpjDueDate &&
  new Date(row.lpjDueDate) < new Date() &&
  !["COMPLETED", "CANCELLED"].includes(row.status);

export interface ExpenseListProps {
  title: string;
  description?: string;
  statuses?: string;
  basePath: string;
  actionLabel?: string;
  emptyText?: string;
  showCreate?: boolean;
  initialSearch?: string;
  roles?: readonly string[];
}

export function ExpenseList({
  title,
  description,
  statuses,
  basePath,
  emptyText,
  showCreate,
  initialSearch,
  roles,
}: ExpenseListProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const { data: userData, isLoading: isLoadingRole } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const role = userData?.role?.name;
  // Tombol aksi bergantung pada sesi/role; render setelah mount agar SSR dan klien identik.
  const [mounted, setMounted] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState(initialSearch ?? "");
  const [term, setTerm] = React.useState(initialSearch ?? "");
  const [unit, setUnit] = React.useState("");
  const [status, setStatus] = React.useState("");
  const { data: majors } = useGetMajors();

  const effectiveStatus = status || statuses;
  const { data, isLoading, isFetching } = useExpenseRequests({
    page,
    limit: 20,
    search: term || undefined,
    status: effectiveStatus,
    unit: unit || undefined,
  });
  const reportQuery = useExpenseReport(
    {
      search: term || undefined,
      status: effectiveStatus,
      unit: unit || undefined,
    },
    { enabled: false },
  );
  const [exporting, setExporting] = React.useState<"excel" | "pdf" | null>(
    null,
  );

  const canFilterUnit = hasExpenseRole(role, EXPENSE_APPROVER_ROLES);
  const canFilterStatus = !statuses;

  const handleExport = async (type: "excel" | "pdf") => {
    setExporting(type);
    try {
      const result = await reportQuery.refetch();
      const report = result.data;
      if (!report?.rows.length) {
        toast.error("Belum ada data untuk diekspor");
        return;
      }
      if (type === "excel") exportExpenseReportToExcel(report);
      else exportExpenseReportToPdf(report);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menyiapkan laporan",
      );
    } finally {
      setExporting(null);
    }
  };
  // SSR tidak punya role; hitung setelah mount agar HTML server dan klien identik.
  const forbidden =
    mounted && !isLoadingRole && !!roles && !hasExpenseRole(role, [...roles]);
  const canCreate = showCreate && hasExpenseRole(role, EXPENSE_TREASURER_ROLES);
  const rows: ExpenseRequestRow[] = data?.data ?? [];
  const pagination = data?.pagination;
  const totalPages = Math.max(1, pagination?.pages ?? 1);

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setTerm(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  if (forbidden) {
    return (
      <div className="space-y-6">
        <PageHeader title={title} description={description} />
        <Card className="p-8 text-center">
          <SoftBadge tone="warning">Tidak punya akses</SoftBadge>
          <p className="mt-3 text-sm text-zinc-600">
            Halaman ini tidak tersedia untuk peran Anda.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          mounted ? (
            <>
              <Button
                variant="outline"
                onClick={() => void handleExport("excel")}
                disabled={!!exporting}
              >
                <FileSpreadsheet className="h-4 w-4" />{" "}
                {exporting === "excel" ? "Menyiapkan…" : "Excel"}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleExport("pdf")}
                disabled={!!exporting}
              >
                <FileText className="h-4 w-4" />{" "}
                {exporting === "pdf" ? "Menyiapkan…" : "PDF"}
              </Button>
              {canCreate ? (
                <Button
                  onClick={() => router.push("/dashboard/expense/requests/new")}
                >
                  Pengajuan baru
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <div className="flex items-center gap-2 text-[13px] text-zinc-500">
            <span>{pagination?.total ?? 0} pengajuan</span>
            {isFetching ? <span className="text-zinc-400">memuat…</span> : null}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            {canFilterStatus ? (
              <select
                aria-label="Filter status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] text-zinc-900 outline-none sm:h-9 sm:flex-none"
              >
                <option value="">Semua status</option>
                {Object.entries(EXPENSE_STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : null}
            {canFilterUnit ? (
              <select
                aria-label="Filter unit"
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  setPage(1);
                }}
                className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] text-zinc-900 outline-none sm:h-9 sm:flex-none"
              >
                <option value="">Semua unit</option>
                {(majors ?? []).map((item) => (
                  <option key={item.id} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            ) : null}
            <label className="flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-zinc-200 px-2.5 sm:h-9 sm:w-64">
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <input
                aria-label="Cari pengajuan"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor atau nama…"
                className="w-full min-w-0 bg-transparent text-[13px] outline-none placeholder:text-zinc-400"
              />
            </label>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-11 animate-pulse rounded-lg bg-zinc-100"
              />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <SectionEmpty
              title={emptyText ?? "Belum ada pengajuan"}
              description={
                term
                  ? "Coba kata kunci lain."
                  : "Pengajuan baru akan muncul di sini."
              }
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-zinc-100 lg:hidden">
              {rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => router.push(`${basePath}/${row.id}`)}
                  className="block w-full px-4 py-4 text-left transition hover:bg-zinc-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">
                        {row.name}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {row.number} · {row.unit}
                      </p>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>
                  {row.purpose ? (
                    <p className="mt-2 line-clamp-2 text-xs text-zinc-500">
                      {row.purpose}
                    </p>
                  ) : null}
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <span className="text-zinc-500">Diajukan</span>
                      <p className="font-medium text-zinc-900">
                        <Money value={row.totalRequested} />
                      </p>
                    </div>
                    <div>
                      <span className="text-zinc-500">Disetujui</span>
                      <p className="font-medium text-zinc-900">
                        {row.totalApproved ? (
                          <Money value={row.totalApproved} />
                        ) : (
                          "—"
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-zinc-500">Dicairkan</span>
                      <p className="font-medium text-zinc-900">
                        <Money value={row.disbursed} />
                      </p>
                    </div>
                    <div>
                      <span className="text-zinc-500">Terpakai</span>
                      <p className="font-medium text-zinc-900">
                        <Money value={row.receipts} />
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">
                    Bendahara: {row.treasurerName} ·{" "}
                    {dateFmt.format(new Date(row.neededDate))}
                  </p>
                  {isOverdue(row) ? (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                      <AlertTriangle className="h-3 w-3" /> LPJ terlambat
                    </p>
                  ) : null}
                </button>
              ))}
            </div>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[900px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-zinc-200 text-[12px] text-zinc-500">
                    <th className="px-5 py-3 font-medium">Nomor</th>
                    <th className="px-3 py-3 font-medium">Nama pengajuan</th>
                    <th className="hidden px-3 py-3 font-medium 2xl:table-cell">
                      Keterangan
                    </th>
                    <th className="px-3 py-3 font-medium">Unit</th>
                    <th className="hidden px-3 py-3 font-medium 2xl:table-cell">
                      Bendahara
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Diajukan
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Disetujui
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Dicairkan
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Terpakai
                    </th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => router.push(`${basePath}/${row.id}`)}
                      className="cursor-pointer border-b border-zinc-100 last:border-0 hover:bg-zinc-50"
                    >
                      <td className="whitespace-nowrap px-5 py-3 tabular-nums text-zinc-500">
                        {row.number}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-zinc-900">{row.name}</p>
                        <p className="text-[12px] text-zinc-500">
                          {dateFmt.format(new Date(row.neededDate))}
                        </p>
                      </td>
                      <td className="hidden max-w-[200px] px-3 py-3 text-zinc-600 2xl:table-cell">
                        <span className="line-clamp-2">
                          {row.purpose || "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-zinc-700">
                        {row.unit}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-zinc-700 2xl:table-cell">
                        {row.treasurerName}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Money value={row.totalRequested} />
                      </td>
                      <td className="px-3 py-3 text-right">
                        {row.totalApproved ? (
                          <Money value={row.totalApproved} />
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Money value={row.disbursed} />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Money value={row.receipts} />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={row.status} />
                          {isOverdue(row) ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                              <AlertTriangle className="h-3 w-3" /> LPJ
                              terlambat
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex flex-col gap-2 border-t border-zinc-200 px-4 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <span className="text-zinc-500">
            Halaman {pagination?.page ?? page} dari {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </Button>
            <Button
              variant="outline"
              disabled={!pagination?.hasMore}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
