"use client";

import { exportStudentInformationToExcel } from "@/app/(action)/createExcel/students/exportStudentInformation";
import { exportStudentInformationToPdf } from "@/app/(action)/createPDF/students/studentInformation";
import {
  useGetPaymentByStudentId,
  usePaymentItemsByStudentId,
} from "@/app/(hooks)/hooks/Payments/usePaymentItems";
import type {
  StudentInfoExportData,
  StudentInfoPayment,
  StudentInfoPaymentItem,
  StudentInfoProfile,
} from "@/app/(types)/types/student-information";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StudentCombobox } from "@/components/ui/student-combobox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Hash,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Receipt,
  User,
  Wallet,
  XCircle,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

type Student = StudentInfoProfile;
type PaymentItem = StudentInfoPaymentItem;
type Payment = StudentInfoPayment;

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatRupiah(value: string | number) {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(num);
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return "-";
    return format(date, "dd MMM yyyy", { locale: localeId });
  } catch {
    return "-";
  }
}

function formatDateTime(dateStr?: string | null) {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return "-";
    return format(date, "dd MMM yyyy HH:mm", { locale: localeId });
  } catch {
    return "-";
  }
}

function statusLabel(status: string) {
  return status === "paid"
    ? "Lunas"
    : status === "overdue"
      ? "Terlambat"
      : status === "pending"
        ? "Menunggu"
        : status;
}

function genderLabel(gender?: string | null) {
  return gender === "L"
    ? "Laki-laki"
    : gender === "P"
      ? "Perempuan"
      : gender || "-";
}

