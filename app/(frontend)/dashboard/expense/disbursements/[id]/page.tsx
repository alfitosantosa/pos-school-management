"use client";

import {
  useExpenseRequest,
  useRecordDisbursement,
} from "@/app/(hooks)/hooks/Expense/useExpense";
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
import {
  EXPENSE_ADMIN_ROLES,
  EXPENSE_FINANCE_ADMIN_ROLES,
  EXPENSE_PAGE_ROLES,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

function RupiahInput({
  value,
  onChange,
  placeholder,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <TextInput
      inputMode="numeric"
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onFocus={() => onChange(value ? String(parseRupiahInput(value)) : "")}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() =>
        onChange(value ? formatRupiah(parseRupiahInput(value)) : "")
      }
    />
  );
}

export default function DisbursementsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const { data: detail, isLoading } = useExpenseRequest(id);
  const record = useRecordDisbursement();

  const [bank, setBank] = React.useState("");
  const [accountName, setAccountName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [transferDate, setTransferDate] = React.useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [amount, setAmount] = React.useState("");
  const [attachment, setAttachment] =
    React.useState<ExpenseAttachmentInput | null>(null);

  const approved = Number(detail?.totalApproved ?? detail?.totalRequested ?? 0);
  const disbursed = Number(detail?.totals.disbursed ?? 0);
  const remaining = Math.max(0, approved - disbursed);
  const canView = hasExpenseRole(
    userData?.role?.name,
    EXPENSE_PAGE_ROLES.pencairan,
  );
  const canAct = hasExpenseRole(userData?.role?.name, [
    ...EXPENSE_FINANCE_ADMIN_ROLES,
    ...EXPENSE_ADMIN_ROLES,
  ]);
  const editable = canAct && detail?.status === "APPROVED" && remaining > 0;

  React.useEffect(() => {
    if (detail && remaining > 0) setAmount(formatRupiah(remaining));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.id]);

  const handleRecord = async () => {
    if (!editable || !detail) return;
    if (!bank.trim() || !accountName.trim() || !accountNumber.trim())
      return toast.error("Lengkapi data transfer");
    if (!transferDate) return toast.error("Tanggal transfer wajib diisi");
    const nominal = parseRupiahInput(amount);
    if (nominal <= 0)
      return toast.error("Nominal pencairan harus lebih dari 0");
    if (nominal !== remaining)
      return toast.error(
        "Nominal pencairan harus sama dengan total yang disetujui",
      );
    if (!attachment) return toast.error("Bukti transfer wajib diunggah");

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
      toast.success("Pencairan berhasil dicatat");
      router.push(`/dashboard/expense/receipts/${id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal mencatat pencairan",
      );
    }
  };

  if (isPending || isLoadingUser) return <Loading />;

  if (!canView) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pencairan dana"
          description="Catat transfer sekali, bukti tersimpan, sisa dana dihitung otomatis."
        />
        <Card className="p-8 text-center">
          <SoftBadge tone="warning">Tidak punya akses</SoftBadge>
          <p className="mt-3 text-sm text-zinc-600">
            Hanya Admin Keuangan atau Admin yang bisa mencatat pencairan dana.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pencairan dana"
        description="Catat transfer sekali, bukti tersimpan, sisa dana dihitung otomatis."
      />

      {detail && detail.status !== "APPROVED" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          Status pengajuan <StatusBadge status={detail.status} /> — pencairan
          hanya bisa dicatat setelah disetujui.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          {isLoading || !detail ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              {isLoading ? "Memuat pengajuan…" : "Pengajuan tidak ditemukan."}
            </p>
          ) : (
            <>
              <CardTitle>Tujuan transfer</CardTitle>
              <div className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Bank">
                    <TextInput
                      value={bank}
                      disabled={!editable}
                      onChange={(e) => setBank(e.target.value)}
                      placeholder="Bank Syariah Indonesia"
                    />
                  </Field>
                  <Field label="Nama rekening">
                    <TextInput
                      value={accountName}
                      disabled={!editable}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder="Yayasan Rahmaniyah"
                    />
                  </Field>
                </div>
                <Field label="Nomor rekening">
                  <TextInput
                    value={accountNumber}
                    disabled={!editable}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="7 1234 5678 9"
                  />
                </Field>
              </div>

              <div className="my-6 h-px bg-zinc-200" />
              <CardTitle>Detail pencairan</CardTitle>
              <div className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Tanggal transfer">
                    <TextInput
                      type="date"
                      value={transferDate}
                      disabled={!editable}
                      onChange={(e) => setTransferDate(e.target.value)}
                    />
                  </Field>
                  <Field label="Nominal">
                    <RupiahInput
                      value={amount}
                      onChange={setAmount}
                      placeholder="Rp 0"
                      disabled={!editable}
                    />
                  </Field>
                </div>
                <UploadField
                  label="Bukti transfer"
                  hint="JPG, PNG, atau PDF · maks 1 MB · wajib"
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
            <CardTitle>Ringkasan</CardTitle>
            <div className="mt-5">
              <DataRow label="Disetujui" value={<Money value={approved} />} />
              <DataRow
                label="Sudah dicairkan"
                value={<Money value={disbursed} />}
              />
              <div className="my-2 h-px bg-zinc-200" />
              <DataRow
                label="Sisa"
                value={
                  <Money
                    value={remaining}
                    className="text-[18px] font-semibold"
                  />
                }
              />
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-zinc-500">Status</span>
                {detail ? (
                  <StatusBadge status={detail.status} />
                ) : (
                  <SoftBadge>—</SoftBadge>
                )}
              </div>
            </div>
            <div className="my-5 h-px bg-zinc-200" />
            <Button
              type="button"
              className="h-10 w-full"
              loading={record.isPending}
              disabled={!editable}
              onClick={handleRecord}
            >
              {editable ? "Catat pencairan" : "Tidak bisa dicairkan"}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
