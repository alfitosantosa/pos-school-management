"use client";

import type {
  StudentInfoExportData,
  StudentInfoPaymentItem,
} from "@/app/(types)/types/student-information";
import {
  Document,
  Page,
  pdf,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import React from "react";
import { toast } from "sonner";

const INSTITUTION = {
  yayasan: `YAYASAN PENDIDIKAN ${process.env.NEXT_PUBLIC_CLIENT_NAME?.toUpperCase() ?? "RAHMANIYAH"}`,
  name: process.env.NEXT_PUBLIC_CLIENT_NAME ?? "RAHMANIYAH",
  address: "Jl. Koster Ciledug RT.01/01 No.25 Pabuaran Cibinong Bogor",
};

const rupiah = (value: number) =>
  `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0)}`;
const dateLabel = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};
const genderLabel = (value?: string | null) =>
  value === "L" ? "Laki-laki" : value === "P" ? "Perempuan" : value || "-";
const statusLabel = (status: string) =>
  status === "paid"
    ? "Lunas"
    : status === "overdue"
      ? "Terlambat"
      : status === "pending"
        ? "Menunggu"
        : status;

const S = StyleSheet.create({
  page: { padding: 28, fontSize: 8, fontFamily: "Helvetica", color: "#18181b" },
  header: { alignItems: "center", marginBottom: 10 },
  yayasan: { fontSize: 9.5, fontWeight: "bold", letterSpacing: 0.4 },
  school: { fontSize: 11, fontWeight: "bold", marginTop: 1 },
  address: { fontSize: 7, color: "#52525b", marginTop: 2 },
  title: {
    fontSize: 12,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 8,
  },
  section: { marginTop: 10 },
  sectionTitle: {
    fontSize: 9,
    fontWeight: "bold",
    marginBottom: 5,
    color: "#18181b",
  },
  profileBox: {
    borderWidth: 0.5,
    borderColor: "#d4d4d8",
    borderRadius: 4,
    padding: 8,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  profileCell: { width: "50%", marginBottom: 5, paddingRight: 8 },
  label: { fontSize: 6.5, color: "#71717a", marginBottom: 1 },
  value: { fontSize: 8, fontWeight: "bold" },
  summaryRow: { flexDirection: "row", marginBottom: 6 },
  summaryCard: {
    width: "25%",
    borderWidth: 0.5,
    borderColor: "#d4d4d8",
    borderRadius: 3,
    padding: 6,
    marginRight: 5,
  },
  summaryLabel: { fontSize: 6.5, color: "#71717a" },
  summaryValue: { fontSize: 9, fontWeight: "bold", marginTop: 2 },
  tableHead: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#71717a",
    paddingBottom: 3,
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 2.5,
    borderBottomWidth: 0.4,
    borderColor: "#e4e4e7",
  },
  cellHead: { fontSize: 6.5, color: "#52525b" },
  cell: { fontSize: 7 },
  colNo: { width: "5%" },
  colName: { width: "27%" },
  colSku: { width: "13%" },
  colPeriod: { width: "12%" },
  colQty: { width: "7%", textAlign: "center" },
  colAmount: { width: "14%", textAlign: "right" },
  colSubtotal: { width: "14%", textAlign: "right" },
  colStatus: { width: "8%", textAlign: "right" },
  txColNo: { width: "5%" },
  txColReceipt: { width: "18%" },
  txColDate: { width: "14%" },
  txColMonth: { width: "11%" },
  txColAmount: { width: "15%", textAlign: "right" },
  txColStatus: { width: "11%" },
  txColBank: { width: "26%" },
  muted: { color: "#71717a" },
  empty: {
    fontSize: 8,
    color: "#71717a",
    paddingVertical: 8,
    textAlign: "center",
  },
  footer: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    color: "#71717a",
  },
});

