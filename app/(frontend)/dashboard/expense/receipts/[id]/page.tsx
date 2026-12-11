"use client";

import { useAddReceipt, useAddSettlement, useExpenseRequest, useExpenseSettings, useVerifyReceipt } from "@/app/(hooks)/hooks/Expense/useExpense";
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EXPENSE_APPROVER_ROLES, EXPENSE_CATEGORIES, hasExpenseRole } from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { useSession } from "@/lib/authClients";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";



const today = () => new Date().toISOString().slice(0, 10);

function RupiahInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <TextInput
      inputMode="numeric"
      value={value}
      placeholder={placeholder}
      onFocus={() => onChange(value ? String(parseRupiahInput(value)) : "")}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => onChange(value ? formatRupiah(parseRupiahInput(value)) : "")}
    />
  );
}

const th = "text-xs font-normal text-zinc-500";
const td = "text-sm text-zinc-900";

export default function ReceiptsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(session?.user?.id as string);
  const { data: detail, isLoading } = useExpenseRequest(id);
  const { data: settings } = useExpenseSettings();
  const categories = settings?.categories?.length ? settings.categories : EXPENSE_CATEGORIES;
  const addReceipt = useAddReceipt();
  const verifyReceipt = useVerifyReceipt();
  const addSettlement = useAddSettlement();

  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ date: today(), description: "", category: "", vendor: "", amount: "" });
  const [nota, setNota] = React.useState<ExpenseAttachmentInput | null>(null);
  const [refund, setRefund] = React.useState({ amount: "", date: today(), method: "" });
  const [refundProof, setRefundProof] = React.useState<ExpenseAttachmentInput | null>(null);

  const canTreasurer = (userData?.role?.name ?? "").toLowerCase() === "bendahara";
  const canApprove = hasExpenseRole(userData?.role?.name, EXPENSE_APPROVER_ROLES);
  const canRecord = canTreasurer && !!detail && ["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(detail.status);
  const receipts = detail?.receipts ?? [];
  const receiptFiles = (detail?.attachments ?? []).filter((file) => file.kind === "RECEIPT");
  const settlements = (detail?.settlements ?? []).filter((settlement) => settlement.type === "RETURN_CHANGE");

  const resetReceipt = () => {
    setForm({ date: today(), description: "", category: "", vendor: "", amount: "" });
    setNota(null);
  };

  const handleAddReceipt = async () => {
    if (!form.date) return toast.error("Receipt date is required");
    if (!form.description.trim()) return toast.error("Receipt description is required");
    if (!form.category) return toast.error("Select a receipt category");
    const amount = parseRupiahInput(form.amount);
    if (amount <= 0) return toast.error("Receipt amount must be greater than 0");
    if (!nota) return toast.error("Receipt note is required");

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
      toast.success("Receipt recorded successfully");
      setOpen(false);
      resetReceipt();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to record receipt");
    }
  };

  const handleVerify = async (receiptId: string, status: "VALID" | "NEED_FIX") => {
    let note: string | undefined;
    if (status === "NEED_FIX") {
      const input = window.prompt("Fix note for the treasurer:");
      if (!input?.trim()) return;
      note = input.trim();
    }
    try {
      await verifyReceipt.mutateAsync({ id, receiptId, status, note });
      toast.success(status === "VALID" ? "Receipt validated" : "Receipt returned for fixing");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to verify receipt");
    }
  };

  const handleSettlement = async () => {
    const amount = parseRupiahInput(refund.amount);
    if (amount <= 0) return toast.error("Change amount must be greater than 0");
    if (!refund.date) return toast.error("Deposit date is required");
    if (!refundProof) return toast.error("Proof of change deposit is required");

    try {
      await addSettlement.mutateAsync({
        id,
        type: "RETURN_CHANGE",
        amount,
        date: refund.date,
        method: refund.method.trim() || undefined,
        attachment: refundProof,
      });
      toast.success("Change recorded successfully");
      setRefund({ amount: "", date: today(), method: "" });
      setRefundProof(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to record change");
    }
  };

  if (isPending || isLoadingUser) return <Loading />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usage & receipts"
        description="Record every purchase with its receipt. Remaining funds update in real time, no manual counting."
        actions={
          <Button type="button" className="h-9" onClick={() => router.push(`/dashboard/expense/lpj/${id}`)}>
            Ajukan LPJ
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-zinc-500">Disbursed funds</p>
          <Money value={detail?.totals.disbursed ?? 0} className="mt-1 block text-[20px] font-semibold text-zinc-950" />
        </Card>
        <Card className="p-5">
          <p className="text-xs text-zinc-500">Total receipts</p>
          <Money value={detail?.totals.receipts ?? 0} className="mt-1 block text-[20px] font-semibold text-zinc-950" />
        </Card>
        <Card className="p-5">
          <p className="text-xs text-zinc-500">Remaining funds</p>
          <Money value={detail?.totals.remaining ?? 0} className="mt-1 block text-[20px] font-semibold text-zinc-950" />
        </Card>
      </div>

      {!canTreasurer && !canApprove ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800">
          You can only view this fund usage. Receipts are recorded by the Treasurer.
        </div>
      ) : null}

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <CardTitle>Receipt list</CardTitle>
          {canRecord ? (
            <Button type="button" variant="outline" className="h-8 text-xs" onClick={() => setOpen(true)}>
              Add receipt
            </Button>
          ) : null}
        </div>

        <div className="mt-5">
          <div className="grid grid-cols-[64px_minmax(0,1fr)_180px_130px_80px_170px] items-center gap-3 border-b border-zinc-200 pb-2">
            <span className={th}>Date</span>
            <span className={th}>Description</span>
            <span className={th}>Store</span>
            <span className={th}>Amount</span>
            <span className={th}>Receipt</span>
            <span className={th}>Status</span>
          </div>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-zinc-500">Loading receipts…</p>
          ) : receipts.length === 0 ? (
            <div className="pt-4">
              <SectionEmpty title="No receipts yet" description="Record the first receipt after funds are disbursed." />
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {receipts.map((receipt) => (
                <div key={receipt.id} className="grid grid-cols-[64px_minmax(0,1fr)_180px_130px_80px_170px] items-center gap-3 py-3">
                  <span className={td}>{new Date(receipt.date).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" })}</span>
                  <span className={td}>{receipt.description}</span>
                  <span className="truncate text-sm text-zinc-600">{receipt.vendor || "—"}</span>
                  <Money value={receipt.amount} className={td} />
                  {receipt.attachments.length ? <SoftBadge tone="success">Available</SoftBadge> : <SoftBadge tone="warning">Missing</SoftBadge>}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ReceiptBadge status={receipt.status} />
                    {canApprove && detail && !["COMPLETED", "CANCELLED"].includes(detail.status) ? (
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
                          Fix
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
          <CardTitle>Receipt files</CardTitle>
          <div className="my-4 h-px bg-zinc-200" />
          <AttachmentList attachments={receiptFiles} />
        </Card>

        <Card className="p-6">
          <CardTitle>Change</CardTitle>
          {settlements.length ? (
            <div className="mt-3 space-y-1.5">
              {settlements.map((settlement) => (
                <div key={settlement.id} className="flex items-center justify-between text-xs text-zinc-600">
                  <span>{new Date(settlement.date).toLocaleDateString("en-GB")}</span>
                  <Money value={settlement.amount} />
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-zinc-500">No change deposited yet.</p>
          )}

          {canRecord ? (
            <div className="mt-4 space-y-3">
              <Field label="Amount">
                <RupiahInput value={refund.amount} onChange={(value) => setRefund((prev) => ({ ...prev, amount: value }))} placeholder="Rp 0" />
              </Field>
              <Field label="Date">
                <TextInput type="date" value={refund.date} onChange={(e) => setRefund((prev) => ({ ...prev, date: e.target.value }))} />
              </Field>
              <Field label="Method">
                <TextInput
                  value={refund.method}
                  onChange={(e) => setRefund((prev) => ({ ...prev, method: e.target.value }))}
                  placeholder="Transfer to foundation cash account"
                />
              </Field>
              <UploadField
                label="Change deposit proof"
                hint="JPG, PNG, or PDF · max 10 MB · required"
                kind="RETURN"
                required
                value={refundProof}
                onChange={setRefundProof}
              />
              <Button type="button" variant="outline" className="w-full" loading={addSettlement.isPending} onClick={handleSettlement}>
                Record change
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-zinc-500">Change can only be recorded by the Treasurer after funds are disbursed and before the request is closed.</p>
          )}
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add receipt</DialogTitle>
            <DialogDescription>Complete the purchase details and upload the receipt.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date">
                <TextInput type="date" value={form.date} onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))} />
              </Field>
              <Field label="Category">
                <SelectInput value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}>
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </div>
            <Field label="Description">
              <TextInput
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="AC service"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Store">
                <TextInput value={form.vendor} onChange={(e) => setForm((prev) => ({ ...prev, vendor: e.target.value }))} placeholder="CV Dingin Abadi" />
              </Field>
              <Field label="Amount">
                <RupiahInput value={form.amount} onChange={(value) => setForm((prev) => ({ ...prev, amount: value }))} placeholder="Rp 0" />
              </Field>
            </div>
            <UploadField label="Receipt" kind="RECEIPT" required value={nota} onChange={setNota} />
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="button" loading={addReceipt.isPending} onClick={handleAddReceipt}>
                Save receipt
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
