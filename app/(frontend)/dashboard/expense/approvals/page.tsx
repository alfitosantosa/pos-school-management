"use client";

import {
  useEndorseExpenseBudget,
  useExpenseBudgets,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import { ExpenseList } from "@/components/expense/ExpenseList";
import { Button, Card, CardTitle, Money } from "@/components/expense/ui";
import { PromptDialog } from "@/components/expense/PromptDialog";
import {
  EXPENSE_DIRECTOR_ROLES,
  EXPENSE_PAGE_ROLES,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { useSession } from "@/lib/authClients";
import * as React from "react";
import { toast } from "sonner";

export default function ApprovalsPage() {
  const { data: session } = useSession();
  const { data: userData } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const role = userData?.role?.name;
  const canEndorse = hasExpenseRole(role, [...EXPENSE_DIRECTOR_ROLES]);

  const budgets = useExpenseBudgets({ status: "DISUSUN" });
  const endorse = useEndorseExpenseBudget();
  const pendingBudgets =
    budgets.data?.filter((account) => account.submittedAt) ?? [];
  const [returning, setReturning] = React.useState<{
    id: string;
    name: string;
  } | null>(null);

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast.success(message);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <ExpenseList
        title="Persetujuan"
        description="Tinjau pengajuan yang menunggu keputusan Direktur."
        statuses="SUBMITTED"
        basePath="/dashboard/expense/approvals"
        emptyText="Tidak ada pengajuan yang menunggu persetujuan"
        roles={EXPENSE_PAGE_ROLES.persetujuan}
      />

      {canEndorse && pendingBudgets.length ? (
        <Card className="p-5">
          <CardTitle>Anggaran menunggu pengesahan</CardTitle>
          <div className="mt-4 divide-y divide-zinc-100">
            {pendingBudgets.map((account) => (
              <div
                key={account.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-zinc-900">{account.name}</p>
                  <p className="text-xs text-zinc-500">
                    {account.unit} · {account.academicYear} · disubmit{" "}
                    {account.submittedByName}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Money value={account.amount} />
                  <Button
                    loading={endorse.isPending}
                    onClick={() =>
                      run(
                        () =>
                          endorse.mutateAsync({
                            id: account.id,
                            decision: "ENDORSE",
                          }),
                        "Anggaran disahkan",
                      )
                    }
                  >
                    Sahkan
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setReturning({ id: account.id, name: account.name })
                    }
                  >
                    Kembalikan
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <PromptDialog
        open={Boolean(returning)}
        onOpenChange={(open) => !open && setReturning(null)}
        title="Kembalikan anggaran"
        description={
          returning
            ? `Berikan catatan pengembalian untuk "${returning.name}".`
            : undefined
        }
        label="Catatan pengembalian"
        placeholder="Contoh: rincian item belum lengkap"
        required
        confirmLabel="Kembalikan"
        destructive
        loading={endorse.isPending}
        onConfirm={async (note) => {
          if (!returning) return;
          try {
            await endorse.mutateAsync({
              id: returning.id,
              decision: "RETURN",
              note,
            });
            toast.success("Anggaran dikembalikan");
            setReturning(null);
          } catch (error) {
            toast.error((error as Error).message);
          }
        }}
      />
    </div>
  );
}