function StudentDocument({ data }: { data: StudentInfoExportData }) {
  const { student, billingItems, payments, generatedAt } = data;
  const unpaid = billingItems.filter((item) => !item.isPaid);
  const paid = billingItems.filter((item) => item.isPaid);
  const sum = (list: StudentInfoPaymentItem[]) =>
    list.reduce((total, item) => total + (Number(item.subtotal) || 0), 0);
  const totalUnpaid = sum(unpaid);
  const totalPaid = sum(paid);
  const totalTagihan = totalUnpaid + totalPaid;

  const profileRows: [string, string][] = [
    ["Nama Lengkap", student.name ?? "-"],
    ["NISN", student.nisn ?? "-"],
    ["NIK", student.nik ?? "-"],
    ["Jenis Kelamin", genderLabel(student.gender)],
    [
      "Tempat, Tanggal Lahir",
      `${student.birthPlace ?? "-"}, ${dateLabel(student.birthDate)}`,
    ],
    ["Kelas", student.class?.name ?? "-"],
    ["Branch", student.major?.name ?? "-"],
    ["Tahun Ajaran", student.academicYear?.year ?? "-"],
    ["Kelompok Tahfidz", student.tahfidzGroup?.name ?? "-"],
    ["Status", student.status ?? "-"],
    ["Email", student.email ?? "-"],
    ["No. HP Orang Tua", student.parentPhone ?? "-"],
    ["Tanggal Masuk", dateLabel(student.enrollmentDate)],
    ["Tanggal Lulus", dateLabel(student.graduationDate)],
    ["Alamat", student.address ?? "-"],
  ];

  return (
    <Document>
      <Page size="A4" style={S.page} wrap>
        <View style={S.header}>
          <Text style={S.yayasan}>{INSTITUTION.yayasan}</Text>
          <Text style={S.school}>{INSTITUTION.name}</Text>
          <Text style={S.address}>{INSTITUTION.address}</Text>
        </View>
        <Text style={S.title}>INFORMASI SISWA &amp; RIWAYAT PEMBAYARAN</Text>

        <View style={S.profileBox}>
          {profileRows.map(([label, value]) => (
            <View key={label} style={S.profileCell}>
              <Text style={S.label}>{label}</Text>
              <Text style={S.value}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={S.section}>
          <Text style={S.sectionTitle}>Ringkasan Keuangan</Text>
          <View style={S.summaryRow}>
            <View style={S.summaryCard}>
              <Text style={S.summaryLabel}>Total Tagihan</Text>
              <Text style={S.summaryValue}>{rupiah(totalTagihan)}</Text>
            </View>
            <View style={S.summaryCard}>
              <Text style={S.summaryLabel}>Belum Lunas ({unpaid.length})</Text>
              <Text style={S.summaryValue}>{rupiah(totalUnpaid)}</Text>
            </View>
            <View style={S.summaryCard}>
              <Text style={S.summaryLabel}>Sudah Lunas ({paid.length})</Text>
              <Text style={S.summaryValue}>{rupiah(totalPaid)}</Text>
            </View>
            <View style={[S.summaryCard, { marginRight: 0 }]}>
              <Text style={S.summaryLabel}>Transaksi</Text>
              <Text style={S.summaryValue}>{payments.length} transaksi</Text>
            </View>
          </View>
        </View>

        <View style={S.section}>
          <Text style={S.sectionTitle}>
            Rincian Tagihan ({billingItems.length} item)
          </Text>
          {billingItems.length === 0 ? (
            <Text style={S.empty}>Belum ada tagihan</Text>
          ) : (
            <>
              <View style={S.tableHead}>
                <Text style={[S.cellHead, S.colNo]}>No</Text>
                <Text style={[S.cellHead, S.colName]}>Jenis Tagihan</Text>
                <Text style={[S.cellHead, S.colSku]}>SKU</Text>
                <Text style={[S.cellHead, S.colPeriod]}>Bulan/Tahun</Text>
                <Text style={[S.cellHead, S.colQty]}>Qty</Text>
                <Text style={[S.cellHead, S.colAmount]}>Harga</Text>
                <Text style={[S.cellHead, S.colSubtotal]}>Subtotal</Text>
                <Text style={[S.cellHead, S.colStatus]}>Status</Text>
              </View>
              {billingItems.map((item, index) => (
                <View key={item.id} style={S.tableRow} wrap={false}>
                  <Text style={[S.cell, S.colNo]}>{index + 1}</Text>
                  <Text style={[S.cell, S.colName]}>{item.name}</Text>
                  <Text style={[S.cell, S.colSku]}>
                    {item.skuType || item.PaymentType?.name || "-"}
                  </Text>
                  <Text style={[S.cell, S.colPeriod]}>
                    {item.month}/{item.year}
                  </Text>
                  <Text style={[S.cell, S.colQty]}>{item.quantity}</Text>
                  <Text style={[S.cell, S.colAmount]}>
                    {rupiah(Number(item.amount) || 0)}
                  </Text>
                  <Text style={[S.cell, S.colSubtotal]}>
                    {rupiah(Number(item.subtotal) || 0)}
                  </Text>
                  <Text style={[S.cell, S.colStatus]}>
                    {item.isPaid ? "Lunas" : "Belum"}
                  </Text>
                </View>
              ))}
            </>
          )}
        </View>

        <View style={S.section}>
          <Text style={S.sectionTitle}>
            Riwayat Transaksi ({payments.length} transaksi)
          </Text>
          {payments.length === 0 ? (
            <Text style={S.empty}>Belum ada transaksi pembayaran</Text>
          ) : (
            <>
              <View style={S.tableHead}>
                <Text style={[S.cellHead, S.txColNo]}>No</Text>
                <Text style={[S.cellHead, S.txColReceipt]}>No. Kwitansi</Text>
                <Text style={[S.cellHead, S.txColDate]}>Tgl Bayar</Text>
                <Text style={[S.cellHead, S.txColMonth]}>Bulan</Text>
                <Text style={[S.cellHead, S.txColAmount]}>Nominal</Text>
                <Text style={[S.cellHead, S.txColStatus]}>Status</Text>
                <Text style={[S.cellHead, S.txColBank]}>Bank / Ref</Text>
              </View>
              {payments.map((payment, index) => (
                <View key={payment.id} style={S.tableRow} wrap={false}>
                  <Text style={[S.cell, S.txColNo]}>{index + 1}</Text>
                  <Text style={[S.cell, S.txColReceipt]}>
                    {payment.receiptNumber}
                  </Text>
                  <Text style={[S.cell, S.txColDate]}>
                    {dateLabel(payment.paymentDate)}
                  </Text>
                  <Text style={[S.cell, S.txColMonth]}>{payment.month}</Text>
                  <Text style={[S.cell, S.txColAmount]}>
                    {rupiah(Number(payment.amount) || 0)}
                  </Text>
                  <Text style={[S.cell, S.txColStatus]}>
                    {statusLabel(payment.status)}
                  </Text>
                  <Text style={[S.cell, S.txColBank]}>
                    {[payment.accountBank?.accountBank, payment.bankRef]
                      .filter(Boolean)
                      .join(" / ") || "-"}
                  </Text>
                </View>
              ))}
            </>
          )}
        </View>

        <View style={S.footer} fixed>
          <Text>Dicetak {dateLabel(generatedAt)}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Halaman ${pageNumber} dari ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

export async function exportStudentInformationToPdf(
  data: StudentInfoExportData,
) {
  try {
    const blob = await pdf(<StudentDocument data={data} />).toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeName = data.student.name.replace(/[^\w-]+/g, "-");
    link.download = `Informasi-Siswa-${safeName}-${data.generatedAt.slice(0, 10)}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Informasi siswa berhasil diekspor ke PDF");
  } catch (error: unknown) {
    toast.error(
      `Gagal membuat PDF: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}
