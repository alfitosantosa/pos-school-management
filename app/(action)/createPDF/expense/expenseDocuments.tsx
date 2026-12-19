"use client";

import { categoryLabel } from "@/lib/expense/constants";
import type {
  ExpenseReportResult,
  ExpenseRequestDetail,
} from "@/app/(types)/types/expense-types";
import { formatRupiah } from "@/lib/expense/money";
import {
  Document,
  Page,
  pdf,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { toast } from "sonner";

const INSTITUTION = {
  yayasan: `YAYASAN PENDIDIKAN ${process.env.NEXT_PUBLIC_CLIENT_NAME?.toUpperCase() ?? "RAHMANIYAH"}`,
  name: process.env.NEXT_PUBLIC_CLIENT_NAME ?? "RAHMANIYAH",
  address: "Jl. Koster Ciledug RT.01/01 No.25 Pabuaran Cibinong Bogor",
};

const dateLabel = (value: string | null | undefined) =>
  value
    ? new Date(value).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "-";

const S = StyleSheet.create({
  page: {
    padding: 28,
    fontSize: 8.5,
    fontFamily: "Helvetica",
    color: "#18181b",
  },
  header: { alignItems: "center", marginBottom: 12 },
  yayasan: { fontSize: 10, fontWeight: "bold", letterSpacing: 0.4 },
  school: { fontSize: 11, fontWeight: "bold", marginTop: 1 },
  address: { fontSize: 7.5, color: "#52525b", marginTop: 2 },
  title: {
    fontSize: 12,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 8,
    textAlign: "center",
    color: "#52525b",
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  metaLabel: { color: "#52525b" },
  section: { marginTop: 10 },
  sectionTitle: { fontSize: 9, fontWeight: "bold", marginBottom: 4 },
  tableHead: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#d4d4d8",
    paddingBottom: 3,
    marginBottom: 3,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 2.5,
    borderBottomWidth: 0.5,
    borderColor: "#e4e4e7",
  },
  cellHead: { fontSize: 7.5, color: "#52525b" },
  colNo: { width: "6%" },
  colDate: { width: "14%" },
  colDesc: { width: "36%" },
  colVendor: { width: "24%" },
  colAmount: { width: "20%", textAlign: "right" },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  totalsStrong: { fontWeight: "bold" },
  divider: { borderTopWidth: 1, borderColor: "#18181b", marginVertical: 6 },
  signatureRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 26,
  },
  signBox: { width: "40%", alignItems: "center" },
  signName: {
    marginTop: 40,
    borderTopWidth: 0.5,
    borderColor: "#18181b",
    paddingTop: 3,
    fontSize: 8,
  },
  muted: { color: "#71717a" },
  reportColSmall: { width: "14%" },
  reportColAmount: { width: "13%", textAlign: "right" },
});

