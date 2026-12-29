"use client";

import { createPDFKwitansi } from "@/lib/export/pdf/studentInvoice";
import {
  useCancelParentPaymentRequest,
  useCreateParentPaymentRequest,
  useGetParentBills,
  useGetParentChildren,
  useGetParentPayments,
  useGetParentPaymentRequests,
  useUploadParentPaymentProof,
  type ParentPayment,
  type ParentPaymentRequest,
} from "@/hooks/Parent/useParentPayment";
import { useGetUserByIdBetterAuth } from "@/hooks/Users/useUsersByIdBetterAuth";
import { useSimulatedPaymentStore } from "@/stores/simulatedPayment";
import Loading from "@/components/common/loading";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/lib/auth/authClients";
import { formatRupiah as rupiah } from "@/lib/expense/money";
import { formatPaymentPeriod } from "@/lib/parent/parentPaymentFormat";
import {
  PARENT_PAYMENT_EXPIRY_MS,
  PARENT_PAYMENT_OPEN_STATUSES,
  PARENT_PAYMENT_STATUS_LABEL as STATUS_LABEL,
  PARENT_PAYMENT_STATUS_STYLE as STATUS_STYLE,
} from "@/lib/parent/parentPaymentStatus";
import { isParentRole } from "@/lib/auth/roleAccess";
import { CheckCircle2, FileDown } from "lucide-react";
import { unauthorized } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

const ALLOWED_PROOF_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_PROOF_SIZE = 1024 * 1024;

