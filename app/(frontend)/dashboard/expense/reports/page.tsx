"use client";

import { exportExpenseReportToExcel } from "@/app/(action)/createExcel/expense/exportExpense";
import { exportExpenseReportToPdf } from "@/app/(action)/createPDF/expense/expenseDocuments";
import { useExpenseReport, useExpenseSettings } from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetMajors } from "@/app/(hooks)/hooks/Majors/useMajors";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseReportFilters } from "@/app/(types)/types/expense-types";
import { Button, Card, Money, PageHeader, SectionEmpty, SoftBadge, StatusBadge, TextInput } from "@/components/expense/ui";
import Loading from "@/components/loading";
import { EXPENSE_APPROVER_ROLES, EXPENSE_UNITS, hasExpenseRole } from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import { formatRupiah } from "@/lib/expense/money";
import { Download, FileSpreadsheet, FileText, Search } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export default function ExpenseReportsPage() {
  const { data: settings } = useExpenseSettings();
  const { data: majors } = useGetMajors();
  const { data: session } = useSession();
  const { data: userData } = useGetUserByIdBetterAuth(session?.user?.id as string);
  const canFilterUnit = hasExpenseRole(userData?.role?.name, EXPENSE_APPROVER_ROLES);
  const units = majors?.length ? majors.map((major) => major.name) : [...EXPENSE_UNITS];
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

  const filters: ExpenseReportFilters = { from: from || undefined, to: to || undefined, unit: unit || undefined, category: category || undefined, search: term || undefined };
  const { data: report, isLoading, isFetching } = useExpenseReport(filters);
  const rows = report?.rows ?? [];
  const summary = report?.summary;
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  React.useEffect(() => {
    setPage(1);
  }, [from, to, unit, category, term]);

  const handleExcel = () => {
    if (!report) return toast.error("Data not ready yet");
    exportExpenseReportToExcel(report);
  };

  const handlePdf = () => {
    if (!report) return toast.error("Data not ready yet");
    exportExpenseReportToPdf(report);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense report"
        description="Summary by period, unit, category, and treasurer. Export to Excel or PDF."
        actions={
          <>
            <Button variant="outline" onClick={handleExcel} disabled={!report?.rows.length}>
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </Button>
            <Button variant="outline" onClick={handlePdf} disabled={!report?.rows.length}>
              <FileText className="h-4 w-4" /> PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card className="p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block text-xs text-zinc-500">
                From
                <TextInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1" />
              </label>
              <label className="block text-xs text-zinc-500">
                To
                <TextInput type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1" />
              </label>
              {canFilterUnit ? (
                <label className="block text-xs text-zinc-500">
                  Unit
                  <select value={unit} onChange={(e) => setUnit(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus-visible:border-zinc-400">
                    <option value="">All units</option>
                    {units.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="block text-xs text-zinc-500">
                Category
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus-visible:border-zinc-400">
                  <option value="">All categories</option>
                  {(settings?.categories ?? []).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-zinc-500">
                Search
                <span className="mt-1 flex h-9 items-center gap-2 rounded-lg border border-zinc-200 px-2.5">
                  <Search className="h-3.5 w-3.5 text-zinc-400" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Number / name / treasurer" className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400" />
                </span>
              </label>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-zinc-950">Request list</h2>
              <span className="text-xs text-zinc-500">{isFetching ? "Loading…" : `${rows.length} rows`}</span>
            </div>

            {isLoading ? (
              <div className="p-6">
                <Loading />
              </div>
            ) : rows.length === 0 ? (
              <div className="p-5">
                <SectionEmpty title="No data" description="Change the period, unit, or category filter." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                      <th className="px-5 py-3 font-medium">Number</th>
                      <th className="px-3 py-3 font-medium">Request name</th>
                      <th className="px-3 py-3 font-medium">Treasurer</th>
                      <th className="px-3 py-3 font-medium">Unit</th>
                      <th className="px-3 py-3 text-right font-medium">Requested</th>
                      <th className="px-3 py-3 text-right font-medium">Disbursed</th>
                      <th className="px-3 py-3 text-right font-medium">Used</th>
                      <th className="px-3 py-3 text-right font-medium">Remaining</th>
                      <th className="px-3 py-3 font-medium">Date</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => (
                      <tr key={row.id} className="border-b border-zinc-100 last:border-0">
                        <td className="whitespace-nowrap px-5 py-3 font-medium text-zinc-900">{row.number}</td>
                        <td className="px-3 py-3 text-zinc-900">{row.name}</td>
                        <td className="px-3 py-3 text-zinc-600">{row.treasurerName}</td>
                        <td className="px-3 py-3 text-zinc-600">{row.unit}</td>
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
                        <td className="whitespace-nowrap px-3 py-3 text-zinc-600">{dateFmt.format(new Date(row.createdAt))}</td>
                        <td className="px-5 py-3">
                          <StatusBadge status={row.status as never} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-zinc-50 text-[13px] font-semibold text-zinc-900">
                      <td className="px-5 py-3" colSpan={4}>
                        Total {summary?.count ?? 0} requests
                      </td>
                      <td className="px-3 py-3 text-right">{formatRupiah(summary?.requested ?? 0)}</td>
                      <td className="px-3 py-3 text-right">{formatRupiah(summary?.disbursed ?? 0)}</td>
                      <td className="px-3 py-3 text-right">{formatRupiah(summary?.receipts ?? 0)}</td>
                      <td className="px-3 py-3 text-right">{formatRupiah(summary?.remaining ?? 0)}</td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {rows.length > PAGE_SIZE ? (
              <div className="flex items-center justify-between gap-4 border-t border-zinc-200 px-5 py-3 text-[13px]">
                <span className="text-zinc-500">
                  Page {currentPage} of {pageCount} · {rows.length} rows
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                    Previous
                  </Button>
                  <Button variant="outline" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>
        </div>

        <Card className="h-fit p-6">
          <h2 className="text-[15px] font-semibold text-zinc-950">Period summary</h2>
          <div className="mt-4 space-y-3 text-sm">
            {[
              ["Requested", summary?.requested],
              ["Approved", summary?.approved],
              ["Disbursed", summary?.disbursed],
              ["Used", summary?.receipts],
              ["Change", summary?.change],
              ["Unaccounted", summary?.remaining],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between">
                <span className="text-zinc-500">{label}</span>
                <span className="font-medium text-zinc-900">{formatRupiah(Number(value ?? 0))}</span>
              </div>
            ))}
          </div>
          <div className="my-4 h-px bg-zinc-200" />
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-500">Request count</span>
            <SoftBadge tone="neutral">{summary?.count ?? 0}</SoftBadge>
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-zinc-500">
            <Download className="mt-0.5 h-3.5 w-3.5" />
            Export follows the active filters, not just the visible page.
          </p>
        </Card>
      </div>
    </div>
  );
}
