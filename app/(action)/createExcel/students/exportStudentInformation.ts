import type { StudentInfoExportData } from "@/app/(types)/types/student-information";
import { toast } from "sonner";

const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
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
const statusLabel = (status: string) =>
  status === "paid"
    ? "Lunas"
    : status === "overdue"
      ? "Terlambat"
      : status === "pending"
        ? "Menunggu"
        : status;

/** Ekspor informasi lengkap 1 siswa: profil, ringkasan, tagihan, dan transaksi. */
export async function exportStudentInformationToExcel(
  data: StudentInfoExportData,
) {
  try {
    const XLSX = await import("xlsx");
    const { student, billingItems, payments, generatedAt } = data;

    const unpaid = billingItems.filter((item) => !item.isPaid);
    const paid = billingItems.filter((item) => item.isPaid);
    const sum = (values: string[]) =>
      values.reduce((total, value) => total + (Number(value) || 0), 0);
    const totalUnpaid = sum(unpaid.map((item) => item.subtotal));
    const totalPaid = sum(paid.map((item) => item.subtotal));
    const totalTagihan = totalUnpaid + totalPaid;
    const totalTransaksi = payments
      .filter((payment) => payment.status === "paid")
      .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);

    const profileRows: (string | number)[][] = [
      ["INFORMASI SISWA"],
      ["Nama", student.name ?? "-"],
      ["NISN", student.nisn ?? "-"],
      ["NIK", student.nik ?? "-"],
      [
        "Jenis Kelamin",
        student.gender === "L"
          ? "Laki-laki"
          : student.gender === "P"
            ? "Perempuan"
            : (student.gender ?? "-"),
      ],
      [
        "Tempat, Tanggal Lahir",
        `${student.birthPlace ?? "-"}, ${dateLabel(student.birthDate)}`,
      ],
      ["Email", student.email ?? "-"],
      ["No. HP Orang Tua", student.parentPhone ?? "-"],
      ["Alamat", student.address ?? "-"],
      ["Kelas", student.class?.name ?? "-"],
      ["Branch", student.major?.name ?? "-"],
      ["Tahun Ajaran", student.academicYear?.year ?? "-"],
      ["Kelompok Tahfidz", student.tahfidzGroup?.name ?? "-"],
      ["Status", student.status ?? "-"],
      ["Tanggal Masuk", dateLabel(student.enrollmentDate)],
      ["Tanggal Lulus", dateLabel(student.graduationDate)],
      [],
      ["RINGKASAN KEUANGAN"],
      ["Total Tagihan", rupiah(totalTagihan)],
      [
        "Total Belum Lunas",
        `${rupiah(totalUnpaid)} (${unpaid.length} tagihan)`,
      ],
      ["Total Sudah Lunas", `${rupiah(totalPaid)} (${paid.length} tagihan)`],
      ["Jumlah Transaksi", payments.length],
      ["Total Pembayaran Lunas", rupiah(totalTransaksi)],
      [],
      ["Tanggal Export", dateLabel(generatedAt)],
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet(profileRows);
    summarySheet["!cols"] = [{ wch: 28 }, { wch: 52 }];
    summarySheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];

    const billingSheet = XLSX.utils.aoa_to_sheet([
      [
        "No",
        "Jenis Tagihan",
        "SKU",
        "Bulan",
        "Tahun",
        "Qty",
        "Harga Satuan",
        "Subtotal",
        "Status",
        "Kwitansi",
        "Tanggal Bayar",
        "Tipe Pembayaran",
        "Dibuat",
      ],
      ...billingItems.map((item, index) => [
        index + 1,
        item.name,
        item.skuType || item.PaymentType?.name || item.paymentType?.name || "-",
        item.month,
        item.year,
        Number(item.quantity) || 0,
        Number(item.amount) || 0,
        Number(item.subtotal) || 0,
        item.isPaid ? "Lunas" : "Belum Lunas",
        item.payment?.receiptNumber ?? "-",
        item.payment?.paymentDate ? dateLabel(item.payment.paymentDate) : "-",
        item.payment?.status ? statusLabel(item.payment.status) : "-",
        item.createdAt ? dateLabel(item.createdAt) : "-",
      ]),
    ]);
    billingSheet["!cols"] = [
      { wch: 5 },
      { wch: 28 },
      { wch: 16 },
      { wch: 12 },
      { wch: 8 },
      { wch: 6 },
      { wch: 14 },
      { wch: 14 },
      { wch: 13 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 16 },
    ];

    const transactionSheet = XLSX.utils.aoa_to_sheet([
      [
        "No",
        "No. Kwitansi",
        "Tanggal Bayar",
        "Bulan",
        "Status",
        "Nominal",
        "Ref Bank",
        "Bank",
        "No. Rekening",
        "Tanggal Transfer",
        "Jatuh Tempo",
        "Petugas",
        "Catatan",
        "Item Terkait",
        "ID Transaksi Midtrans",
        "Status Midtrans",
      ],
      ...payments.map((payment, index) => {
        const relatedItems = billingItems
          .filter(
            (item) =>
              item.paymentId === payment.id ||
              (item.payment?.id && item.payment.id === payment.id),
          )
          .map((item) => item.name)
          .join(", ");
        const bank = payment.accountBank;
        return [
          index + 1,
          payment.receiptNumber,
          dateLabel(payment.paymentDate),
          payment.month,
          statusLabel(payment.status),
          Number(payment.amount) || 0,
          payment.bankRef || "-",
          bank?.accountBank || "-",
          bank
            ? `${bank.accountName ?? ""} - ${bank.accountNumber ?? ""}`.trim()
            : "-",
          dateLabel(payment.transferDate),
          dateLabel(payment.dueDate),
          payment.createdBy?.name || "-",
          payment.notes || "-",
          relatedItems || "-",
          payment.paymentTransaction?.transactionId || "-",
          payment.paymentTransaction?.transactionStatus || "-",
        ];
      }),
    ]);
    transactionSheet["!cols"] = [
      { wch: 5 },
      { wch: 20 },
      { wch: 18 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
      { wch: 18 },
      { wch: 14 },
      { wch: 26 },
      { wch: 18 },
      { wch: 18 },
      { wch: 20 },
      { wch: 30 },
      { wch: 36 },
      { wch: 24 },
      { wch: 16 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, summarySheet, "Ringkasan");
    XLSX.utils.book_append_sheet(workbook, billingSheet, "Tagihan");
    XLSX.utils.book_append_sheet(workbook, transactionSheet, "Transaksi");

    const safeName = student.name.replace(/[^\w-]+/g, "-");
    const fileDate = generatedAt.slice(0, 10);
    XLSX.writeFile(workbook, `Informasi-Siswa-${safeName}-${fileDate}.xlsx`);
    toast.success("Informasi siswa berhasil diekspor ke Excel");
  } catch (error: unknown) {
    toast.error(
      `Gagal mengexport Excel: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}
