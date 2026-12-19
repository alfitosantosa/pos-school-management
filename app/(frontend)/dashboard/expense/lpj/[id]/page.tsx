"use client";

import { exportLpjToPdf } from "@/app/(action)/createPDF/expense/expenseDocuments";
import {
  useAddSettlement,
  useExpenseRequest,
  useSaveExpenseLpj,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseAttachmentInput } from "@/app/(types)/types/expense-types";
import Loading from "@/components/loading";
import {
  Button,
  Card,
  CardTitle,
  CheckRow,
  DataRow,
  Field,
  LpjBadge,
  Money,
  PageHeader,
  SoftBadge,
  TextArea,
  TextInput,
  UploadField,
} from "@/components/expense/ui";
import {
  EXPENSE_CHECKLIST,
  EXPENSE_TREASURER_ROLES,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { useSession } from "@/lib/authClients";
import { FileText } from "lucide-react";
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

export default function LpjPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const { data: detail } = useExpenseRequest(id);
  const saveLpj = useSaveExpenseLpj();
  const addSettlement = useAddSettlement();

  const [note, setNote] = React.useState("");
  const [method, setMethod] = React.useState("");
  const [changeInput, setChangeInput] = React.useState("");
  const [proof, setProof] = React.useState<ExpenseAttachmentInput | null>(null);
  const [checks, setChecks] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(EXPENSE_CHECKLIST.map((item) => [item, true])),
  );
  const settlementRecorded = React.useRef(false);

  const disbursed = Number(detail?.totals.disbursed ?? 0);
  const receiptsTotal = Number(detail?.totals.receipts ?? 0);
  const computedChange = Math.max(0, disbursed - receiptsTotal);
  const recordedChange = (detail?.settlements ?? [])
    .filter((settlement) => settlement.type === "RETURN_CHANGE")
    .reduce((sum, settlement) => sum + Number(settlement.amount), 0);
  const outstandingChange = Math.max(0, computedChange - recordedChange);
  const receiptFiles = (detail?.attachments ?? []).filter(
    (file) => file.kind === "RECEIPT",
  );
  const returnFiles = (detail?.attachments ?? []).filter(
    (file) => file.kind === "RETURN",
  );
  const receipts = detail?.receipts ?? [];
  const receiptsComplete =
    receipts.length > 0 &&
    receipts.every((receipt) => receipt.attachments.length > 0);

  const canAct = hasExpenseRole(userData?.role?.name, EXPENSE_TREASURER_ROLES);
  const locked =
    !detail ||
    ["LPJ_SUBMITTED", "COMPLETED", "CANCELLED"].includes(detail.status);

  React.useEffect(() => {
    settlementRecorded.current = false;
    if (detail)
      setChangeInput(
        formatRupiah(
          Math.max(
            0,
            Number(detail.totals.disbursed) - Number(detail.totals.receipts),
          ),
        ),
      );
  }, [detail]);

  const handleSave = async (submit: boolean) => {
    if (!detail || locked) return;
    const change = parseRupiahInput(changeInput);
    if (change < 0) return toast.error("Nominal kembalian tidak valid");
    if (outstandingChange > 0 && change > 0 && !proof) {
      return toast.error("Bukti setor kembalian wajib diunggah");
    }

    try {
      if (outstandingChange > 0 && change > 0 && !settlementRecorded.current) {
        await addSettlement.mutateAsync({
          id,
          type: "RETURN_CHANGE",
          amount: Math.min(change, outstandingChange),
          date: (() => {
            const now = new Date();
            return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          })(),
          method: method.trim() || undefined,
          attachment: proof ?? undefined,
        });
        settlementRecorded.current = true;
      }
      await saveLpj.mutateAsync({
        id,
        totalChange: change,
        checklist: EXPENSE_CHECKLIST.filter((item) => checks[item]),
        note: note.trim() || undefined,
        submit,
      });
      toast.success(submit ? "LPJ berhasil diajukan" : "Draf LPJ disimpan");
      router.push(
        submit
          ? `/dashboard/expense/verifications/${id}`
          : `/dashboard/expense/lpj/${id}`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menyimpan LPJ",
      );
    }
  };

  if (isPending || isLoadingUser) return <Loading />;

  if (!canAct) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="LPJ & kembalian"
          description="Ringkasan dana, bon, dan kembalian disusun otomatis. Kirim sekali untuk verifikasi."
        />
        <Card className="p-8 text-center">
          <SoftBadge tone="warning">Tidak punya akses</SoftBadge>
          <p className="mt-3 text-sm text-zinc-600">
            Hanya Bendahara Pengeluaran yang bisa menyusun dan mengajukan LPJ.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="LPJ & kembalian"
        description="Ringkasan dana, bon, dan kembalian disusun otomatis. Kirim sekali untuk verifikasi."
        actions={
          detail ? (
            <Button variant="outline" onClick={() => exportLpjToPdf(detail)}>
              <FileText className="h-4 w-4" /> Unduh PDF
            </Button>
          ) : null
        }
      />

      {detail?.lpj?.status === "REVISION" && detail.lpj.note ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          <p className="font-medium">Catatan verifikator</p>
          <p className="mt-1">{detail.lpj.note}</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card className="p-6">
            <CardTitle>Ringkasan pemakaian</CardTitle>
            <div className="mt-4">
              <DataRow
                label="Dana dicairkan"
                value={<Money value={disbursed} />}
              />
              <DataRow
                label="Total bon"
                value={<Money value={receiptsTotal} />}
              />
              <div className="my-1 h-px bg-zinc-200" />
              <DataRow
                label="Kembalian"
                value={
                  <Money
                    value={computedChange}
                    className="text-[15px] font-semibold"
                  />
                }
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Kembalian disetor">
                <RupiahInput
                  value={changeInput}
                  onChange={setChangeInput}
                  placeholder="Rp 0"
                  disabled={locked}
                />
              </Field>
              <Field label="Cara">
                <TextInput
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  placeholder="Transfer ke kas yayasan"
                  disabled={locked}
                />
              </Field>
            </div>
            <div className="mt-4">
              <UploadField
                label="Unggah bukti kembalian"
                hint="JPG, PNG, atau PDF · maks 1 MB · wajib jika ada kembalian"
                kind="RETURN"
                required
                value={proof}
                onChange={setProof}
              />
            </div>
          </Card>

          <Card className="p-6">
            <CardTitle>Dokumen LPJ</CardTitle>
            <div className="mt-4 divide-y divide-zinc-100">
              <div className="flex items-center gap-3 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-100 text-zinc-500">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-zinc-900">Rekap bon</p>
                  <p className="text-xs text-zinc-500">
                    {receipts.length} bon, total {formatRupiah(receiptsTotal)}
                  </p>
                </div>
                <SoftBadge tone={receiptsComplete ? "success" : "warning"}>
                  {receiptsComplete ? "Lengkap" : "Kurang"}
                </SoftBadge>
              </div>
              <div className="flex items-center gap-3 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-100 text-zinc-500">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-zinc-900">
                    Bukti transfer kembalian
                  </p>
                  <p className="text-xs text-zinc-500">
                    {returnFiles.length
                      ? returnFiles[0].fileName
                      : "Belum ada bukti yang diunggah"}
                  </p>
                </div>
                <SoftBadge tone={returnFiles.length ? "success" : "warning"}>
                  {returnFiles.length ? "Lengkap" : "Kurang"}
                </SoftBadge>
              </div>
              <div className="flex items-center gap-3 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-100 text-zinc-500">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-zinc-900">Lampiran bon</p>
                  <p className="text-xs text-zinc-500">
                    {receiptFiles.length} file bon
                  </p>
                </div>
                <SoftBadge tone={receiptFiles.length ? "success" : "warning"}>
                  {receiptFiles.length ? "Lengkap" : "Kurang"}
                </SoftBadge>
              </div>
            </div>
          </Card>
        </div>

        <div>
          <Card className="sticky top-20 p-6">
            <CardTitle>Status akhir</CardTitle>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-zinc-500">Status</span>
              <LpjBadge status={detail?.lpj?.status ?? null} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-500">
              {detail?.status === "COMPLETED"
                ? "Pengajuan sudah selesai dan ditutup."
                : detail?.status === "LPJ_SUBMITTED"
                  ? "LPJ menunggu verifikasi dari Bendahara Admin."
                  : detail?.status === "LPJ_REVISION"
                    ? "LPJ dikembalikan. Perbaiki lalu ajukan lagi."
                    : "Setelah diajukan, LPJ masuk antrean verifikasi Bendahara Admin."}
            </p>

            <div className="my-4 h-px bg-zinc-200" />

            <div className="space-y-3">
              <Field label="Catatan">
                <TextArea
                  className="min-h-[64px]"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan untuk verifikator…"
                  disabled={locked}
                />
              </Field>
              <Button
                type="button"
                className="w-full"
                loading={saveLpj.isPending && !addSettlement.isPending}
                disabled={locked || addSettlement.isPending}
                onClick={() => handleSave(true)}
              >
                Ajukan LPJ
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={
                  locked || saveLpj.isPending || addSettlement.isPending
                }
                onClick={() => handleSave(false)}
              >
                Simpan draf
              </Button>
            </div>

            <div className="my-4 h-px bg-zinc-200" />
            <p className="mb-2 text-xs font-medium text-zinc-900">Ceklis LPJ</p>
            <div className="space-y-0.5">
              {EXPENSE_CHECKLIST.map((item) => (
                <CheckRow
                  key={item}
                  checked={!!checks[item]}
                  onChange={(checked) =>
                    setChecks((prev) => ({ ...prev, [item]: checked }))
                  }
                >
                  {item}
                </CheckRow>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
