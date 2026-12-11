"use client";

import { useExpenseRequest, useRecordDisbursement } from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseAttachmentInput } from "@/app/(types)/types/expense-types";
import Loading from "@/components/loading";
import {
  Button,
  Card,
  CardTitle,
  DataRow,
  Field,
  Money,
  PageHeader,
  SoftBadge,
  StatusBadge,
  TextInput,
  UploadField,
} from "@/components/expense/ui";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { EXPENSE_ADMIN_ROLES, hasExpenseRole } from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

function RupiahInput({ value, onChange, placeholder, disabled }: { value: string; onChange: (value: string) => void; placeholder?: string; disabled?: boolean }) {
  return (
    <TextInput
      inputMode="numeric"
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onFocus={() => onChange(value ? String(parseRupiahInput(value)) : "")}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => onChange(value ? formatRupiah(parseRupiahInput(value)) : "")}
    />
  );
}

export default function DisbursementsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(session?.user?.id as string);
  const { data: detail, isLoading } = useExpenseRequest(id);
  const record = useRecordDisbursement();

  const [bank, setBank] = React.useState("");
  const [accountName, setAccountName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [transferDate, setTransferDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = React.useState("");
  const [attachment, setAttachment] = React.useState<ExpenseAttachmentInput | null>(null);

  const approved = Number(detail?.totalApproved ?? detail?.totalRequested ?? 0);
  const disbursed = Number(detail?.totals.disbursed ?? 0);
  const remaining = Math.max(0, approved - disbursed);
  const canAct = hasExpenseRole(userData?.role?.name, EXPENSE_ADMIN_ROLES);
  const editable = canAct && detail?.status === "APPROVED" && remaining > 0;

  React.useEffect(() => {
    if (detail && remaining > 0) setAmount(formatRupiah(remaining));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.id]);

  const handleRecord = async () => {
    if (!editable || !detail) return;
    if (!bank.trim() || !accountName.trim() || !accountNumber.trim()) return toast.error("Complete the transfer details");
    if (!transferDate) return toast.error("Transfer date is required");
    const nominal = parseRupiahInput(amount);
    if (nominal <= 0) return toast.error("Disbursement amount must be greater than 0");
    if (nominal > remaining) return toast.error("Disbursement amount exceeds the approved remaining balance");
    if (!attachment) return toast.error("Transfer proof is required");

    try {
      await record.mutateAsync({
        id,
        amount: nominal,
        transferDate,
        bank: bank.trim(),
        accountName: accountName.trim(),
        accountNumber: accountNumber.trim(),
        attachment,
      });
      toast.success("Disbursement recorded successfully");
      router.push(`/dashboard/expense/receipts/${id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to record disbursement");
    }
  };

  if (isPending || isLoadingUser) return <Loading />;

  if (!canAct) {
    return (
      <div className="space-y-6">
        <PageHeader title="Fund disbursement" description="Record the transfer once, proof is saved, remaining funds are calculated automatically." />
        <Card className="p-8 text-center">
          <SoftBadge tone="warning">No access</SoftBadge>
          <p className="mt-3 text-sm text-zinc-600">Only Admin Treasurer or Director can record fund disbursements.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Fund disbursement" description="Record the transfer once, proof is saved, remaining funds are calculated automatically." />

      {detail && detail.status !== "APPROVED" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          Request status <StatusBadge status={detail.status} /> — disbursement can only be recorded after approval.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          {isLoading || !detail ? (
            <p className="py-10 text-center text-sm text-zinc-500">{isLoading ? "Loading request…" : "Request not found."}</p>
          ) : (
            <>
              <CardTitle>Transfer destination</CardTitle>
              <div className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Bank">
                    <TextInput value={bank} disabled={!editable} onChange={(e) => setBank(e.target.value)} placeholder="Bank Syariah Indonesia" />
                  </Field>
                  <Field label="Account name">
                    <TextInput value={accountName} disabled={!editable} onChange={(e) => setAccountName(e.target.value)} placeholder="Yayasan Rahmaniyah" />
                  </Field>
                </div>
                <Field label="Account number">
                  <TextInput value={accountNumber} disabled={!editable} onChange={(e) => setAccountNumber(e.target.value)} placeholder="7 1234 5678 9" />
                </Field>
              </div>

              <div className="my-6 h-px bg-zinc-200" />
              <CardTitle>Disbursement details</CardTitle>
              <div className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Transfer date">
                    <TextInput type="date" value={transferDate} disabled={!editable} onChange={(e) => setTransferDate(e.target.value)} />
                  </Field>
                  <Field label="Amount">
                    <RupiahInput value={amount} onChange={setAmount} placeholder="Rp 0" disabled={!editable} />
                  </Field>
                </div>
                <UploadField
                  label="Transfer proof"
                  hint="JPG, PNG, or PDF · max 10 MB · required"
                  kind="TRANSFER"
                  required
                  value={attachment}
                  onChange={setAttachment}
                />
              </div>
            </>
          )}
        </Card>

        <div>
          <Card className="sticky top-20 p-6">
            <CardTitle>Summary</CardTitle>
            <div className="mt-5">
              <DataRow label="Approved" value={<Money value={approved} />} />
              <DataRow label="Already disbursed" value={<Money value={disbursed} />} />
              <div className="my-2 h-px bg-zinc-200" />
              <DataRow label="Remaining" value={<Money value={remaining} className="text-[18px] font-semibold" />} />
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-zinc-500">Status</span>
                {detail ? <StatusBadge status={detail.status} /> : <SoftBadge>—</SoftBadge>}
              </div>
            </div>
            <div className="my-5 h-px bg-zinc-200" />
            <Button type="button" className="h-10 w-full" loading={record.isPending} disabled={!editable} onClick={handleRecord}>
              {editable ? "Record disbursement" : "Cannot be disbursed"}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
