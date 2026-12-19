"use client";

import { exportExpenseReportToExcel } from "@/app/(action)/createExcel/expense/exportExpense";
import { exportExpenseReportToPdf } from "@/app/(action)/createPDF/expense/expenseDocuments";
import {
  useExpenseReport,
  useExpenseSettings,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetMajors } from "@/app/(hooks)/hooks/Majors/useMajors";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseReportFilters } from "@/app/(types)/types/expense-types";
import {
  Button,
  Card,
  Money,
  PageHeader,
  SectionEmpty,
  SoftBadge,
  StatusBadge,
  TextInput,
} from "@/components/expense/ui";
import Loading from "@/components/loading";
import {
  EXPENSE_APPROVER_ROLES,
  EXPENSE_PAGE_ROLES,
  EXPENSE_UNITS,
  categoryLabel,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import { formatRupiah } from "@/lib/expense/money";
import { Download, FileSpreadsheet, FileText, Search } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { unauthorized } from "next/navigation";

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export default function ExpenseReportsPage() {
  const { data: settings } = useExpenseSettings();
  const { data: majors } = useGetMajors();
  const { data: session } = useSession();
  const { data: userData } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const role = userData?.role?.name;
  const canFilterUnit = hasExpenseRole(role, EXPENSE_APPROVER_ROLES);
  const canOpen = hasExpenseRole(role, [...EXPENSE_PAGE_ROLES.laporan]);
  const units = majors?.length
    ? majors.map((major) => major.name)
    : [...EXPENSE_UNITS];
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [unit, setUnit] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [term, setTerm] = React.useState("");
  const [page, setPage] = React.useState(1);
  const PAGE_SIZE = 20;

  React.useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const filters: ExpenseReportFilters = {
    from: from || undefined,
    to: to || undefined,
    unit: unit || undefined,
    category: category || undefined,
    search: term || undefined,
  };
  const { data: report, isLoading, isFetching } = useExpenseReport(filters);
  const rows = report?.rows ?? [];
  const summary = report?.summary;
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = rows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  React.useEffect(() => {
    setPage(1);
  }, [from, to, unit, category, term]);

  if (userData && !canOpen) {
    unauthorized();
    return null;
  }

  const handleExcel = () => {
    if (!report) return toast.error("Data belum siap");
    exportExpenseReportToExcel(report);
  };

  const handlePdf = () => {
    if (!report) return toast.error("Data belum siap");
    exportExpenseReportToPdf(report);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan pengeluaran"
        description="Ringkasan per periode, unit, kategori, dan bendahara. Ekspor ke Excel atau PDF."
        actions={
          <>
            <Button
              variant="outline"
              onClick={handleExcel}
              disabled={!report?.rows.length}
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </Button>
            <Button
              variant="outline"
              onClick={handlePdf}
              disabled={!report?.rows.length}
            >
              <FileText className="h-4 w-4" /> PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card className="p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block text-xs text-zinc-500">
                Dari
                <TextInput
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="mt-1"
                />
              </label>
              <label className="block text-xs text-zinc-500">
                Sampai
                <TextInput
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="mt-1"
                />
              </label>
              {canFilterUnit ? (
                <label className="block text-xs text-zinc-500">
                  Unit
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus-visible:border-zinc-400"
                  >
                    <option value="">Semua unit</option>
                    {units.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="block text-xs text-zinc-500">
                Kategori
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus-visible:border-zinc-400"
                >
                  <option value="">Semua kategori</option>
                  {(settings?.categories ?? []).map((item) => (
                    <option key={item} value={item}>
                      {categoryLabel(item)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-zinc-500">
                Cari
                <span className="mt-1 flex h-9 items-center gap-2 rounded-lg border border-zinc-200 px-2.5">
                  <Search className="h-3.5 w-3.5 text-zinc-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Nomor / nama / bendahara"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400"
                  />
                </span>
              </label>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-zinc-950">
                Daftar pengajuan
              </h2>
              <span className="text-xs text-zinc-500">
                {isFetching ? "Memuat…" : `${rows.length} baris`}
              </span>
            </div>

            {isLoading ? (
              <div className="p-6">
                <Loading />
              </div>
            ) : rows.length === 0 ? (
              <div className="p-5">
                <SectionEmpty
                  title="Belum ada data"
                  description="Ubah filter periode, unit, atau kategori."
                />
              </div>
            ) : (
              <>
                <div className="divide-y divide-zinc-100 lg:hidden">
                  {pageRows.map((row) => (
                    <div key={row.id} className="space-y-2 px-4 py-4 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900">
                            {row.name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {row.number} · {row.unit}
                          </p>
                        </div>
                        <StatusBadge status={row.status as never} />
                      </div>
                      <p className="text-xs text-zinc-500">
                        Bendahara: {row.treasurerName} ·{" "}
                        {dateFmt.format(new Date(row.createdAt))}
                      </p>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                        <div>
                          <span className="text-zinc-500">Diajukan</span>
                          <p className="font-medium text-zinc-900">
                            {formatRupiah(row.requested)}
                          </p>
                        </div>
                        <div>
                          <span className="text-zinc-500">Dicairkan</span>
                          <p className="font-medium text-zinc-900">
                            {formatRupiah(row.disbursed)}
                          </p>
                        </div>
                        <div>
                          <span className="text-zinc-500">Terpakai</span>
                          <p className="font-medium text-zinc-900">
                            {formatRupiah(row.receipts)}
                          </p>
                        </div>
                        <div>
                          <span className="text-zinc-500">Sisa</span>
                          <p className="font-medium text-zinc-900">
                            {formatRupiah(row.remaining)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[760px] text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                        <th className="px-5 py-3 font-medium">Nomor</th>
                        <th className="px-3 py-3 font-medium">
                          Nama pengajuan
                        </th>
                        <th className="hidden px-3 py-3 font-medium 2xl:table-cell">
                          Bendahara
                        </th>
                        <th className="hidden px-3 py-3 font-medium xl:table-cell">
                          Unit
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Diajukan
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Dicairkan
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Terpakai
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Sisa
                        </th>
                        <th className="hidden px-3 py-3 font-medium xl:table-cell">
                          Tanggal
                        </th>
                        <th className="px-5 py-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((row) => (
                        <tr
                          key={row.id}
                          className="border-b border-zinc-100 last:border-0"
                        >
                          <td className="whitespace-nowrap px-5 py-3 font-medium text-zinc-900">
                            {row.number}
                          </td>
                          <td className="px-3 py-3 text-zinc-900">
                            {row.name}
                          </td>
                          <td className="hidden px-3 py-3 text-zinc-600 2xl:table-cell">
                            {row.treasurerName}
                          </td>
                          <td className="hidden px-3 py-3 text-zinc-600 xl:table-cell">
                            {row.unit}
                          </td>
                          <td className="px-3 py-3 text-right text-zinc-900">
                            <Money value={row.requested} />
                          </td>
                          <td className="px-3 py-3 text-right text-zinc-900">
                            <Money value={row.disbursed} />
                          </td>
                          <td className="px-3 py-3 text-right text-zinc-900">
                            <Money value={row.receipts} />
                          </td>
                          <td className="px-3 py-3 text-right text-zinc-900">
                            <Money value={row.remaining} />
                          </td>
                          <td className="hidden whitespace-nowrap px-3 py-3 text-zinc-600 xl:table-cell">
                            {dateFmt.format(new Date(row.createdAt))}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge status={row.status as never} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-zinc-50 text-[13px] font-semibold text-zinc-900">
                        <td className="px-5 py-3" colSpan={4}>
                          Total {summary?.count ?? 0} pengajuan
                        </td>
                        <td className="px-3 py-3 text-right">
                          {formatRupiah(summary?.requested ?? 0)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {formatRupiah(summary?.disbursed ?? 0)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {formatRupiah(summary?.receipts ?? 0)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {formatRupiah(summary?.remaining ?? 0)}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}

            {rows.length > PAGE_SIZE ? (
              <div className="flex items-center justify-between gap-4 border-t border-zinc-200 px-5 py-3 text-[13px]">
                <span className="text-zinc-500">
                  Halaman {currentPage} dari {pageCount} · {rows.length} baris
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    variant="outline"
                    disabled={currentPage >= pageCount}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>
        </div>

        <Card className="h-fit p-6">
          <h2 className="text-[15px] font-semibold text-zinc-950">
            Ringkasan periode
          </h2>
          <div className="mt-4 space-y-3 text-sm">
            {[
              ["Diajukan", summary?.requested],
              ["Disetujui", summary?.approved],
              ["Dicairkan", summary?.disbursed],
              ["Terpakai", summary?.receipts],
              ["Kembalian", summary?.change],
              ["Sisa dana (belum kembali)", summary?.remaining],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="flex items-center justify-between"
              >
                <span className="text-zinc-500">{label}</span>
                <span className="font-medium text-zinc-900">
                  {formatRupiah(Number(value ?? 0))}
                </span>
              </div>
            ))}
          </div>
          <div className="my-4 h-px bg-zinc-200" />
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-500">Jumlah pengajuan</span>
            <SoftBadge tone="neutral">{summary?.count ?? 0}</SoftBadge>
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-zinc-500">
            <Download className="mt-0.5 h-3.5 w-3.5" />
            Ekspor mengikuti filter aktif, bukan hanya halaman yang terlihat.
          </p>
        </Card>
      </div>
    </div>
  );
}
