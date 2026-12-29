"use client";

import {
  useApprovePaymentRequest,
  useCancelPaymentRequest,
  useGetIncomePaymentRequests,
  useRejectPaymentRequest,
  type ParentPaymentRequest,
} from "@/hooks/Parent/useParentPayment";
import { useGetUserByIdBetterAuth } from "@/hooks/Users/useUsersByIdBetterAuth";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTablePageSize } from "@/components/ui/data-table-page-size";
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
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/lib/auth/authClients";
import { formatRupiah as rupiah } from "@/lib/expense/money";
import { formatPaymentPeriod } from "@/lib/parent/parentPaymentFormat";
import {
  PARENT_PAYMENT_STATUS_LABEL as STATUS_LABEL,
  PARENT_PAYMENT_STATUS_STYLE as STATUS_STYLE,
} from "@/lib/parent/parentPaymentStatus";
import {
  canAccessIncomePage,
  isIncomeTreasurerRole,
} from "@/lib/auth/roleAccess";
import { Search } from "lucide-react";
import { unauthorized } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import {
  type ColumnDef,
  getCoreRowModel,
  getPaginationRowModel,
  type PaginationState,
  useReactTable,
} from "@tanstack/react-table";

const FILTERS = [
  { value: "all", label: "Semua" },
  { value: "awaiting_verification", label: "Menunggu Verifikasi" },
  { value: "approved", label: "Disetujui" },
  { value: "rejected", label: "Ditolak" },
  { value: "awaiting_payment", label: "Menunggu Pembayaran" },
];

