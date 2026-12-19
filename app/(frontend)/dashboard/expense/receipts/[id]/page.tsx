"use client";

import {
  useAddReceipt,
  useAddSettlement,
  useExpenseRequest,
  useExpenseSettings,
  useVerifyReceipt,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseAttachmentInput } from "@/app/(types)/types/expense-types";
import Loading from "@/components/loading";
import {
  AttachmentList,
  Button,
  Card,
  CardTitle,
  Field,
  Money,
  PageHeader,
  ReceiptBadge,
  SectionEmpty,
  SelectInput,
  SoftBadge,
  TextInput,
  UploadField,
} from "@/components/expense/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PromptDialog } from "@/components/expense/PromptDialog";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAGE_ROLES,
  EXPENSE_TREASURER_ROLES,
  hasExpenseRole,
  categoryLabel,
} from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { useSession } from "@/lib/authClients";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

function RupiahInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <TextInput
      inputMode="numeric"
      value={value}
      placeholder={placeholder}
      onFocus={() => onChange(value ? String(parseRupiahInput(value)) : "")}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() =>
        onChange(value ? formatRupiah(parseRupiahInput(value)) : "")
      }
    />
  );
}

const th = "text-xs font-normal text-zinc-500";
const td = "text-sm text-zinc-900";