function ParentPaymentContent() {
  const [studentId, setStudentId] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [bankId, setBankId] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [mounted, setMounted] = React.useState(false);
  const [cancelTarget, setCancelTarget] =
    React.useState<ParentPaymentRequest | null>(null);
  const [downloadingId, setDownloadingId] = React.useState<string | null>(
    null,
  );
  const [tab, setTab] = React.useState("unpaid");

  const order = useSimulatedPaymentStore((state) => state.order);
  const createOrder = useSimulatedPaymentStore((state) => state.createOrder);
  const attachRequest = useSimulatedPaymentStore((state) => state.attachRequest);
  const setOrder = useSimulatedPaymentStore((state) => state.setOrder);
  const setStatus = useSimulatedPaymentStore((state) => state.setStatus);
  const resetOrder = useSimulatedPaymentStore((state) => state.reset);

  React.useEffect(() => setMounted(true), []);

  const { data: childrenData, isLoading: loadingChildren } =
    useGetParentChildren();
  const children = React.useMemo(
    () => childrenData ?? [],
    [childrenData],
  );
  const { data: billsData, isLoading: loadingBills } =
    useGetParentBills(studentId);
  const { data: requestsData } = useGetParentPaymentRequests();
  const requests = React.useMemo(
    () => requestsData ?? [],
    [requestsData],
  );
  const { data: paymentsData, isLoading: loadingPayments } =
    useGetParentPayments(studentId);
  const payments = React.useMemo(() => paymentsData ?? [], [paymentsData]);
  const items = React.useMemo(() => billsData?.items ?? [], [billsData]);
  const banks = React.useMemo(
    () => billsData?.accountBanks ?? [],
    [billsData],
  );
  const createRequest = useCreateParentPaymentRequest();
  const uploadProof = useUploadParentPaymentProof();
  const cancelRequest = useCancelParentPaymentRequest();

  React.useEffect(() => {
    if (!studentId && children.length > 0) setStudentId(children[0].id);
  }, [children, studentId]);

  React.useEffect(() => {
    setSelectedIds([]);
    setBankId("");
  }, [studentId]);

  React.useEffect(() => {
    if (!banks.length) {
      if (bankId) setBankId("");
      return;
    }
    if (!banks.some((bank) => bank.id === bankId)) {
      setBankId(banks.length === 1 ? banks[0].id : "");
    }
  }, [banks, bankId]);

  const selectedItems = items.filter((item) => selectedIds.includes(item.id));
  const total = selectedItems.reduce(
    (sum, item) => sum + Number(item.subtotal),
    0,
  );
  const activeBank = banks.find((bank) => bank.id === bankId);
  const selectableItems = items.filter(
    (item) => !item.parentPaymentRequestItems?.length,
  );
  const allSelectableSelected =
    selectableItems.length > 0 &&
    selectableItems.every((item) => selectedIds.includes(item.id));
  const selectedChild = children.find((child) => child.id === studentId);
  const childRequests = requests.filter(
    (request) => request.studentId === studentId,
  );
  const attentionRequest = childRequests.find((request) =>
    ["awaiting_payment", "rejected", "awaiting_verification"].includes(
      request.status,
    ),
  );
  const processingRequests = childRequests.filter((request) =>
    (PARENT_PAYMENT_OPEN_STATUSES as readonly string[]).includes(
      request.status,
    ),
  );
  const paidPayments = payments.filter((payment) => payment.status === "paid");
  const processingTotal = processingRequests.reduce(
    (sum, request) => sum + Number(request.totalAmount),
    0,
  );
  const paidTotal = paidPayments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );
  const unpaidTotal = Number(selectedChild?.unpaidTotal ?? 0);
  const unpaidRemaining = Math.max(0, unpaidTotal - processingTotal);
  const grandTotal = unpaidTotal + paidTotal;
  const processingList = childRequests.filter(
    (request) => request.status !== "approved",
  );

  React.useEffect(() => {
    if (selectedIds.length === 0) return;
    const available = new Set(items.map((item) => item.id));
    setSelectedIds((prev) => prev.filter((id) => available.has(id)));
  }, [items, selectedIds.length]);

  const handlePay = async () => {
    if (!studentId) return toast.error("Pilih anak terlebih dahulu");
    if (selectedIds.length === 0)
      return toast.error("Pilih minimal satu tagihan");
    if (!bankId) return toast.error("Pilih rekening tujuan");
    if (total <= 0) return toast.error("Total tagihan harus lebih dari 0");
    const bank = banks.find((item) => item.id === bankId);
    const sim = createOrder({
      studentId,
      itemIds: selectedIds,
      total,
      bankAccountId: bankId,
      bankLabel: bank
        ? `${bank.accountBank} - ${bank.accountName} - ${bank.accountNumber}`
        : undefined,
    });
    try {
      const request = await createRequest.mutateAsync({
        studentId,
        paymentItemIds: selectedIds,
        accountBankId: bankId,
        channel: "SIM_TRANSFER",
        simulatedOrderId: sim.orderId,
      });
      attachRequest(request.id);
      setDialogOpen(true);
      setProofFile(null);
      setSelectedIds([]);
      setBankId("");
    } catch (error) {
      resetOrder();
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal membuat permintaan pembayaran",
      );
    }
  };

  const handleUpload = async () => {
    if (!order?.requestId) return toast.error("Permintaan tidak ditemukan");
    if (!proofFile) return toast.error("Pilih file bukti transfer");
    try {
      await uploadProof.mutateAsync({ requestId: order.requestId, file: proofFile });
      setStatus("awaiting_review");
      toast.success("Bukti transfer diunggah. Menunggu verifikasi bendahara.");
      setDialogOpen(false);
      setProofFile(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal mengunggah bukti",
      );
    }
  };

  const handleCancelOrder = async () => {
    if (!order?.requestId) {
      resetOrder();
      setDialogOpen(false);
      return;
    }
    try {
      await cancelRequest.mutateAsync(order.requestId);
      resetOrder();
      setDialogOpen(false);
      toast.success("Permintaan dibatalkan");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal membatalkan permintaan",
      );
    }
  };

  const handleDownloadReceipt = async (payment: ParentPayment) => {
    setDownloadingId(payment.id);
    try {
      await createPDFKwitansi({
        id: payment.id,
        receiptNumber: payment.receiptNumber,
        amount: Number(payment.amount),
        status: payment.status,
        paymentDate: payment.paymentDate,
        month: payment.month,
        bankRef: payment.bankRef ?? undefined,
        notes: payment.notes,
        student: payment.student
          ? {
              name: payment.student.name,
              nisn: payment.student.nisn ?? undefined,
              address: payment.student.address ?? undefined,
              parentPhone: payment.student.parentPhone ?? undefined,
              email: payment.student.email ?? undefined,
              class: payment.student.class ?? { name: "-" },
            }
          : undefined,
        major: payment.major
          ? {
              name: payment.major.name,
              code: payment.major.code ?? undefined,
              phone: payment.major.phone ?? undefined,
              address: payment.major.address ?? undefined,
              adminName: payment.major.adminName ?? "",
              signatureUrl: payment.major.signatureUrl ?? "",
            }
          : undefined,
        accountBank: payment.accountBank
          ? {
              accountName: payment.accountBank.accountName,
              accountBank: payment.accountBank.accountBank,
              accountNumber: payment.accountBank.accountNumber,
            }
          : undefined,
        createdBy: payment.createdBy ?? undefined,
        paymentItems: payment.paymentItems.map((item) => ({
          id: item.id,
          name: item.name,
          amount: Number(item.amount),
          subtotal: Number(item.subtotal),
          quantity: Number(item.quantity),
          month: item.month,
          year: item.year,
          skuType: item.skuType,
          isPaid: item.isPaid,
        })),
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal membuat kwitansi PDF",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCancelRequest = async (request: ParentPaymentRequest) => {
    try {
      await cancelRequest.mutateAsync(request.id);
      if (order?.requestId === request.id) resetOrder();
      toast.success("Permintaan dibatalkan");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal membatalkan permintaan",
      );
    }
  };

  const continueRequest = (request: ParentPaymentRequest) => {
    setOrder({
      orderId: request.simulatedOrderId ?? request.id,
      requestId: request.id,
      studentId: request.studentId,
      itemIds: request.items.map((item) => item.paymentItemId),
      total: Number(request.totalAmount),
      bankAccountId: request.accountBankId,
      bankLabel: request.accountBank
        ? `${request.accountBank.accountBank} - ${request.accountBank.accountName} - ${request.accountBank.accountNumber}`
        : undefined,
      channel: "SIM_TRANSFER",
      status: "pending",
      createdAt: request.createdAt,
      expiresAt: new Date(
        new Date(request.createdAt).getTime() + PARENT_PAYMENT_EXPIRY_MS,
      ).toISOString(),
    });
    setProofFile(null);
    setDialogOpen(true);
  };

  const handleProofChange = (file: File | null) => {
    if (!file) {
      setProofFile(null);
      return;
    }
    if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
      toast.error("Format file harus JPG, PNG, atau PDF");
      setProofFile(null);
      return;
    }
    if (file.size > MAX_PROOF_SIZE) {
      toast.error("Ukuran file maksimal 1 MB");
      setProofFile(null);
      return;
    }
    setProofFile(file);
  };

  if (loadingChildren) return <Loading />;

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 pb-10 md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Tagihan &amp; Pembayaran</h1>
          <p className="text-sm text-muted-foreground">
            Pilih tagihan anak, transfer ke rekening sekolah, lalu unggah bukti
            transfer. Bendahara akan memverifikasi pembayaran Anda.
          </p>
        </div>
        {children.length > 0 && (
          <div className="w-full space-y-1 sm:w-80">
            <Label
              htmlFor="child-select"
              className="text-xs text-muted-foreground"
            >
              Pilih anak
            </Label>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger id="child-select" className="w-full bg-background">
                <SelectValue placeholder="Pilih anak" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.name}
                    {child.class?.name ? ` · ${child.class.name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {children.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Belum ada anak tertaut</CardTitle>
            <CardDescription>
              Hubungi Bendahara Pemasukan untuk menautkan akun Anda dengan data
              siswa.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                1
              </span>
              Centang tagihan
            </li>
            <li aria-hidden="true" className="hidden text-muted-foreground/60 sm:block">
              →
            </li>
            <li className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                2
              </span>
              Transfer ke rekening sekolah
            </li>
            <li aria-hidden="true" className="hidden text-muted-foreground/60 sm:block">
              →
            </li>
            <li className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                3
              </span>
              Unggah bukti transfer
            </li>
          </ol>

          {attentionRequest && (
            <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  {attentionRequest.status === "awaiting_payment"
                    ? "Pembayaran belum selesai"
                    : attentionRequest.status === "rejected"
                      ? "Pembayaran ditolak bendahara"
                      : "Bukti sedang diverifikasi"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {attentionRequest.status === "awaiting_payment"
                    ? `Permintaan ${attentionRequest.student?.name ?? "anak"} sebesar ${rupiah(
                        attentionRequest.totalAmount,
                      )} menunggu bukti transfer.`
                    : attentionRequest.status === "rejected"
                      ? attentionRequest.reviewNotes
                        ? `Alasan: ${attentionRequest.reviewNotes}. Silakan buat pembayaran baru dari daftar tagihan.`
                        : "Silakan buat pembayaran baru dari daftar tagihan."
                      : `Bukti transfer ${attentionRequest.student?.name ?? "anak"} sudah dikirim. Bendahara akan memeriksa mutasi rekening.`}
                </p>
              </div>
              {attentionRequest.status === "awaiting_payment" && (
                <Button
                  size="sm"
                  className="min-h-11 shrink-0"
                  onClick={() => continueRequest(attentionRequest)}
                >
                  Lanjutkan Bayar
                </Button>
              )}
            </div>
          )}

          <Card>
            <CardContent className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
              {[
                { label: "Belum Dibayar", value: unpaidRemaining, tone: "" },
                { label: "Sedang Diproses", value: processingTotal, tone: "" },
                { label: "Sudah Dibayar", value: paidTotal, tone: "" },
                { label: "Total Tagihan", value: grandTotal, tone: "text-primary" },
              ].map((stat) => (
                <div key={stat.label} className="min-w-0 rounded-lg border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground sm:text-xs">
                    {stat.label}
                  </p>
                  <p
                    className={`break-words text-sm font-bold tabular-nums sm:text-lg ${stat.tone}`}
                  >
                    {rupiah(stat.value)}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Tabs value={tab} onValueChange={setTab} className="space-y-4">
            <TabsList className="grid h-auto w-full grid-cols-3">
              <TabsTrigger value="unpaid" className="min-h-11 text-xs sm:text-sm">
                Belum Bayar
                {items.length > 0 && (
                  <span className="rounded-full bg-background/80 px-1.5 text-[11px] tabular-nums">
                    {items.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="processing" className="min-h-11 text-xs sm:text-sm">
                Diproses
                {processingRequests.length > 0 && (
                  <span className="rounded-full bg-background/80 px-1.5 text-[11px] tabular-nums">
                    {processingRequests.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="paid" className="min-h-11 text-xs sm:text-sm">
                Sudah Bayar
                {paidPayments.length > 0 && (
                  <span className="rounded-full bg-background/80 px-1.5 text-[11px] tabular-nums">
                    {paidPayments.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="unpaid">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <CardTitle>
                  Tagihan Belum Lunas
                  {selectedChild?.name ? ` — ${selectedChild.name}` : ""}
                </CardTitle>
                <CardDescription>
                  {selectedChild?.class?.name
                    ? `Kelas ${selectedChild.class.name} · `
                    : ""}
                  {selectedChild?.major?.name ?? "-"}
                  {selectedChild
                    ? ` · ${selectedChild.unpaidCount} tagihan · total ${rupiah(
                        selectedChild.unpaidTotal,
                      )}`
                    : ""}
                </CardDescription>
              </div>
              {selectableItems.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11 md:min-h-8"
                  onClick={() =>
                    setSelectedIds(
                      allSelectableSelected
                        ? []
                        : selectableItems.map((item) => item.id),
                    )
                  }
                >
                  {allSelectableSelected ? "Batal pilih semua" : "Pilih semua"}
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingBills ? (
                <div className="space-y-2" role="status" aria-label="Memuat tagihan">
                  <div className="h-16 animate-pulse rounded-lg bg-muted" />
                  <div className="h-16 animate-pulse rounded-lg bg-muted" />
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-8 text-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                  <p className="font-medium">Semua tagihan sudah lunas</p>
                  <p className="text-xs text-muted-foreground">
                    Tidak ada tagihan yang perlu dibayar untuk anak ini.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {items.map((item) => {
                    const claim = item.parentPaymentRequestItems?.[0];
                    const checked = selectedIds.includes(item.id);
                    const checkboxId = `bill-${item.id}`;
                    return (
                      <label
                        key={item.id}
                        htmlFor={checkboxId}
                        className={`flex items-start gap-3 rounded-lg border p-3 transition ${
                          claim
                            ? "cursor-default bg-muted/40"
                            : checked
                              ? "cursor-pointer border-primary/50 bg-primary/5"
                              : "cursor-pointer hover:bg-muted/40"
                        }`}
                      >
                        <Checkbox
                          id={checkboxId}
                          checked={checked}
                          disabled={!!claim}
                          className="mt-0.5"
                          onCheckedChange={(value) =>
                            setSelectedIds((prev) =>
                              value
                                ? [...new Set([...prev, item.id])]
                                : prev.filter((id) => id !== item.id),
                            )
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <p className="break-words font-medium">{item.name}</p>
                          <p className="break-words text-xs text-muted-foreground">
                            {item.PaymentType?.name ?? "Tagihan"} ·{" "}
                            {formatPaymentPeriod(item.month, item.year)}
                          </p>
                          {claim && (
                            <Badge
                              variant="secondary"
                              className={`mt-1 ${STATUS_STYLE[claim.request.status] ?? ""}`}
                            >
                              {STATUS_LABEL[claim.request.status] ??
                                claim.request.status}
                            </Badge>
                          )}
                        </div>
                        <span className="shrink-0 text-right font-semibold tabular-nums">
                          {rupiah(item.subtotal)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              {items.length > 0 && selectableItems.length === 0 && (
                <p className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                  Semua tagihan sedang menunggu pembayaran atau verifikasi
                  bendahara. Lihat tab Diproses.
                </p>
              )}

              {selectableItems.length > 0 && (
                <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">Total pembayaran</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedItems.length} tagihan dipilih
                      </p>
                    </div>
                    <p className="text-2xl font-bold tabular-nums">
                      {rupiah(total)}
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(220px,auto)] sm:items-end">
                    <div className="space-y-2">
                      <Label htmlFor="bank-select">Transfer ke rekening</Label>
                      <Select value={bankId} onValueChange={setBankId}>
                        <SelectTrigger
                          id="bank-select"
                          className="w-full bg-background"
                        >
                          <SelectValue placeholder="Pilih rekening tujuan" />
                        </SelectTrigger>
                        <SelectContent>
                          {banks.map((bank) => (
                            <SelectItem key={bank.id} value={bank.id}>
                              {bank.accountBank} - {bank.accountName} -{" "}
                              {bank.accountNumber}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {activeBank ? (
                        <p className="rounded-md border bg-background px-3 py-2 text-xs">
                          <span className="font-medium">
                            {activeBank.accountBank}
                          </span>{" "}
                          · {activeBank.accountNumber} a.n.{" "}
                          {activeBank.accountName}
                        </p>
                      ) : banks.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Rekening tujuan belum tersedia. Hubungi bendahara.
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-2">
                      <Button
                        className="min-h-11 w-full"
                        onClick={handlePay}
                        disabled={
                          createRequest.isPending ||
                          selectedIds.length === 0 ||
                          !bankId
                        }
                      >
                        {createRequest.isPending
                          ? "Membuat permintaan..."
                          : "Lanjutkan Bayar"}
                      </Button>
                      <p className="text-center text-xs text-muted-foreground sm:text-left">
                        {selectedIds.length === 0
                          ? "Centang tagihan yang ingin dibayar."
                          : !bankId
                            ? "Pilih rekening tujuan."
                            : "Anda akan diarahkan ke langkah transfer dan unggah bukti."}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
            </TabsContent>

            <TabsContent value="paid">
          <Card>
            <CardHeader>
              <CardTitle>
                Riwayat Pembayaran
                {selectedChild?.name ? ` — ${selectedChild.name}` : ""}
              </CardTitle>
              <CardDescription>
                Semua pembayaran yang sudah tercatat untuk anak ini, termasuk
                pembayaran langsung di bendahara.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingPayments ? (
                <div
                  className="space-y-2"
                  role="status"
                  aria-label="Memuat riwayat pembayaran"
                >
                  <div className="h-16 animate-pulse rounded-lg bg-muted" />
                  <div className="h-16 animate-pulse rounded-lg bg-muted" />
                </div>
              ) : payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada pembayaran tercatat untuk anak ini.
                </p>
              ) : (
                payments.map((payment) => (
                  <div key={payment.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="break-words font-medium">
                          {rupiah(payment.amount)} · {payment.receiptNumber}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(payment.paymentDate).toLocaleDateString(
                            "id-ID",
                          )}{" "}
                          · {payment.month}
                        </p>
                        {payment.accountBank && (
                          <p className="break-words text-xs text-muted-foreground">
                            {payment.accountBank.accountBank} ·{" "}
                            {payment.accountBank.accountNumber} a.n.{" "}
                            {payment.accountBank.accountName}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <Badge
                          className={
                            payment.status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : payment.status === "overdue"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                          }
                        >
                          {payment.status === "paid"
                            ? "Lunas"
                            : payment.status === "overdue"
                              ? "Terlambat"
                              : "Menunggu"}
                        </Badge>
                        <Button
                          size="sm"
                          variant="outline"
                          className="min-h-11 md:min-h-8"
                          disabled={downloadingId === payment.id}
                          onClick={() => void handleDownloadReceipt(payment)}
                        >
                          <FileDown className="mr-1.5 h-3.5 w-3.5" />
                          {downloadingId === payment.id
                            ? "Menyiapkan..."
                            : "Kwitansi PDF"}
                        </Button>
                      </div>
                    </div>
                    {payment.paymentItems.length > 0 && (
                      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                        {payment.paymentItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex justify-between gap-2"
                          >
                            <span className="min-w-0 break-words">
                              {item.name} ·{" "}
                              {formatPaymentPeriod(item.month, item.year)}
                            </span>
                            <span className="shrink-0 tabular-nums">
                              {rupiah(item.subtotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {payment.notes && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Catatan: {payment.notes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
            </TabsContent>

            <TabsContent value="processing">
          <Card>
            <CardHeader>
              <CardTitle>Riwayat Permintaan Pembayaran</CardTitle>
              <CardDescription>
                Pantau status verifikasi dari bendahara.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {processingList.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada permintaan pembayaran.
                </p>
              ) : (
                processingList.map((request) => (
                  <div key={request.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-medium">
                          {request.student?.name ?? "Siswa"} ·{" "}
                          {rupiah(request.totalAmount)}
                        </p>
                        <p className="break-all text-xs text-muted-foreground">
                          {request.simulatedOrderId ?? request.id} ·{" "}
                          {new Date(request.createdAt).toLocaleString("id-ID")}
                        </p>
                      </div>
                      <Badge className={`shrink-0 ${STATUS_STYLE[request.status] ?? ""}`}>
                        {STATUS_LABEL[request.status] ?? request.status}
                      </Badge>
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {request.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex justify-between gap-2"
                        >
                          <span className="min-w-0 break-words">
                            {item.paymentItem?.name ?? item.paymentItemId}
                            {item.paymentItem?.month
                              ? ` · ${formatPaymentPeriod(
                                  item.paymentItem.month,
                                  item.paymentItem.year,
                                )}`
                              : ""}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {rupiah(item.amountSnapshot)}
                          </span>
                        </div>
                      ))}
                    </div>
                    {request.status === "awaiting_verification" && (
                      <p className="mt-2 text-xs text-blue-700">
                        Bukti sudah dikirim. Bendahara akan memeriksa mutasi
                        rekening.
                      </p>
                    )}
                    {request.status === "rejected" && (
                      <div className="mt-2 rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700">
                        Alasan: {request.reviewNotes ?? "-"}. Silakan buat
                        pembayaran baru dari daftar tagihan di atas.
                      </div>
                    )}
                    {request.reviewNotes && request.status !== "rejected" && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Catatan: {request.reviewNotes}
                      </p>
                    )}
                    {request.payment && (
                      <p className="mt-2 text-xs text-emerald-700">
                        Lunas · Kwitansi {request.payment.receiptNumber}
                      </p>
                    )}
                    {request.proofs.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {request.proofs.map((proof) => (
                          <a
                            key={proof.id}
                            href={proof.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-blue-600 underline"
                          >
                            Lihat bukti
                          </a>
                        ))}
                      </div>
                    )}
                    {request.status === "awaiting_payment" && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          className="min-h-11 md:min-h-8"
                          onClick={() => continueRequest(request)}
                        >
                          Lanjutkan Bayar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="min-h-11 md:min-h-8"
                          disabled={cancelRequest.isPending}
                          onClick={() => setCancelTarget(request)}
                        >
                          Batalkan
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Selesaikan Pembayaran</DialogTitle>
            <DialogDescription>
              Order {order?.orderId ?? "-"} · transfer manual lalu unggah bukti.
              Pembayaran baru dianggap lunas setelah disetujui bendahara.
            </DialogDescription>
          </DialogHeader>
          {mounted && order && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Nominal transfer
                    </p>
                    <p className="text-2xl font-bold tabular-nums">
                      {rupiah(order.total)}
                    </p>
                  </div>
                  <Badge>Menunggu pembayaran</Badge>
                </div>
                <div className="grid gap-2 border-t pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="text-muted-foreground">Transfer ke</p>
                    <p className="font-medium">
                      {order.bankLabel ??
                        activeBank?.accountBank ??
                        "Rekening tujuan"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Batas pembayaran</p>
                    <p className="font-medium">
                      {new Date(order.expiresAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="proof">Bukti Transfer</Label>
                <Input
                  id="proof"
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) =>
                    handleProofChange(e.target.files?.[0] ?? null)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Format JPG, PNG, atau PDF. Ukuran maksimal 1 MB.
                  {proofFile
                    ? ` Dipilih: ${proofFile.name} (${Math.max(
                        1,
                        Math.round(proofFile.size / 1024),
                      )} KB).`
                    : ""}
                </p>
              </div>
              <DialogFooter className="gap-2">
                <Button
                  variant="outline"
                  onClick={handleCancelOrder}
                  disabled={cancelRequest.isPending}
                >
                  Batalkan Pembayaran
                </Button>
                <Button
                  onClick={handleUpload}
                  disabled={uploadProof.isPending || !proofFile}
                >
                  {uploadProof.isPending
                    ? "Mengunggah..."
                    : "Kirim Bukti Transfer"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan Permintaan Pembayaran</AlertDialogTitle>
            <AlertDialogDescription>
              Batalkan permintaan pembayaran{" "}
              {cancelTarget?.student?.name ?? "anak"} sebesar{" "}
              {rupiah(cancelTarget?.totalAmount ?? 0)}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelRequest.isPending}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={cancelRequest.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (cancelTarget) void handleCancelRequest(cancelTarget);
              }}
            >
              {cancelRequest.isPending ? "Membatalkan..." : "Batalkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function ParentPaymentPage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  if (isPending || isLoading) return <Loading />;
  if (!isParentRole(userData?.role?.name)) {
    unauthorized();
    return null;
  }
  return <ParentPaymentContent />;
}