// ─── WA Reminder Builder ──────────────────────────────────────────────────────
function buildWAMessage(student: Student, unpaidItems: PaymentItem[]): string {
  const totalUnpaid = unpaidItems.reduce(
    (sum, item) => sum + parseFloat(item.subtotal || "0"),
    0,
  );

  const itemLines = unpaidItems
    .map(
      (item, i) =>
        `${i + 1}. ${item.name} (${item.month}/${item.year}) - ${formatRupiah(item.subtotal)}`,
    )
    .join("\n");

  const message = `Assalamu'alaikum Wr. Wb.

Yth. Orang Tua/Wali dari *${student.name}*
NISN: ${student.nisn ?? "-"} | Kelas: ${student.class?.name ?? "-"}

Kami menginformasikan bahwa terdapat tagihan yang belum dibayarkan:

${itemLines}

*Total Tagihan: ${formatRupiah(totalUnpaid)}*

Mohon segera melakukan pembayaran. Terima kasih atas perhatian dan kerjasamanya.

Wassalamu'alaikum Wr. Wb.
_Bagian Keuangan_`;

  return encodeURIComponent(message);
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
function PaymentStatusBadge({ status }: { status: string }) {
  const cfg: Record<
    string,
    { label: string; className: string; icon: React.ReactNode }
  > = {
    paid: {
      label: "Lunas",
      className: "bg-green-600 text-white hover:bg-green-600",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    pending: {
      label: "Menunggu",
      className: "bg-yellow-500 text-white hover:bg-yellow-500",
      icon: <Clock className="h-3 w-3" />,
    },
    overdue: {
      label: "Terlambat",
      className: "bg-red-600 text-white hover:bg-red-600",
      icon: <XCircle className="h-3 w-3" />,
    },
  };
  const c = cfg[status] ?? {
    label: status,
    className: "bg-gray-500 text-white hover:bg-gray-500",
    icon: null,
  };
  return (
    <Badge className={`${c.className} flex w-fit items-center gap-1 text-xs`}>
      {c.icon}
      {c.label}
    </Badge>
  );
}

// ─── Student Profile Card ─────────────────────────────────────────────────────
function ProfileItem({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: React.ElementType;
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        <Icon className="h-3 w-3 shrink-0" />
        {label}
      </p>
      <p
        className={`break-words text-sm font-medium ${mono ? "font-mono" : ""}`}
      >
        {value || "-"}
      </p>
    </div>
  );
}

function StudentProfileCard({ student }: { student: Student }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <User className="h-4 w-4 text-blue-500" />
          Profil Siswa
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg bg-muted/40 p-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <span className="text-lg font-bold text-primary">
              {student.name?.charAt(0)?.toUpperCase() ?? "?"}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="break-words text-base font-semibold">
              {student.name}
            </p>
            <p className="break-all text-xs text-muted-foreground">
              {student.email || "-"}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Badge
                variant="outline"
                className={`text-xs ${student.status === "active" ? "border-green-500 text-green-600" : "border-gray-400 text-gray-500"}`}
              >
                {student.status === "active" ? "Aktif" : student.status || "-"}
              </Badge>
              {student.class?.name ? (
                <Badge variant="secondary" className="text-xs">
                  {student.class.name}
                </Badge>
              ) : null}
              {student.major?.name ? (
                <Badge variant="secondary" className="text-xs">
                  {student.major.name}
                </Badge>
              ) : null}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Identitas
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ProfileItem icon={Hash} label="NISN" value={student.nisn} mono />
            <ProfileItem icon={Hash} label="NIK" value={student.nik} mono />
            <ProfileItem
              icon={User}
              label="Jenis Kelamin"
              value={genderLabel(student.gender)}
            />
            <ProfileItem
              icon={Calendar}
              label="Tempat, Tanggal Lahir"
              value={`${student.birthPlace ? `${student.birthPlace}, ` : ""}${formatDate(student.birthDate)}`}
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Kontak &amp; Alamat
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ProfileItem icon={Mail} label="Email" value={student.email} />
            <ProfileItem
              icon={Phone}
              label="No. HP Orang Tua"
              value={student.parentPhone}
            />
            <div className="sm:col-span-2">
              <ProfileItem
                icon={MapPin}
                label="Alamat"
                value={student.address}
              />
            </div>
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Data Akademik
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ProfileItem
              icon={GraduationCap}
              label="Kelas"
              value={student.class?.name}
            />
            <ProfileItem
              icon={Building2}
              label="Branch"
              value={student.major?.name}
            />
            <ProfileItem
              icon={BookOpen}
              label="Tahun Ajaran"
              value={student.academicYear?.year}
            />
            <ProfileItem
              icon={BookOpen}
              label="Kelompok Tahfidz"
              value={student.tahfidzGroup?.name}
            />
            <ProfileItem
              icon={Calendar}
              label="Tanggal Masuk"
              value={formatDate(student.enrollmentDate)}
            />
            <ProfileItem
              icon={Calendar}
              label="Tanggal Lulus"
              value={formatDate(student.graduationDate)}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Summary Cards ────────────────────────────────────────────────────────────
function SummaryCards({
  billingItems,
  payments,
}: {
  billingItems: PaymentItem[];
  payments: Payment[];
}) {
  const unpaidItems = billingItems.filter((i) => !i.isPaid);
  const paidItems = billingItems.filter((i) => i.isPaid);
  const totalUnpaid = unpaidItems.reduce(
    (s, i) => s + (parseFloat(i.subtotal) || 0),
    0,
  );
  const totalPaidItems = paidItems.reduce(
    (s, i) => s + (parseFloat(i.subtotal) || 0),
    0,
  );
  const totalTagihan = totalUnpaid + totalPaidItems;
  const paidTransactions = payments.filter((p) => p.status === "paid");
  const totalPaidTransactions = paidTransactions.reduce(
    (s, p) => s + (parseFloat(p.amount) || 0),
    0,
  );

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardContent className="p-4">
          <div className="mb-2 flex items-center gap-2 text-muted-foreground">
            <Wallet className="h-4 w-4 shrink-0 text-blue-500" />
            <p className="text-xs font-medium">Total Tagihan</p>
          </div>
          <p className="break-words text-xl font-bold tabular-nums">
            {formatRupiah(totalTagihan)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {billingItems.length} item tagihan
          </p>
        </CardContent>
      </Card>

      <Card className="border-red-100">
        <CardContent className="p-4">
          <div className="mb-2 flex items-center gap-2 text-muted-foreground">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
            <p className="text-xs font-medium">Belum Lunas</p>
          </div>
          <p className="text-xl font-bold text-red-600">
            {unpaidItems.length}{" "}
            <span className="text-sm font-medium">item</span>
          </p>
          <p className="mt-0.5 break-words text-xs font-medium tabular-nums text-red-500">
            {formatRupiah(totalUnpaid)}
          </p>
        </CardContent>
      </Card>

      <Card className="border-green-100">
        <CardContent className="p-4">
          <div className="mb-2 flex items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
            <p className="text-xs font-medium">Sudah Lunas</p>
          </div>
          <p className="text-xl font-bold text-green-600">
            {paidItems.length} <span className="text-sm font-medium">item</span>
          </p>
          <p className="mt-0.5 break-words text-xs font-medium tabular-nums text-green-600">
            {formatRupiah(totalPaidItems)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="mb-2 flex items-center gap-2 text-muted-foreground">
            <Receipt className="h-4 w-4 shrink-0 text-purple-500" />
            <p className="text-xs font-medium">Transaksi</p>
          </div>
          <p className="text-xl font-bold">
            {payments.length}{" "}
            <span className="text-sm font-medium">pembayaran</span>
          </p>
          <p className="mt-0.5 break-words text-xs font-medium tabular-nums text-muted-foreground">
            {formatRupiah(totalPaidTransactions)} ({paidTransactions.length}{" "}
            lunas)
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Billing Tab ──────────────────────────────────────────────────────────────
function BillingTab({
  billingItems,
  student,
}: {
  billingItems: PaymentItem[];
  student: Student;
}) {
  const unpaidItems = billingItems.filter((i) => !i.isPaid);
  const paidItems = billingItems.filter((i) => i.isPaid);
  const totalUnpaid = unpaidItems.reduce(
    (s, i) => s + (parseFloat(i.subtotal) || 0),
    0,
  );

  const handleWAReminder = () => {
    if (!student.parentPhone || unpaidItems.length === 0) return;
    const phone = student.parentPhone.replace(/^0/, "62").replace(/\D/g, "");
    const message = buildWAMessage(student, unpaidItems);
    window.open(`https://wa.me/${phone}?text=${message}`, "_blank");
  };

  const handleWAReminderManual = () => {
    if (unpaidItems.length === 0) return;
    const message = buildWAMessage(student, unpaidItems);
    window.open(`https://wa.me/?text=${message}`, "_blank");
  };

  const groupedUnpaid = React.useMemo(() => {
    const map = new Map<string, PaymentItem[]>();
    unpaidItems.forEach((item) => {
      const key = item.skuType || "Lainnya";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    });
    return map;
  }, [unpaidItems]);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Tagihan Belum Lunas</h3>
            {unpaidItems.length > 0 && (
              <Badge variant="destructive" className="text-xs">
                {unpaidItems.length} item
              </Badge>
            )}
          </div>
          {unpaidItems.length > 0 && (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              {student.parentPhone ? (
                <Button
                  size="sm"
                  variant="default"
                  className="h-auto min-h-10 w-full gap-1.5 whitespace-normal bg-green-600 text-xs text-white hover:bg-green-700 sm:w-auto"
                  onClick={handleWAReminder}
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  Reminder WA ({student.parentPhone})
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-auto min-h-10 w-full gap-1.5 whitespace-normal border-green-500 text-xs text-green-600 hover:bg-green-50 sm:w-auto"
                  onClick={handleWAReminderManual}
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  Salin Pesan WA
                </Button>
              )}
            </div>
          )}
        </div>

        {unpaidItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border bg-green-50 py-8 dark:bg-green-950/20">
            <CheckCircle2 className="mb-2 h-10 w-10 text-green-600" />
            <p className="text-sm font-medium text-green-800 dark:text-green-200">
              Semua tagihan sudah lunas!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col gap-1 rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:bg-red-950/20 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium text-red-700 dark:text-red-300">
                Total Tagihan Belum Lunas
              </span>
              <span className="break-words font-bold tabular-nums text-red-700 dark:text-red-300">
                {formatRupiah(totalUnpaid)}
              </span>
            </div>

            {Array.from(groupedUnpaid.entries()).map(([skuType, items]) => (
              <div key={skuType} className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    {skuType}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {items.length} tagihan ·{" "}
                    {formatRupiah(
                      items.reduce(
                        (s, i) => s + (parseFloat(i.subtotal) || 0),
                        0,
                      ),
                    )}
                  </span>
                </div>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border bg-card px-3 py-3 transition-colors hover:bg-muted/30"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-medium">
                          {item.name}
                        </p>
                        <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground sm:flex sm:flex-wrap sm:gap-x-4">
                          <span>
                            Bulan {item.month}/{item.year}
                          </span>
                          <span>Qty: {item.quantity}</span>
                          <span>Harga: {formatRupiah(item.amount)}</span>
                          <span>SKU: {item.skuType || "-"}</span>
                        </div>
                        {item.createdAt ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Dibuat: {formatDate(item.createdAt)}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-row items-center justify-between gap-2 border-t pt-2 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                        <p className="text-sm font-semibold tabular-nums">
                          {formatRupiah(item.subtotal)}
                        </p>
                        <Badge className="border-0 bg-red-100 text-xs text-red-700 hover:bg-red-100">
                          Belum Lunas
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {paidItems.length > 0 && (
        <>
          <Separator />
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">Tagihan Sudah Lunas</h3>
              <Badge variant="secondary" className="text-xs">
                {paidItems.length} item
              </Badge>
            </div>
            <div className="space-y-2">
              {paidItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border bg-muted/20 px-3 py-3"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium">
                        {item.name}
                      </p>
                      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground sm:flex sm:flex-wrap sm:gap-x-4">
                        <span>
                          Bulan {item.month}/{item.year}
                        </span>
                        <span>Qty: {item.quantity}</span>
                        <span>SKU: {item.skuType || "-"}</span>
                        {item.payment?.receiptNumber ? (
                          <span>Kwitansi: {item.payment.receiptNumber}</span>
                        ) : null}
                        {item.payment?.paymentDate ? (
                          <span>
                            Dibayar: {formatDate(item.payment.paymentDate)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-row items-center justify-between gap-2 border-t pt-2 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                      <p className="text-sm font-semibold tabular-nums">
                        {formatRupiah(item.subtotal)}
                      </p>
                      <Badge className="border-0 bg-green-100 text-xs text-green-700 hover:bg-green-100">
                        Lunas
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Transactions Tab ─────────────────────────────────────────────────────────
function TransactionsTab({
  payments,
  billingItems,
}: {
  payments: Payment[];
  billingItems: PaymentItem[];
}) {
  const paidTransactions = payments.filter((p) => p.status === "paid");
  const totalPaid = paidTransactions.reduce(
    (s, p) => s + (parseFloat(p.amount) || 0),
    0,
  );

  if (payments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border bg-muted/20 py-10">
        <Receipt className="mb-2 h-10 w-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Belum ada riwayat transaksi
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-1 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 dark:bg-blue-950/20 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-medium text-blue-700">
          Total Terbayar ({paidTransactions.length} transaksi lunas)
        </span>
        <span className="break-words font-bold tabular-nums text-blue-700">
          {formatRupiah(totalPaid)}
        </span>
      </div>

      <div className="space-y-3">
        {payments
          .slice()
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          )
          .map((payment) => {
            const relatedItems = billingItems.filter(
              (item) =>
                item.paymentId === payment.id ||
                (item.payment?.id && item.payment.id === payment.id),
            );
            const bank = payment.accountBank;
            return (
              <div
                key={payment.id}
                className="rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/30"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-all font-mono text-sm font-semibold">
                        {payment.receiptNumber}
                      </p>
                      <PaymentStatusBadge status={payment.status} />
                      <Badge variant="outline" className="text-xs">
                        {payment.month}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Dibuat {formatDateTime(payment.createdAt)}
                    </p>
                  </div>
                  <p className="shrink-0 text-base font-bold tabular-nums">
                    {formatRupiah(payment.amount)}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 border-t pt-3 text-xs sm:grid-cols-2">
                  <div className="flex justify-between gap-2 sm:block">
                    <span className="text-muted-foreground">Tanggal Bayar</span>
                    <p className="font-medium">
                      {formatDate(payment.paymentDate)}
                    </p>
                  </div>
                  <div className="flex justify-between gap-2 sm:block">
                    <span className="text-muted-foreground">
                      Tanggal Transfer
                    </span>
                    <p className="font-medium">
                      {formatDate(payment.transferDate)}
                    </p>
                  </div>
                  <div className="flex justify-between gap-2 sm:block">
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <CreditCard className="h-3 w-3" /> Referensi Bank
                    </span>
                    <p className="break-all font-medium">
                      {payment.bankRef || "-"}
                    </p>
                  </div>
                  <div className="flex justify-between gap-2 sm:block">
                    <span className="text-muted-foreground">
                      Rekening Tujuan
                    </span>
                    <p className="break-words font-medium">
                      {bank
                        ? `${bank.accountBank || "-"} · ${bank.accountNumber || "-"}${bank.accountName ? ` (${bank.accountName})` : ""}`
                        : "-"}
                    </p>
                  </div>
                  <div className="flex justify-between gap-2 sm:block">
                    <span className="text-muted-foreground">Jatuh Tempo</span>
                    <p className="font-medium">{formatDate(payment.dueDate)}</p>
                  </div>
                  <div className="flex justify-between gap-2 sm:block">
                    <span className="text-muted-foreground">Petugas</span>
                    <p className="break-words font-medium">
                      {payment.createdBy?.name || "-"}
                    </p>
                  </div>
                </div>

                {relatedItems.length > 0 ? (
                  <div className="mt-3 border-t pt-2">
                    <p className="mb-1 text-xs text-muted-foreground">
                      Item dibayar:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {relatedItems.map((item) => (
                        <Badge
                          key={item.id}
                          variant="secondary"
                          className="h-auto max-w-full whitespace-normal break-words text-left text-xs font-normal"
                        >
                          {item.name} · {formatRupiah(item.subtotal)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                {payment.notes ? (
                  <p className="mt-2 break-words text-xs italic text-muted-foreground">
                    Catatan: {payment.notes}
                  </p>
                ) : null}
                {payment.paymentTransaction?.transactionStatus ? (
                  <p className="mt-2 break-all text-xs text-muted-foreground">
                    Midtrans: {payment.paymentTransaction.transactionId || "-"}{" "}
                    ·{" "}
                    {statusLabel(payment.paymentTransaction.transactionStatus)}
                  </p>
                ) : null}
              </div>
            );
          })}
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <User className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="mb-1 text-base font-semibold">Pilih Siswa</h3>
      <p className="max-w-xs text-sm text-muted-foreground">
        Gunakan pencarian di atas untuk memilih siswa dan melihat informasi
        tagihan serta riwayat pembayaran.
      </p>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export interface StudentInformationViewProps {
  students: Student[];
  isLoadingStudents: boolean;
  branchLabel: string;
}

export default function StudentInformationView({
  students: allStudents,
  isLoadingStudents,
  branchLabel,
}: StudentInformationViewProps) {
  const [selectedStudentId, setSelectedStudentId] = React.useState<string>("");
  const [exporting, setExporting] = React.useState<"excel" | "pdf" | null>(
    null,
  );

  const { data: rawBilling = [], isLoading: isLoadingBilling } =
    usePaymentItemsByStudentId(selectedStudentId);
  const { data: rawPayments = [], isLoading: isLoadingPayments } =
    useGetPaymentByStudentId(selectedStudentId);

  const billingItems: PaymentItem[] = React.useMemo(
    () =>
      Array.isArray(rawBilling)
        ? rawBilling.map((item) => ({
            ...item,
            createdAt: item.createdAt == null ? "" : String(item.createdAt),
            paymentId: item.paymentId ?? null,
            quantity: String(item.quantity),
            amount: String(item.amount),
            subtotal: String(item.subtotal),
            paymentType: item.paymentType
              ? {
                  name: item.paymentType.name ?? null,
                  owner: item.paymentType.owner ?? null,
                }
              : null,
            PaymentType: item.PaymentType
              ? {
                  name: item.PaymentType.name ?? null,
                  owner: item.PaymentType.owner ?? null,
                }
              : null,
            payment: item.payment
              ? {
                  id: String(item.payment.id ?? ""),
                  receiptNumber: item.payment.receiptNumber ?? null,
                  paymentDate: item.payment.paymentDate
                    ? String(item.payment.paymentDate)
                    : null,
                  status: item.payment.status ?? null,
                }
              : null,
          }))
        : [],
    [rawBilling],
  );

  const payments: Payment[] = React.useMemo(
    () =>
      Array.isArray(rawPayments)
        ? rawPayments.map((payment) => ({
            id: String(payment.id),
            receiptNumber: String(payment.receiptNumber ?? "-"),
            amount: String(payment.amount ?? "0"),
            status: String(payment.status ?? "pending"),
            month: String(payment.month ?? "-"),
            paymentDate: String(payment.paymentDate ?? payment.createdAt ?? ""),
            transferDate: payment.transferDate ?? null,
            dueDate: payment.dueDate ?? null,
            createdAt: String(payment.createdAt ?? payment.paymentDate ?? ""),
            bankRef: payment.bankRef ?? null,
            notes: payment.notes ?? null,
            accountBank: payment.accountBank
              ? {
                  accountBank: payment.accountBank.accountBank ?? null,
                  accountName: payment.accountBank.accountName ?? null,
                  accountNumber: payment.accountBank.accountNumber ?? null,
                }
              : null,
            createdBy: payment.createdBy
              ? { name: payment.createdBy.name ?? null }
              : null,
            paymentTransaction: payment.paymentTransaction
              ? {
                  transactionId: payment.paymentTransaction.transactionId
                    ? String(payment.paymentTransaction.transactionId)
                    : null,
                  orderId: payment.paymentTransaction.orderId
                    ? String(payment.paymentTransaction.orderId)
                    : null,
                  transactionStatus:
                    payment.paymentTransaction.transactionStatus ?? null,
                  paymentType: payment.paymentTransaction.paymentType ?? null,
                  transactionTime: payment.paymentTransaction.transactionTime
                    ? String(payment.paymentTransaction.transactionTime)
                    : null,
                }
              : null,
          }))
        : [],
    [rawPayments],
  );

  const selectedStudent: Student | undefined = React.useMemo(
    () => allStudents.find((s) => s.id === selectedStudentId),
    [allStudents, selectedStudentId],
  );

  const isLoadingDetail = isLoadingBilling || isLoadingPayments;

  const handleExport = async (type: "excel" | "pdf") => {
    if (!selectedStudent) return;
    const data: StudentInfoExportData = {
      student: selectedStudent,
      billingItems,
      payments,
      generatedAt: new Date().toISOString(),
    };
    setExporting(type);
    try {
      if (type === "excel") await exportStudentInformationToExcel(data);
      else await exportStudentInformationToPdf(data);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal mengekspor informasi siswa",
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* ── Page Header ── */}
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-bold sm:text-3xl">
          Informasi Siswa
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Branch:{" "}
          <span className="font-medium text-foreground">{branchLabel}</span>
          {" · "}
          <span>{allStudents.length} siswa terdaftar</span>
        </p>
      </div>

      {/* ── Search ── */}
      <Card>
        <CardContent className="p-4">
          <label className="mb-2 block text-sm font-medium">
            Cari &amp; Pilih Siswa
          </label>
          {isLoadingStudents ? (
            <div className="h-10 animate-pulse rounded-md bg-muted" />
          ) : (
            <StudentCombobox
              students={allStudents as never[]}
              value={selectedStudentId}
              onValueChange={(val) => setSelectedStudentId(val)}
              placeholder="Cari berdasarkan nama, NISN, atau kelas..."
            />
          )}
        </CardContent>
      </Card>

      {/* ── Content ── */}
      {!selectedStudentId ? (
        <EmptyState />
      ) : isLoadingDetail ? (
        <div className="flex items-center justify-center py-16">
          <div className="space-y-2 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
            <p className="text-sm text-muted-foreground">
              Memuat data siswa...
            </p>
          </div>
        </div>
      ) : !selectedStudent ? (
        <div className="rounded-lg border bg-muted/20 py-10 text-center text-sm text-muted-foreground">
          Data siswa tidak ditemukan.
        </div>
      ) : (
        <div className="min-w-0 space-y-4">
          {/* ── Selected Student Header + Export ── */}
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="break-words text-lg font-bold sm:text-xl">
                {selectedStudent.name}
              </h2>
              <p className="mt-1 break-words text-xs text-muted-foreground">
                NISN {selectedStudent.nisn || "-"} · Kelas{" "}
                {selectedStudent.class?.name || "-"} ·{" "}
                {selectedStudent.major?.name || "-"}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button
                variant="outline"
                onClick={() => void handleExport("excel")}
                disabled={exporting !== null || isLoadingDetail}
                className="min-h-11 w-full gap-2 sm:w-auto"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                {exporting === "excel" ? "Menyiapkan..." : "Export Excel"}
              </Button>
              <Button
                variant="default"
                onClick={() => void handleExport("pdf")}
                disabled={exporting !== null || isLoadingDetail}
                className="min-h-11 w-full gap-2 sm:w-auto"
              >
                <FileText className="h-4 w-4 shrink-0" />
                {exporting === "pdf" ? "Menyiapkan..." : "Export PDF"}
              </Button>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-1">
              <StudentProfileCard student={selectedStudent} />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-2">
              <SummaryCards billingItems={billingItems} payments={payments} />

              <Tabs defaultValue="billing">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="billing" className="min-w-0 gap-1.5 px-2">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Tagihan</span>
                    {billingItems.filter((i) => !i.isPaid).length > 0 && (
                      <Badge className="ml-1 h-4 bg-red-500 px-1.5 text-xs text-white hover:bg-red-500">
                        {billingItems.filter((i) => !i.isPaid).length}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger
                    value="transactions"
                    className="min-w-0 gap-1.5 px-2"
                  >
                    <Receipt className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Transaksi</span>
                    {payments.length > 0 && (
                      <Badge
                        variant="secondary"
                        className="ml-1 h-4 px-1.5 text-xs"
                      >
                        {payments.length}
                      </Badge>
                    )}
                  </TabsTrigger>
                </TabsList>

                <Card className="mt-3">
                  <CardContent className="p-4">
                    <TabsContent value="billing" className="mt-0">
                      <BillingTab
                        billingItems={billingItems}
                        student={selectedStudent}
                      />
                    </TabsContent>
                    <TabsContent value="transactions" className="mt-0">
                      <TransactionsTab
                        payments={payments}
                        billingItems={billingItems}
                      />
                    </TabsContent>
                  </CardContent>
                </Card>
              </Tabs>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
