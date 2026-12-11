import type { ExpenseReportResult } from "@/app/(types)/types/expense-types";
import { toast } from "sonner";
import * as XLSX from "xlsx";

const fmtDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }) : "-";

const rangeLabel = (filters: ExpenseReportResult["filters"]) => {
  if (!filters.from && !filters.to) return "All periods";
  return `${fmtDate(filters.from)} to ${fmtDate(filters.to)}`;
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
      row.category,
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
      ["Expense Report"],
      [`Period: ${rangeLabel(report.filters)}`],
      [`Unit: ${report.filters.unit ?? "All units"} · Category: ${report.filters.category ?? "All categories"}`],
      [`Export Date: ${fmtDate(new Date().toISOString())}`],
      [],
      ["No", "Number", "Request name", "Treasurer", "Unit", "Category", "Requested", "Approved", "Disbursed", "Used", "Change", "Remaining", "Status", "Date"],
    ];
    const footer = [["", "", "", "", "", "Total", report.summary.requested, report.summary.approved, report.summary.disbursed, report.summary.receipts, report.summary.change, report.summary.remaining]];

    const sheet = XLSX.utils.aoa_to_sheet([...header, ...rows, ...footer]);
    sheet["!cols"] = [{ wch: 4 }, { wch: 16 }, { wch: 30 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 18 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Expense Report");
    XLSX.writeFile(workbook, `Expense-Report-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Report exported to Excel");
  } catch (error) {
    toast.error(`Failed to export Excel: ${error instanceof Error ? error.message : "unknown"}`);
  }
}