function PaymentVerificationContent({ canManage }: { canManage: boolean }) {
  const [statusFilter, setStatusFilter] = React.useState<string | undefined>(
    "awaiting_verification",
  );
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState<ParentPaymentRequest | null>(
    null,
  );
  const [reason, setReason] = React.useState("");
  const [bankRef, setBankRef] = React.useState("");
  const [confirmAction, setConfirmAction] = React.useState<
    "approve" | "cancel" | null
  >(null);
  const { data: requestsData, isLoading } = useGetIncomePaymentRequests();
  const requests = React.useMemo(() => {
    const all = requestsData ?? [];
    return statusFilter
      ? all.filter((request) => request.status === statusFilter)
      : all;
  }, [requestsData, statusFilter]);
  const approve = useApprovePaymentRequest();
  const reject = useRejectPaymentRequest();
  const cancel = useCancelPaymentRequest();
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });

  const filteredRequests = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return requests;
    return requests.filter((request) => {
      const haystack = [
        request.student?.name,
        request.student?.nisn,
        request.parent?.name,
        request.parent?.email,
        request.parent?.parentPhone,
        request.simulatedOrderId,
        request.id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [requests, query]);

  const columns = React.useMemo<ColumnDef<ParentPaymentRequest>[]>(
    () => [{ id: "request", accessorFn: (request) => request.id }],
    [],
  );
  const table = useReactTable({
    data: filteredRequests,
    columns,
    state: { pagination },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  const pagedRequests = table
    .getRowModel()
    .rows.map((row) => row.original);

  React.useEffect(() => {
    const pageCount = Math.max(
      1,
      Math.ceil(filteredRequests.length / pagination.pageSize),
    );
    if (pagination.pageIndex > pageCount - 1)
      setPagination((prev) => ({
        ...prev,
        pageIndex: pageCount - 1,
      }));
  }, [filteredRequests.length, pagination.pageIndex, pagination.pageSize]);

  const openRequest = (request: ParentPaymentRequest) => {
    setSelected(request);
    setReason("");
    setBankRef("");
  };

  const closeRequest = () => {
    setSelected(null);
    setReason("");
    setBankRef("");
  };

  const handleApprove = async () => {
    if (!selected) return;
    try {
      await approve.mutateAsync({
        id: selected.id,
        bankRef: bankRef.trim() || undefined,
      });
      toast.success("Pembayaran disetujui dan data pembayaran dibuat");
      closeRequest();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyetujui");
    }
  };

  const handleReject = async () => {
    if (!selected) return;
    if (!reason.trim()) return toast.error("Alasan penolakan wajib diisi");
    try {
      await reject.mutateAsync({ id: selected.id, reason: reason.trim() });
      toast.success("Permintaan pembayaran ditolak");
      closeRequest();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menolak");
    }
  };

  const handleCancel = async () => {
    if (!selected) return;
    try {
      await cancel.mutateAsync(selected.id);
      toast.success("Permintaan pembayaran dibatalkan");
      closeRequest();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal membatalkan permintaan",
      );
    }
  };

  if (isLoading) return <Loading />;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-10 md:p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Verifikasi Pembayaran</h1>
        <p className="text-sm text-muted-foreground">
          Cek bukti transfer dan mutasi rekening sebelum menyetujui. Persetujuan
          membuat data pembayaran resmi dan melunasi tagihan siswa.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:w-56">
          <Select
            value={statusFilter ?? "all"}
            onValueChange={(value) => {
              setStatusFilter(value === "all" ? undefined : value);
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
          >
            <SelectTrigger aria-label="Filter status">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((filter) => (
                <SelectItem key={filter.value} value={filter.value}>
                  {filter.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
            placeholder="Cari siswa / orang tua / order"
            className="pl-8"
            aria-label="Cari permintaan pembayaran"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Permintaan ({filteredRequests.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {filteredRequests.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center">
              <p className="text-sm font-medium">
                {query.trim()
                  ? "Permintaan tidak ditemukan"
                  : "Tidak ada permintaan pada filter ini"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {query.trim()
                  ? "Coba kata kunci lain."
                  : "Permintaan pembayaran dari orang tua akan muncul di sini."}
              </p>
            </div>
          ) : (
            pagedRequests.map((request) => (
              <button
                key={request.id}
                type="button"
                onClick={() => openRequest(request)}
                className="block w-full rounded-lg border p-3 text-left transition hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">
                        {request.student?.name ?? "Siswa"}
                      </p>
                      <span className="text-sm font-semibold tabular-nums">
                        {rupiah(request.totalAmount)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Orang tua: {request.parent?.name ?? "-"} ·{" "}
                      {request.items.length} tagihan ·{" "}
                      {request.submittedAt
                        ? `Upload ${new Date(request.submittedAt).toLocaleString("id-ID")}`
                        : new Date(request.createdAt).toLocaleString("id-ID")}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {request.accountBank
                        ? `${request.accountBank.accountBank} · ${request.accountBank.accountNumber} a.n. ${request.accountBank.accountName}`
                        : "Rekening belum dipilih"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge className={STATUS_STYLE[request.status] ?? ""}>
                      {STATUS_LABEL[request.status] ?? request.status}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {request.proofs.length} bukti
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex flex-1 items-center gap-3 text-sm text-muted-foreground">
              <span>Total {table.getFilteredRowModel().rows.length} permintaan</span>
              <DataTablePageSize table={table} />
            </div>
            <div className="space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Selanjutnya
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) closeRequest();
        }}
      >
        <DialogContent className="sm:max-w-4xl">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                  <DialogTitle>
                    Detail Pembayaran — {selected.student?.name ?? "Siswa"}
                  </DialogTitle>
                  <Badge className={STATUS_STYLE[selected.status] ?? ""}>
                    {STATUS_LABEL[selected.status] ?? selected.status}
                  </Badge>
                </div>
                <DialogDescription>
                  Order {selected.simulatedOrderId ?? selected.id} · dibuat{" "}
                  {new Date(selected.createdAt).toLocaleString("id-ID")}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                <div className="space-y-3">
                  <div className="rounded-lg border bg-muted/30 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">Bukti Transfer</p>
                      {selected.proofs[0] && (
                        <a
                          href={selected.proofs[0].fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-blue-600 underline"
                        >
                          Buka di tab baru
                        </a>
                      )}
                    </div>
                    {selected.proofs.length === 0 ? (
                      <p className="rounded border border-dashed bg-background p-6 text-center text-xs text-muted-foreground">
                        Belum ada bukti transfer.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {selected.proofs.map((proof) => (
                          <div key={proof.id}>
                            {proof.mimeType.startsWith("image/") ? (
                              <a
                                href={proof.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={proof.fileUrl}
                                  alt={proof.fileName}
                                  className="max-h-[420px] w-full rounded border bg-background object-contain"
                                />
                              </a>
                            ) : (
                              <a
                                href={proof.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between gap-2 rounded border bg-background p-3 text-sm text-blue-600 underline"
                              >
                                <span className="truncate">{proof.fileName}</span>
                                <span className="shrink-0 text-xs text-muted-foreground">
                                  {Math.max(1, Math.round(proof.size / 1024))} KB
                                </span>
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4 text-sm">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">
                      Total tagihan
                    </p>
                    <p className="text-2xl font-bold tabular-nums">
                      {rupiah(selected.totalAmount)}
                    </p>
                    <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-muted-foreground">Siswa</p>
                        <p className="font-medium">
                          {selected.student?.name ?? "-"}
                          {selected.student?.nisn
                            ? ` · ${selected.student.nisn}`
                            : ""}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Orang tua</p>
                        <p className="font-medium">
                          {selected.parent?.name ?? "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Kontak</p>
                        <p className="font-medium break-all">
                          {selected.parent?.parentPhone ??
                            selected.parent?.email ??
                            "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">
                          Rekening tujuan
                        </p>
                        <p className="font-medium">
                          {selected.accountBank
                            ? `${selected.accountBank.accountBank} · ${selected.accountBank.accountNumber} a.n. ${selected.accountBank.accountName}`
                            : "-"}
                        </p>
                      </div>
                      {selected.submittedAt && (
                        <div className="sm:col-span-2">
                          <p className="text-muted-foreground">
                            Waktu upload bukti
                          </p>
                          <p className="font-medium">
                            {new Date(selected.submittedAt).toLocaleString(
                              "id-ID",
                            )}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 rounded-lg border p-3">
                    <p className="font-medium">
                      Tagihan ({selected.items.length})
                    </p>
                    {selected.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between gap-2 text-xs"
                      >
                        <span>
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

                  {selected.reviewNotes && (
                    <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      Catatan review: {selected.reviewNotes}
                    </p>
                  )}
                  {selected.payment && (
                    <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                      Pembayaran dibuat · Kwitansi{" "}
                      {selected.payment.receiptNumber}
                    </p>
                  )}
                  {canManage && selected.status === "awaiting_payment" && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      Orang tua belum mengunggah bukti transfer. Batalkan
                      permintaan agar tagihan bisa dibayar langsung dari menu
                      Pembayaran.
                    </p>
                  )}

                  {canManage &&
                    selected.status === "awaiting_verification" && (
                      <div className="space-y-3 rounded-lg border p-3">
                        <p className="font-medium">Keputusan Verifikasi</p>
                        <div className="space-y-2">
                          <Label htmlFor="bank-ref">
                            Nomor Referensi Bank (opsional)
                          </Label>
                          <Input
                            id="bank-ref"
                            value={bankRef}
                            onChange={(e) => setBankRef(e.target.value)}
                            placeholder="Contoh: 12223768764 / no. mutasi"
                          />
                          <p className="text-xs text-muted-foreground">
                            Isi jika ada nomor referensi transfer dari mutasi
                            rekening.
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="reject-reason">
                            Alasan jika ditolak
                          </Label>
                          <Textarea
                            id="reject-reason"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            rows={2}
                            placeholder="Contoh: nominal transfer tidak sesuai / bukti tidak terbaca"
                          />
                        </div>
                      </div>
                    )}
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={closeRequest}>
                  Tutup
                </Button>
                {canManage && selected.status === "awaiting_payment" && (
                  <Button
                    variant="destructive"
                    onClick={() => setConfirmAction("cancel")}
                    disabled={cancel.isPending}
                  >
                    {cancel.isPending
                      ? "Membatalkan..."
                      : "Batalkan Permintaan"}
                  </Button>
                )}
                {canManage && selected.status === "awaiting_verification" && (
                  <>
                    <Button
                      variant="destructive"
                      onClick={handleReject}
                      disabled={reject.isPending}
                    >
                      {reject.isPending ? "Menolak..." : "Tolak"}
                    </Button>
                    <Button
                      onClick={() => setConfirmAction("approve")}
                      disabled={approve.isPending}
                    >
                      {approve.isPending ? "Menyetujui..." : "Setujui"}
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "approve"
                ? "Setujui Pembayaran"
                : "Batalkan Permintaan Pembayaran"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === "approve"
                ? `Setujui pembayaran ${selected?.student?.name ?? "siswa"} sebesar ${rupiah(
                    selected?.totalAmount ?? 0,
                  )}? Sistem akan membuat data pembayaran resmi dan menandai tagihan lunas.`
                : `Batalkan permintaan pembayaran ${selected?.student?.name ?? "siswa"} sebesar ${rupiah(
                    selected?.totalAmount ?? 0,
                  )}? Tagihan akan dilepas dan bisa dibayar langsung dari menu Pembayaran.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={approve.isPending || cancel.isPending}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={approve.isPending || cancel.isPending}
              className={
                confirmAction === "cancel"
                  ? "bg-destructive text-white hover:bg-destructive/90"
                  : undefined
              }
              onClick={() => {
                if (confirmAction === "approve") void handleApprove();
                if (confirmAction === "cancel") void handleCancel();
              }}
            >
              {confirmAction === "approve" ? "Setujui" : "Batalkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function PaymentVerificationPage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  if (isPending || isLoading) return <Loading />;
  const roleName = userData?.role?.name;
  if (!canAccessIncomePage(roleName)) {
    unauthorized();
    return null;
  }
  return (
    <PaymentVerificationContent
      canManage={isIncomeTreasurerRole(roleName)}
    />
  );
}