const LpjDocument = ({ detail }: { detail: ExpenseRequestDetail }) => (
  <Document>
    <Page size="A4" style={S.page}>
      <View style={S.header}>
        <Text style={S.yayasan}>{INSTITUTION.yayasan}</Text>
        <Text style={S.school}>{INSTITUTION.name}</Text>
        <Text style={S.address}>{INSTITUTION.address}</Text>
      </View>
      <Text style={S.title}>LAPORAN PENGELUARAN (LPJ)</Text>
      <Text style={S.subtitle}>{detail.number}</Text>

      <View style={S.metaRow}>
        <Text style={S.metaLabel}>Nama kegiatan</Text>
        <Text>{detail.name}</Text>
      </View>
      <View style={S.metaRow}>
        <Text style={S.metaLabel}>Bendahara</Text>
        <Text>{detail.treasurerName}</Text>
      </View>
      <View style={S.metaRow}>
        <Text style={S.metaLabel}>Unit / kategori</Text>
        <Text>
          {detail.unit} · {categoryLabel(detail.category)}
        </Text>
      </View>
      <View style={S.metaRow}>
        <Text style={S.metaLabel}>Tenggat LPJ</Text>
        <Text>{dateLabel(detail.lpjDueDate)}</Text>
      </View>
      {detail.purpose ? (
        <View style={S.metaRow}>
          <Text style={S.metaLabel}>Tujuan</Text>
          <Text>{detail.purpose}</Text>
        </View>
      ) : null}

      <View style={S.section}>
        <Text style={S.sectionTitle}>Ringkasan dana</Text>
        <View style={S.totalsRow}>
          <Text>Dana dicairkan</Text>
          <Text style={S.totalsStrong}>
            {formatRupiah(detail.totals.disbursed)}
          </Text>
        </View>
        <View style={S.totalsRow}>
          <Text>Total bon</Text>
          <Text style={S.totalsStrong}>
            {formatRupiah(detail.totals.receipts)}
          </Text>
        </View>
        <View style={S.totalsRow}>
          <Text>Kembalian disetor</Text>
          <Text style={S.totalsStrong}>
            {formatRupiah(detail.totals.change)}
          </Text>
        </View>
        {Number(detail.totals.shortfall) > 0 ? (
          <View style={S.totalsRow}>
            <Text>Kekurangan (ganti rugi)</Text>
            <Text style={S.totalsStrong}>
              {formatRupiah(detail.totals.shortfall)}
            </Text>
          </View>
        ) : null}
        <View style={S.divider} />
        <View style={S.totalsRow}>
          <Text style={S.totalsStrong}>Selisih</Text>
          <Text style={S.totalsStrong}>
            {formatRupiah(detail.totals.remaining)}
          </Text>
        </View>
      </View>

      <View style={S.section}>
        <Text style={S.sectionTitle}>
          Rincian bon ({detail.receipts.length})
        </Text>
        <View style={S.tableHead}>
          <Text style={[S.cellHead, S.colNo]}>No</Text>
          <Text style={[S.cellHead, S.colDate]}>Tanggal</Text>
          <Text style={[S.cellHead, S.colDesc]}>Keterangan</Text>
          <Text style={[S.cellHead, S.colVendor]}>Toko</Text>
          <Text style={[S.cellHead, S.colAmount]}>Nominal</Text>
        </View>
        {detail.receipts.map((receipt, index) => (
          <View key={receipt.id} style={S.tableRow}>
            <Text style={S.colNo}>{index + 1}</Text>
            <Text style={S.colDate}>
              {new Date(receipt.date).toLocaleDateString("id-ID")}
            </Text>
            <Text style={S.colDesc}>{receipt.description}</Text>
            <Text style={S.colVendor}>{receipt.vendor ?? "-"}</Text>
            <Text style={S.colAmount}>{formatRupiah(receipt.amount)}</Text>
          </View>
        ))}
        <View style={[S.totalsRow, { marginTop: 4 }]}>
          <Text style={S.totalsStrong}>Total bon</Text>
          <Text style={S.totalsStrong}>
            {formatRupiah(detail.totals.receipts)}
          </Text>
        </View>
      </View>

      {detail.settlements.length ? (
        <View style={S.section}>
          <Text style={S.sectionTitle}>Kembalian / kekurangan</Text>
          {detail.settlements.map((settlement) => (
            <View key={settlement.id} style={S.totalsRow}>
              <Text>
                {settlement.type === "RETURN_CHANGE"
                  ? "Kembalian disetor"
                  : "Kekurangan"}{" "}
                · {dateLabel(settlement.date)}{" "}
                {settlement.method ? `· ${settlement.method}` : ""}
              </Text>
              <Text>{formatRupiah(settlement.amount)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={S.section}>
        <Text style={S.sectionTitle}>Lampiran bon</Text>
        {detail.attachments.filter((file) => file.kind === "RECEIPT").length ? (
          detail.attachments
            .filter((file) => file.kind === "RECEIPT")
            .map((file) => (
              <Text key={file.id} style={{ fontSize: 8, marginBottom: 1 }}>
                • {file.fileName}
              </Text>
            ))
        ) : (
          <Text style={S.muted}>Belum ada lampiran bon.</Text>
        )}
      </View>

      <View style={S.signatureRow}>
        <View style={S.signBox}>
          <Text>Bendahara</Text>
          <Text style={S.signName}>{detail.treasurerName}</Text>
        </View>
        <View style={S.signBox}>
          <Text>Bendahara Admin</Text>
          <Text style={S.signName}>
            {"......................................"}
          </Text>
        </View>
      </View>
    </Page>
  </Document>
);

const ReportDocument = ({ report }: { report: ExpenseReportResult }) => (
  <Document>
    <Page size="A4" orientation="landscape" style={S.page}>
      <View style={S.header}>
        <Text style={S.yayasan}>{INSTITUTION.yayasan}</Text>
        <Text style={S.school}>{INSTITUTION.name}</Text>
        <Text style={S.address}>{INSTITUTION.address}</Text>
      </View>
      <Text style={S.title}>LAPORAN PENGELUARAN</Text>
      <Text style={S.subtitle}>
        {report.filters.unit ?? "Semua unit"} ·{" "}
        {report.filters.category ?? "Semua kategori"} ·{" "}
        {dateLabel(report.filters.from)} sampai {dateLabel(report.filters.to)}
      </Text>

      <View style={S.tableHead}>
        <Text style={[S.cellHead, { width: "4%" }]}>No</Text>
        <Text style={[S.cellHead, { width: "11%" }]}>Nomor</Text>
        <Text style={[S.cellHead, { width: "17%" }]}>Nama pengajuan</Text>
        <Text style={[S.cellHead, { width: "11%" }]}>Bendahara</Text>
        <Text style={[S.cellHead, S.reportColAmount]}>Anggaran</Text>
        <Text style={[S.cellHead, S.reportColAmount]}>Diajukan</Text>
        <Text style={[S.cellHead, S.reportColAmount]}>Dicairkan</Text>
        <Text style={[S.cellHead, S.reportColAmount]}>Terpakai</Text>
        <Text style={[S.cellHead, S.reportColAmount]}>Kembalian</Text>
        <Text style={[S.cellHead, S.reportColAmount]}>Sisa</Text>
        <Text style={[S.cellHead, { width: "10%" }]}>Status</Text>
      </View>
      {report.rows.map((row, index) => (
        <View key={row.id} style={S.tableRow}>
          <Text style={{ width: "4%" }}>{index + 1}</Text>
          <Text style={{ width: "11%" }}>{row.number}</Text>
          <Text style={{ width: "17%" }}>{row.name}</Text>
          <Text style={{ width: "11%" }}>{row.treasurerName}</Text>
          <Text style={[S.reportColAmount]}>{formatRupiah(row.budget)}</Text>
          <Text style={[S.reportColAmount]}>{formatRupiah(row.requested)}</Text>
          <Text style={[S.reportColAmount]}>{formatRupiah(row.disbursed)}</Text>
          <Text style={[S.reportColAmount]}>{formatRupiah(row.receipts)}</Text>
          <Text style={[S.reportColAmount]}>{formatRupiah(row.change)}</Text>
          <Text style={[S.reportColAmount]}>{formatRupiah(row.remaining)}</Text>
          <Text style={{ width: "10%" }}>{row.status}</Text>
        </View>
      ))}
      <View style={[S.totalsRow, { marginTop: 6 }]}>
        <Text style={S.totalsStrong}>
          Total ({report.summary.count} pengajuan)
        </Text>
        <Text style={S.totalsStrong}>
          {formatRupiah(report.summary.budget)} ·{" "}
          {formatRupiah(report.summary.requested)} ·{" "}
          {formatRupiah(report.summary.disbursed)} ·{" "}
          {formatRupiah(report.summary.receipts)} ·{" "}
          {formatRupiah(report.summary.change)} ·{" "}
          {formatRupiah(report.summary.remaining)}
        </Text>
      </View>
    </Page>
  </Document>
);

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** FR-29: LPJ PDF with the bon list and attachments. */
export async function exportLpjToPdf(detail: ExpenseRequestDetail) {
  try {
    const blob = await pdf(<LpjDocument detail={detail} />).toBlob();
    download(blob, `LPJ-${detail.number.replace(/\//g, "-")}.pdf`);
    toast.success("LPJ berhasil diunduh");
  } catch (error) {
    toast.error(
      `Gagal membuat PDF: ${error instanceof Error ? error.message : "tidak diketahui"}`,
    );
  }
}

/** FR-33: report PDF for the current filters. */
export async function exportExpenseReportToPdf(report: ExpenseReportResult) {
  try {
    const blob = await pdf(<ReportDocument report={report} />).toBlob();
    download(
      blob,
      `Laporan-Pengeluaran-${new Date().toISOString().slice(0, 10)}.pdf`,
    );
    toast.success("Laporan diekspor ke PDF");
  } catch (error) {
    toast.error(
      `Gagal membuat PDF: ${error instanceof Error ? error.message : "tidak diketahui"}`,
    );
  }
}