export default function ReceiptsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const { data: detail, isLoading } = useExpenseRequest(id);
  const { data: settings } = useExpenseSettings();
  const categories = settings?.categories?.length
    ? settings.categories
    : EXPENSE_CATEGORIES;
  const addReceipt = useAddReceipt();
  const verifyReceipt = useVerifyReceipt();
  const addSettlement = useAddSettlement();

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    date: today(),
    description: "",
    category: "",
    vendor: "",
    amount: "",
  });
  const [nota, setNota] = React.useState<ExpenseAttachmentInput | null>(null);
  const [refund, setRefund] = React.useState({
    amount: "",
    date: today(),
    method: "",
  });
  const [refundProof, setRefundProof] =
    React.useState<ExpenseAttachmentInput | null>(null);
  const [fixingReceipt, setFixingReceipt] = React.useState<string | null>(null);

  const canTreasurer = hasExpenseRole(
    userData?.role?.name,
    EXPENSE_TREASURER_ROLES,
  );
  const canApprove = hasExpenseRole(userData?.role?.name, [
    ...EXPENSE_PAGE_ROLES.verifikasi,
  ]);
  const canRecord =
    canTreasurer &&
    !!detail &&
    ["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(detail.status);
  const receipts = detail?.receipts ?? [];
  const receiptFiles = (detail?.attachments ?? []).filter(
    (file) => file.kind === "RECEIPT",
  );
  const settlements = (detail?.settlements ?? []).filter(
    (settlement) => settlement.type === "RETURN_CHANGE",
  );

  const resetReceipt = () => {
    setForm({
      date: today(),
      description: "",
      category: "",
      vendor: "",
      amount: "",
    });
    setNota(null);
  };

  const handleAddReceipt = async () => {
    if (!form.date) return toast.error("Tanggal bon wajib diisi");
    if (!form.description.trim())
      return toast.error("Keterangan bon wajib diisi");
    if (!form.category) return toast.error("Pilih kategori bon");
    const amount = parseRupiahInput(form.amount);
    if (amount <= 0) return toast.error("Nominal bon harus lebih dari 0");
    if (!nota) return toast.error("Nota bon wajib diunggah");

    try {
      await addReceipt.mutateAsync({
        id,
        date: form.date,
        description: form.description.trim(),
        category: form.category,
        amount,
        vendor: form.vendor.trim() || undefined,
        attachment: nota,
      });
      toast.success("Bon berhasil dicatat");
      setOpen(false);
      resetReceipt();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal mencatat bon",
      );
    }
  };

  const handleVerify = async (
    receiptId: string,
    status: "VALID" | "NEED_FIX",
    note?: string,
  ) => {
    if (status === "NEED_FIX" && !note?.trim()) {
      setFixingReceipt(receiptId);
      return;
    }
    try {
      await verifyReceipt.mutateAsync({ id, receiptId, status, note });
      toast.success(
        status === "VALID"
          ? "Bon divalidasi"
          : "Bon dikembalikan untuk diperbaiki",
      );
      setFixingReceipt(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal memverifikasi bon",
      );
    }
  };

  const handleSettlement = async () => {
    const amount = parseRupiahInput(refund.amount);
    if (amount <= 0) return toast.error("Nominal kembalian harus lebih dari 0");
    if (!refund.date) return toast.error("Tanggal setor wajib diisi");
    if (!refundProof)
      return toast.error("Bukti setor kembalian wajib diunggah");

    try {
      await addSettlement.mutateAsync({
        id,
        type: "RETURN_CHANGE",
        amount,
        date: refund.date,
        method: refund.method.trim() || undefined,
        attachment: refundProof,
      });
      toast.success("Kembalian berhasil dicatat");
      setRefund({ amount: "", date: today(), method: "" });
      setRefundProof(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal mencatat kembalian",
      );
    }
  };

  if (isPending || isLoadingUser) return <Loading />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pemakaian & bon"
        description="Catat setiap pembelian beserta bonnya. Sisa dana langsung terbarui, tanpa hitung manual."
        actions={
          canTreasurer &&
          detail &&
          ["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(detail.status) ? (
            <Button
              type="button"
              className="h-10 sm:h-9"
              onClick={() => router.push(`/dashboard/expense/lpj/${id}`)}
            >
              Ajukan LPJ
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-zinc-500">Dana dicairkan</p>
          <Money
            value={detail?.totals.disbursed ?? 0}
            className="mt-1 block text-[20px] font-semibold text-zinc-950"
          />
        </Card>
        <Card className="p-5">
          <p className="text-xs text-zinc-500">Total bon</p>
          <Money
            value={detail?.totals.receipts ?? 0}
            className="mt-1 block text-[20px] font-semibold text-zinc-950"
          />
        </Card>
        <Card className="p-5">
          <p className="text-xs text-zinc-500">Sisa dana</p>
          <Money
            value={detail?.totals.remaining ?? 0}
            className="mt-1 block text-[20px] font-semibold text-zinc-950"
          />
        </Card>
      </div>

      {!canTreasurer && !canApprove ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800">
          Anda hanya bisa melihat pemakaian dana ini. Bon dicatat oleh
          Bendahara.
        </div>
      ) : null}

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <CardTitle>Daftar bon</CardTitle>
          {canRecord ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => setOpen(true)}
            >
              Tambah bon
            </Button>
          ) : null}
        </div>

        <div className="mt-5">
          <div className="hidden grid-cols-[64px_minmax(0,1fr)_180px_130px_80px_170px] items-center gap-3 border-b border-zinc-200 pb-2 lg:grid">
            <span className={th}>Tanggal</span>
            <span className={th}>Keterangan</span>
            <span className={th}>Toko</span>
            <span className={th}>Nominal</span>
            <span className={th}>Bon</span>
            <span className={th}>Status</span>
          </div>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              Memuat bon…
            </p>
          ) : receipts.length === 0 ? (
            <div className="pt-4">
              <SectionEmpty
                title="Belum ada bon"
                description="Catat bon pertama setelah dana dicairkan."
              />
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {receipts.map((receipt) => (
                <div
                  key={receipt.id}
                  className="grid grid-cols-1 gap-2 py-4 lg:grid-cols-[64px_minmax(0,1fr)_180px_130px_80px_170px] lg:items-center lg:gap-3 lg:py-3"
                >
                  <span className={td}>
                    <span className="lg:hidden">Tanggal: </span>
                    {new Date(receipt.date).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "2-digit",
                    })}
                  </span>
                  <span className={td}>
                    <span className="lg:hidden">Keterangan: </span>
                    {receipt.description}
                  </span>
                  <span className="truncate text-sm text-zinc-600">
                    <span className="lg:hidden">Toko: </span>
                    {receipt.vendor || "—"}
                  </span>
                  <Money value={receipt.amount} className={td} />
                  {receipt.attachments.length ? (
                    <SoftBadge tone="success">Ada</SoftBadge>
                  ) : (
                    <SoftBadge tone="warning">Belum ada</SoftBadge>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ReceiptBadge status={receipt.status} />
                    {canApprove &&
                    detail &&
                    !["COMPLETED", "CANCELLED"].includes(detail.status) ? (
                      <span className="flex gap-1">
                        <button
                          type="button"
                          className="text-xs font-medium text-emerald-700 hover:underline"
                          disabled={verifyReceipt.isPending}
                          onClick={() => handleVerify(receipt.id, "VALID")}
                        >
                          Valid
                        </button>
                        <button
                          type="button"
                          className="text-xs font-medium text-red-600 hover:underline"
                          disabled={verifyReceipt.isPending}
                          onClick={() => handleVerify(receipt.id, "NEED_FIX")}
                        >
                          Perbaiki
                        </button>
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-6">
          <CardTitle>File bon</CardTitle>
          <div className="my-4 h-px bg-zinc-200" />
          <AttachmentList attachments={receiptFiles} />
        </Card>

        <Card className="p-6">
          <CardTitle>Kembalian</CardTitle>
          {settlements.length ? (
            <div className="mt-3 space-y-1.5">
              {settlements.map((settlement) => (
                <div
                  key={settlement.id}
                  className="flex items-center justify-between text-xs text-zinc-600"
                >
                  <span>
                    {new Date(settlement.date).toLocaleDateString("id-ID")}
                  </span>
                  <Money value={settlement.amount} />
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-zinc-500">
              Belum ada kembalian yang disetor.
            </p>
          )}

          {canRecord ? (
            <div className="mt-4 space-y-3">
              <Field label="Nominal">
                <RupiahInput
                  value={refund.amount}
                  onChange={(value) =>
                    setRefund((prev) => ({ ...prev, amount: value }))
                  }
                  placeholder="Rp 0"
                />
              </Field>
              <Field label="Tanggal">
                <TextInput
                  type="date"
                  value={refund.date}
                  onChange={(e) =>
                    setRefund((prev) => ({ ...prev, date: e.target.value }))
                  }
                />
              </Field>
              <Field label="Cara">
                <TextInput
                  value={refund.method}
                  onChange={(e) =>
                    setRefund((prev) => ({ ...prev, method: e.target.value }))
                  }
                  placeholder="Transfer ke kas yayasan"
                />
              </Field>
              <UploadField
                label="Bukti setor kembalian"
                hint="JPG, PNG, atau PDF · maks 1 MB · wajib"
                kind="RETURN"
                required
                value={refundProof}
                onChange={setRefundProof}
              />
              <Button
                type="button"
                variant="outline"
                className="w-full"
                loading={addSettlement.isPending}
                onClick={handleSettlement}
              >
                Catat kembalian
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-zinc-500">
              Kembalian hanya bisa dicatat oleh Bendahara setelah dana dicairkan
              dan sebelum pengajuan ditutup.
            </p>
          )}
        </Card>
      </div>

      <PromptDialog
        open={Boolean(fixingReceipt)}
        onOpenChange={(open) => !open && setFixingReceipt(null)}
        title="Kembalikan bon untuk diperbaiki"
        description="Tuliskan catatan perbaikan untuk bendahara."
        label="Catatan perbaikan"
        placeholder="Contoh: nota buram, unggah ulang"
        required
        confirmLabel="Kembalikan"
        destructive
        loading={verifyReceipt.isPending}
        onConfirm={async (note) => {
          if (!fixingReceipt) return;
          await handleVerify(fixingReceipt, "NEED_FIX", note);
        }}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah bon</DialogTitle>
            <DialogDescription>
              Lengkapi detail pembelian dan unggah bonnya.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tanggal">
                <TextInput
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, date: e.target.value }))
                  }
                />
              </Field>
              <Field label="Kategori">
                <SelectInput
                  value={form.category}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                >
                  <option value="">Pilih kategori</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </div>
            <Field label="Keterangan">
              <TextInput
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Servis AC"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Toko">
                <TextInput
                  value={form.vendor}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, vendor: e.target.value }))
                  }
                  placeholder="CV Dingin Abadi"
                />
              </Field>
              <Field label="Nominal">
                <RupiahInput
                  value={form.amount}
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, amount: value }))
                  }
                  placeholder="Rp 0"
                />
              </Field>
            </div>
            <UploadField
              label="Bon"
              kind="RECEIPT"
              required
              value={nota}
              onChange={setNota}
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="button"
                loading={addReceipt.isPending}
                onClick={handleAddReceipt}
              >
                Simpan bon
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
