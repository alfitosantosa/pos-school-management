"use client";

import { exportLpjToPdf } from "@/app/(action)/createPDF/expense/expenseDocuments";
import {
  useDecideExpenseLpj,
  useExpenseRequest,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseDecision } from "@/app/(types)/types/expense-types";
import Loading from "@/components/loading";
import {
  Button,
  Card,
  CardTitle,
  CheckRow,
  DataRow,
  Field,
  Money,
  PageHeader,
  SoftBadge,
  TextArea,
} from "@/components/expense/ui";
import {
  EXPENSE_CHECKLIST,
  EXPENSE_PAGE_ROLES,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import { cn } from "@/lib/utils";
import { FileText } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

const formatShortDate = (value: string) =>
  new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
  });

export default function ExpenseVerificationsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const { data: detail, isLoading } = useExpenseRequest(id);
  const decide = useDecideExpenseLpj();

  const [note, setNote] = React.useState("");
  const [checks, setChecks] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(EXPENSE_CHECKLIST.map((item) => [item, false])),
  );
  const [pendingDecision, setPendingDecision] =
    React.useState<ExpenseDecision | null>(null);

  const canAct = hasExpenseRole(
    userData?.role?.name,
    EXPENSE_PAGE_ROLES.verifikasi,
  );
  const decidable = detail?.status === "LPJ_SUBMITTED";
  const allChecked = EXPENSE_CHECKLIST.every((item) => checks[item]);

  const handleDecision = async (decision: "APPROVED" | "REVISION") => {
    if (decision === "REVISION" && !note.trim())
      return toast.error("Catatan wajib diisi untuk mengembalikan LPJ");
    if (decision === "APPROVED" && !allChecked)
      return toast.error("Centang semua item sebelum menyelesaikan");

    setPendingDecision(decision);
    try {
      await decide.mutateAsync({
        id,
        decision,
        note: note.trim() || undefined,
      });
      toast.success(
        decision === "APPROVED"
          ? "LPJ terverifikasi dan pengajuan selesai"
          : "LPJ dikembalikan dengan catatan",
      );
      router.push("/dashboard/expense/verifications");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan keputusan verifikasi",
      );
    } finally {
      setPendingDecision(null);
    }
  };

  if (isPending || isLoadingUser) return <Loading />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verifikasi & selesaikan"
        description="Cocokkan bon dan kembalian. Kalau sudah pas, satu klik menutup pengajuan."
        actions={
          detail ? (
            <Button variant="outline" onClick={() => exportLpjToPdf(detail)}>
              <FileText className="h-4 w-4" /> Unduh LPJ
            </Button>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          {isLoading || !detail ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              {isLoading ? "Memuat pengajuan…" : "Pengajuan tidak ditemukan."}
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-zinc-50 p-3">
                  <p className="text-xs text-zinc-500">Dana dicairkan</p>
                  <Money
                    value={detail.totals.disbursed}
                    className="mt-1 block text-sm font-semibold text-zinc-900"
                  />
                </div>
                <div className="rounded-lg bg-zinc-50 p-3">
                  <p className="text-xs text-zinc-500">Total bon</p>
                  <Money
                    value={detail.totals.receipts}
                    className="mt-1 block text-sm font-semibold text-zinc-900"
                  />
                </div>
                <div className="rounded-lg bg-zinc-50 p-3">
                  <p className="text-xs text-zinc-500">Kembalian</p>
                  <Money
                    value={detail.totals.change}
                    className="mt-1 block text-sm font-semibold text-zinc-900"
                  />
                </div>
              </div>

              <div className="my-5 h-px bg-zinc-200" />
              <CardTitle>Ceklis verifikasi</CardTitle>
              <div className="mt-3 space-y-0.5">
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

              <div className="my-5 h-px bg-zinc-200" />
              <Field label="Catatan (jika dikembalikan)">
                <TextArea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tulis catatan untuk bendahara…"
                />
              </Field>

              {!canAct ? (
                <div className="mt-5 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600">
                  <SoftBadge tone="warning">Tidak punya akses</SoftBadge>
                  <p className="mt-2">
                    Hanya Admin Keuangan atau Admin yang bisa memverifikasi LPJ.
                  </p>
                </div>
              ) : !decidable ? (
                <div className="mt-5 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600">
                  <SoftBadge tone="warning">Tidak ada LPJ</SoftBadge>
                  <p className="mt-2">
                    LPJ hanya bisa diverifikasi setelah diajukan oleh Bendahara.
                  </p>
                </div>
              ) : (
                <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10"
                    loading={pendingDecision === "REVISION"}
                    disabled={decide.isPending}
                    onClick={() => handleDecision("REVISION")}
                  >
                    Kembalikan dengan catatan
                  </Button>
                  <Button
                    type="button"
                    className="h-10"
                    loading={pendingDecision === "APPROVED"}
                    disabled={decide.isPending}
                    onClick={() => handleDecision("APPROVED")}
                  >
                    Verifikasi & selesaikan
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>

        <Card className="p-6">
          <CardTitle>Riwayat status</CardTitle>
          <div className="mt-4 space-y-5">
            {(detail?.timeline ?? []).length === 0 ? (
              <p className="text-sm text-zinc-500">Belum ada riwayat.</p>
            ) : (
              detail?.timeline.map((entry, index) => (
                <div
                  key={`${entry.label}-${entry.at}-${index}`}
                  className="flex gap-3"
                >
                  <span
                    className={cn(
                      "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                      index === detail.timeline.length - 1
                        ? "bg-zinc-900"
                        : "bg-zinc-300",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-zinc-900">
                      {entry.label}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {formatShortDate(entry.at)} · {entry.by}
                    </p>
                    {entry.note ? (
                      <p className="mt-1 text-xs text-zinc-500">{entry.note}</p>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
