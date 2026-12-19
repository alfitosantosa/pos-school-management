"use client";

import {
  useCancelExpenseRequest,
  useExpenseRequest,
  useSubmitExpenseRequest,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import {
  AttachmentList,
  Button,
  Card,
  CardTitle,
  DataRow,
  Money,
  PageHeader,
  SectionEmpty,
  StatusBadge,
} from "@/components/expense/ui";
import { PromptDialog } from "@/components/expense/PromptDialog";
import {
  EXPENSE_APPROVER_ROLES,
  EXPENSE_DIRECTOR_ROLES,
  EXPENSE_FINANCE_ADMIN_ROLES,
  EXPENSE_KEPSEK_ROLES,
  EXPENSE_PAGE_ROLES,
  EXPENSE_TREASURER_ROLES,
  categoryLabel,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();
  const { data: session } = useSession();
  const { data: userData } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const { data: detail, isLoading, isError } = useExpenseRequest(id);
  const submit = useSubmitExpenseRequest();
  const cancel = useCancelExpenseRequest();
  const [cancelOpen, setCancelOpen] = React.useState(false);

  const role = userData?.role?.name;
  const isTreasurer = hasExpenseRole(role, EXPENSE_TREASURER_ROLES);
  const isApprover = hasExpenseRole(role, EXPENSE_APPROVER_ROLES);

  const actions = React.useMemo(() => {
    if (!detail) return [];
    const list: { label: string; href?: string; action?: () => void }[] = [];
    if (
      ["DRAFT", "NEED_REVISION", "REJECTED"].includes(detail.status) &&
      hasExpenseRole(role, EXPENSE_KEPSEK_ROLES)
    ) {
      list.push({
        label: "Teruskan ke Direktur",
        action: () =>
          submit.mutateAsync(detail.id).then(
            () => toast.success("Pengajuan diteruskan ke Direktur"),
            (error: Error) => toast.error(error.message),
          ),
      });
    }
    const isDirector = hasExpenseRole(role, EXPENSE_DIRECTOR_ROLES);
    const isFinanceAdmin = hasExpenseRole(role, EXPENSE_FINANCE_ADMIN_ROLES);
    const isKepsek = hasExpenseRole(role, EXPENSE_KEPSEK_ROLES);
    const canVerify = hasExpenseRole(role, EXPENSE_PAGE_ROLES.verifikasi);
    if (detail.status === "SUBMITTED" && isApprover)
      list.push({
        label: "Buka persetujuan",
        href: `/dashboard/expense/approvals/${detail.id}`,
      });
    if (detail.status === "APPROVED" && isFinanceAdmin)
      list.push({
        label: "Catat pencairan",
        href: `/dashboard/expense/disbursements/${detail.id}`,
      });
    if (
      (detail.status === "DISBURSED" || detail.status === "IN_USE") &&
      isTreasurer
    )
      list.push({
        label: "Catat bon & nota",
        href: `/dashboard/expense/receipts/${detail.id}`,
      });
    if (
      (detail.status === "IN_USE" || detail.status === "LPJ_REVISION") &&
      isTreasurer
    )
      list.push({
        label: "Siapkan LPJ",
        href: `/dashboard/expense/lpj/${detail.id}`,
      });
    if (detail.status === "LPJ_SUBMITTED" && canVerify)
      list.push({
        label: "Verifikasi LPJ",
        href: `/dashboard/expense/verifications/${detail.id}`,
      });
    const ownerCancelable =
      ["DRAFT", "NEED_REVISION", "REJECTED"].includes(detail.status) &&
      (isTreasurer || isKepsek);
    const directorCancelable =
      ["SUBMITTED", "APPROVED"].includes(detail.status) && isDirector;
    const canCancel =
      detail.disbursements.length === 0 &&
      (ownerCancelable || directorCancelable);
    if (canCancel) {
      list.push({
        label: "Batalkan pengajuan",
        action: () => setCancelOpen(true),
      });
    }
    return list;
  }, [detail, isApprover, isTreasurer, role, submit]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-2/3 animate-pulse rounded-xl bg-zinc-100" />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
          <div className="h-96 animate-pulse rounded-xl bg-zinc-100" />
          <div className="h-72 animate-pulse rounded-xl bg-zinc-100" />
        </div>
      </div>
    );
  }

  if (isError || !detail) {
    return (
      <SectionEmpty
        title="Pengajuan tidak ditemukan"
        description="Data mungkin sudah dihapus atau tautannya tidak valid."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={detail.name}
        description={`${detail.number} · ${detail.unit}`}
        actions={<StatusBadge status={detail.status} />}
      />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Card className="p-6">
            <CardTitle>Detail pengajuan</CardTitle>
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <p className="text-[12px] text-zinc-500">Bendahara</p>
                <p className="mt-1 text-zinc-900">{detail.treasurerName}</p>
              </div>
              <div>
                <p className="text-[12px] text-zinc-500">Unit / sekolah</p>
                <p className="mt-1 text-zinc-900">{detail.unit}</p>
              </div>
              <div>
                <p className="text-[12px] text-zinc-500">Kategori</p>
                <p className="mt-1 text-zinc-900">
                  {categoryLabel(detail.category)}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-zinc-500">Tanggal dibutuhkan</p>
                <p className="mt-1 text-zinc-900">
                  {dateFmt.format(new Date(detail.neededDate))}
                </p>
              </div>
            </div>

            <div className="my-5 border-t border-zinc-200" />

            <CardTitle>Rincian item</CardTitle>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-[12px] text-zinc-500">
                  <th className="py-2 font-medium">Item</th>
                  <th className="py-2 text-center font-medium">Jumlah</th>
                  <th className="py-2 text-right font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-zinc-100 last:border-0"
                  >
                    <td className="py-2.5 text-zinc-900">{item.name}</td>
                    <td className="py-2.5 text-center text-zinc-700">
                      {item.qty}
                    </td>
                    <td className="py-2.5 text-right">
                      <Money value={item.subtotal} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td
                    className="pt-3 text-[13px] font-medium text-zinc-900"
                    colSpan={2}
                  >
                    Total
                  </td>
                  <td className="pt-3 text-right text-[15px] font-semibold text-zinc-950">
                    <Money value={detail.totalRequested} />
                  </td>
                </tr>
              </tfoot>
            </table>

            {detail.purpose ? (
              <>
                <div className="my-5 border-t border-zinc-200" />
                <CardTitle>Tujuan</CardTitle>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600">
                  {detail.purpose}
                </p>
              </>
            ) : null}

            <div className="my-5 border-t border-zinc-200" />
            <CardTitle>Lampiran</CardTitle>
            <div className="mt-3">
              {detail.attachments.length === 0 ? (
                <p className="text-sm text-zinc-500">Belum ada lampiran.</p>
              ) : (
                <AttachmentList attachments={detail.attachments} />
              )}
            </div>
          </Card>

          <Card className="p-6">
            <CardTitle>Riwayat</CardTitle>
            <ol className="mt-4 space-y-4">
              {detail.timeline.map((entry, index) => (
                <li key={`${entry.label}-${index}`} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-zinc-300" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-zinc-900">
                      {entry.label}
                    </p>
                    <p className="text-[12px] text-zinc-500">
                      {dateTimeFmt.format(new Date(entry.at))} · {entry.by}
                    </p>
                    {entry.note ? (
                      <p className="mt-1 text-[13px] text-zinc-600">
                        {entry.note}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <Card className="p-6">
          <CardTitle>Ringkasan</CardTitle>
          <div className="mt-3 divide-y divide-zinc-100">
            <DataRow
              label="Diajukan"
              value={<Money value={detail.totals.requested} />}
            />
            <DataRow
              label="Disetujui"
              value={<Money value={detail.totals.approved} />}
            />
            <DataRow
              label="Dicairkan"
              value={<Money value={detail.totals.disbursed} />}
            />
            <DataRow
              label="Terpakai"
              value={<Money value={detail.totals.receipts} />}
            />
            <DataRow
              label="Kembalian"
              value={<Money value={detail.totals.change} />}
            />
            <DataRow
              label="Sisa"
              strong
              value={<Money value={detail.totals.remaining} />}
            />
          </div>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-[13px] text-zinc-500">Status</span>
            <StatusBadge status={detail.status} />
          </div>
          {actions.length > 0 ? (
            <div className="mt-5 space-y-2">
              {actions.map((action) => (
                <Button
                  key={action.label}
                  className="w-full"
                  onClick={() =>
                    action.action
                      ? action.action()
                      : action.href
                        ? router.push(action.href)
                        : undefined
                  }
                >
                  {action.label}
                </Button>
              ))}
            </div>
          ) : null}
        </Card>
      </div>

      <PromptDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Batalkan pengajuan"
        description="Pengajuan yang dibatalkan tidak bisa dilanjutkan."
        label="Alasan pembatalan"
        placeholder="Tuliskan alasan pembatalan"
        required
        confirmLabel="Batalkan pengajuan"
        destructive
        loading={cancel.isPending}
        onConfirm={async (reason) => {
          if (!detail) return;
          try {
            await cancel.mutateAsync({ id: detail.id, reason });
            toast.success("Pengajuan dibatalkan");
            setCancelOpen(false);
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "Gagal membatalkan pengajuan",
            );
          }
        }}
      />
    </div>
  );
}
