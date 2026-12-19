import type { ExpenseReportResult } from "@/app/(types)/types/expense-types";
import { categoryLabel } from "@/lib/expense/constants";
import { toast } from "sonner";
import * as XLSX from "xlsx";

const fmtDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "-";

const rangeLabel = (filters: ExpenseReportResult["filters"]) => {
  if (!filters.from && !filters.to) return "Semua periode";
  return `${fmtDate(filters.from)} sampai ${fmtDate(filters.to)}`;
};

/** FR-33: export the filtered report to Excel. */
export async function exportExpenseReportToExcel(report: ExpenseReportResult) {
  try {
    const rows = report.rows.map((row, index) => [
      index + 1,
      row.number,
      row.name,
      row.treasurerName,
      row.unit,
      categoryLabel(row.category),
      row.budget,
      row.requested,
      row.approved,
      row.disbursed,
      row.receipts,
      row.change,
      row.remaining,
      row.status,
      fmtDate(row.createdAt),
    ]);

    const header = [
      ["Laporan Pengeluaran"],
      [`Periode: ${rangeLabel(report.filters)}`],
      [
        `Unit: ${report.filters.unit ?? "Semua unit"} · Kategori: ${report.filters.category ?? "Semua kategori"}`,
      ],
      [`Tanggal ekspor: ${fmtDate(new Date().toISOString())}`],
      [],
      [
        "No",
        "Nomor",
        "Nama pengajuan",
        "Bendahara",
        "Unit",
        "Kategori",
        "Anggaran",
        "Diajukan",
        "Disetujui",
        "Dicairkan",
        "Terpakai",
        "Kembalian",
        "Sisa",
        "Status",
        "Tanggal",
      ],
    ];
    const footer = [
      [
        "",
        "",
        "",
        "",
        "",
        "Total",
        report.summary.budget,
        report.summary.requested,
        report.summary.approved,
        report.summary.disbursed,
        report.summary.receipts,
        report.summary.change,
        report.summary.remaining,
      ],
    ];

    const sheet = XLSX.utils.aoa_to_sheet([...header, ...rows, ...footer]);
    sheet["!cols"] = [
      { wch: 4 },
      { wch: 16 },
      { wch: 30 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
      { wch: 18 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Laporan Pengeluaran");
    XLSX.writeFile(
      workbook,
      `Laporan-Pengeluaran-${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
    toast.success("Laporan diekspor ke Excel");
  } catch (error) {
    toast.error(
      `Gagal mengekspor Excel: ${error instanceof Error ? error.message : "tidak diketahui"}`,
    );
  }
}
