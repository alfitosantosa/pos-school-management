"use client";

import {
  useDecideExpenseRequest,
  useExpenseRequest,
  useExpenseRequests,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseDecision } from "@/app/(types)/types/expense-types";
import Loading from "@/components/loading";
import {
  Button,
  Card,
  CardTitle,
  Field,
  Money,
  PageHeader,
  SectionEmpty,
  SoftBadge,
  StatusBadge,
  TextArea,
} from "@/components/expense/ui";
import { formatRupiah } from "@/lib/expense/money";
import {
  EXPENSE_DIRECTOR_ROLES,
  EXPENSE_APPROVER_ROLES,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import { cn } from "@/lib/utils";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";

export default function ApprovalDecisionPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const { data: detail, isLoading } = useExpenseRequest(id);
  const [queuePage, setQueuePage] = React.useState(1);
  const queue = useExpenseRequests({
    status: "SUBMITTED",
    limit: 20,
    page: queuePage,
  });
  const decide = useDecideExpenseRequest();

  const [note, setNote] = React.useState("");
  const [pendingDecision, setPendingDecision] =
    React.useState<ExpenseDecision | null>(null);

  React.useEffect(() => {
    setNote("");
  }, [id]);

  const canView = hasExpenseRole(userData?.role?.name, EXPENSE_APPROVER_ROLES);
  const canAct = hasExpenseRole(userData?.role?.name, EXPENSE_DIRECTOR_ROLES);

  const handleDecision = async (decision: ExpenseDecision) => {
    if (decision !== "APPROVED" && !note.trim()) {
      return toast.error(
        decision === "REJECTED"
          ? "Alasan penolakan wajib diisi"
          : "Catatan revisi wajib diisi",
      );
    }
    setPendingDecision(decision);
    try {
      await decide.mutateAsync({
        id,
        decision,
        note: note.trim() || undefined,
      });
      toast.success(
        decision === "APPROVED"
          ? "Pengajuan disetujui"
          : decision === "REJECTED"
            ? "Pengajuan ditolak"
            : "Pengajuan dikembalikan untuk revisi",
      );
      router.push("/dashboard/expense/approvals");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menyimpan keputusan",
      );
    } finally {
      setPendingDecision(null);
    }
  };

  if (isPending || isLoadingUser) return <Loading />;

  const rows = queue.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Keputusan persetujuan"
        description="Tinjau detail pengajuan, lalu setujui, minta revisi, atau tolak dengan alasan."
      />

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Card>
          <div className="p-6 pb-3">
            <CardTitle>Antrean persetujuan</CardTitle>
            <p className="mt-1.5 text-xs text-zinc-500">
              {queue.data?.pagination.total ?? 0} pengajuan menunggu
            </p>
          </div>
          <div className="border-t border-zinc-200 p-4">
            {queue.isLoading ? (
              <p className="px-2 py-4 text-sm text-zinc-500">Memuat antrean…</p>
            ) : rows.length === 0 ? (
              <SectionEmpty
                title="Antrean kosong"
                description="Semua pengajuan sudah diputuskan."
              />
            ) : (
              <div className="space-y-1">
                {rows.map((row) => {
                  const active = row.id === id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() =>
                        router.push(`/dashboard/expense/approvals/${row.id}`)
                      }
                      className={cn(
                        "w-full rounded-lg px-3 py-3 text-left transition",
                        active ? "bg-zinc-100" : "hover:bg-zinc-50",
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[13px] font-medium text-zinc-900">
                          {row.number}
                        </span>
                        <StatusBadge status={row.status} />
                      </div>
                      <p className="mt-1.5 truncate text-sm text-zinc-900">
                        {row.name}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {row.treasurerName} · {formatRupiah(row.totalRequested)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
            {(queue.data?.pagination.pages ?? 1) > 1 ? (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs text-zinc-500">
                <button
                  type="button"
                  className="rounded-md border border-zinc-200 px-3 py-2 disabled:opacity-40"
                  disabled={queuePage <= 1}
                  onClick={() => setQueuePage((page) => Math.max(1, page - 1))}
                >
                  Sebelumnya
                </button>
                <span>
                  {queuePage} / {queue.data?.pagination.pages}
                </span>
                <button
                  type="button"
                  className="rounded-md border border-zinc-200 px-3 py-2 disabled:opacity-40"
                  disabled={queuePage >= (queue.data?.pagination.pages ?? 1)}
                  onClick={() => setQueuePage((page) => page + 1)}
                >
                  Berikutnya
                </button>
              </div>
            ) : null}
          </div>
        </Card>

        <Card className="p-6">
          {isLoading || !detail ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              {isLoading ? "Memuat pengajuan…" : "Pengajuan tidak ditemukan."}
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500">{detail.number}</p>
                  <h2 className="mt-1 text-[20px] font-semibold leading-tight text-zinc-950">
                    {detail.name}
                  </h2>
                  <p className="mt-2 text-xs text-zinc-500">
                    Diajukan oleh {detail.treasurerName} ·{" "}
                    {formatDate(detail.createdAt)}
                  </p>
                </div>
                <StatusBadge status={detail.status} />
              </div>

              <div className="my-5 h-px bg-zinc-200" />

              <div className="hidden grid-cols-[minmax(0,1fr)_72px_150px] gap-3 px-1 pb-2 text-xs text-zinc-500 sm:grid">
                <span>Item</span>
                <span>Jumlah</span>
                <span className="text-right">Subtotal</span>
              </div>
              <div className="divide-y divide-zinc-100">
                {detail.items.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_72px_150px]"
                  >
                    <span className="col-span-2 truncate text-sm text-zinc-900 sm:col-span-1">
                      {item.name}
                    </span>
                    <span className="text-xs text-zinc-500 sm:text-sm sm:text-zinc-900 tabular-nums">
                      Qty: {item.qty}
                    </span>
                    <Money
                      value={item.subtotal}
                      className="text-right text-sm text-zinc-900"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-zinc-200 pt-4 text-sm">
                <span className="text-zinc-500">Total diajukan</span>
                <Money
                  value={detail.totalRequested}
                  className="text-[15px] font-semibold text-zinc-950"
                />
              </div>

              <div className="my-5 h-px bg-zinc-200" />

              {canAct && detail.status === "SUBMITTED" ? (
                <>
                  <Field label="Catatan untuk pemohon">
                    <TextArea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Tulis alasan saat menolak atau minta revisi…"
                    />
                  </Field>
                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="danger"
                      loading={pendingDecision === "REJECTED"}
                      disabled={decide.isPending}
                      onClick={() => handleDecision("REJECTED")}
                    >
                      Tolak
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      loading={pendingDecision === "REVISION"}
                      disabled={decide.isPending}
                      onClick={() => handleDecision("REVISION")}
                    >
                      Minta revisi
                    </Button>
                    <Button
                      type="button"
                      loading={pendingDecision === "APPROVED"}
                      disabled={decide.isPending}
                      onClick={() => handleDecision("APPROVED")}
                    >
                      Setujui
                    </Button>
                  </div>
                </>
              ) : (
                <div className="rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600">
                  <SoftBadge tone="warning">
                    {canView ? "Sudah diputuskan" : "Tidak punya akses"}
                  </SoftBadge>
                  <p className="mt-2">
                    {canView
                      ? "Pengajuan ini sudah tidak menunggu keputusan."
                      : "Hanya Direktur yang bisa memutuskan pengajuan."}
                  </p>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
