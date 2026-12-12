"use client";

import {
  useCreateExpenseBudget,
  useEndorseExpenseBudget,
  useExpenseBudgets,
  useExpenseCaps,
  useSetExpenseCap,
  useSubmitExpenseBudget,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import Loading from "@/components/loading";
import { Button, Card, CardTitle, Field, Money, PageHeader, SelectInput, SoftBadge, TextArea, TextInput } from "@/components/expense/ui";
import {
  BUDGET_STATUS_LABEL,
  BUDGET_STATUS_STYLE,
  EXPENSE_CATEGORIES,
  EXPENSE_DIRECTOR_ROLES,
  EXPENSE_FINANCE_ADMIN_ROLES,
  EXPENSE_KEPSEK_ROLES,
  EXPENSE_PAGE_ROLES,
  EXPENSE_UNITS,
  categoryLabel,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { useSession } from "@/lib/authClients";
import * as React from "react";
import { toast } from "sonner";

/** Tahun ajaran berjalan: 1 Jul–30 Jun. */
function currentAcademicYear() {
  const now = new Date();
  const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}/${start + 1}`;
}

type BudgetForm = { name: string; description: string; category: string; unit: string; academicYear: string; amount: string };

const EMPTY_FORM: BudgetForm = { name: "", description: "", category: EXPENSE_CATEGORIES[0], unit: "", academicYear: currentAcademicYear(), amount: "" };

export default function BudgetPage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(session?.user?.id as string);
  const role = userData?.role?.name;
  const ownUnit = userData?.major?.name ?? "";

  const budgets = useExpenseBudgets({});
  const create = useCreateExpenseBudget();
  const submit = useSubmitExpenseBudget();
  const endorse = useEndorseExpenseBudget();
  const caps = useExpenseCaps();
  const setCap = useSetExpenseCap();
  const [capUnit, setCapUnit] = React.useState<string>(EXPENSE_UNITS[0]);
  const [capAmount, setCapAmount] = React.useState("");

  const [form, setForm] = React.useState<BudgetForm>(EMPTY_FORM);
  const [showForm, setShowForm] = React.useState(false);

  React.useEffect(() => {
    if (ownUnit) setForm((prev) => ({ ...prev, unit: prev.unit || ownUnit }));
  }, [ownUnit]);

  const canOpen = hasExpenseRole(role, [...EXPENSE_PAGE_ROLES.anggaran]);
  const canSubmit = hasExpenseRole(role, [...EXPENSE_KEPSEK_ROLES, ...EXPENSE_FINANCE_ADMIN_ROLES]);
  const canEndorse = hasExpenseRole(role, [...EXPENSE_DIRECTOR_ROLES]);

  if (isPending || isLoadingUser) return <Loading />;
  if (!canOpen) {
    return (
      <Card className="p-5">
        <CardTitle>Akses ditolak</CardTitle>
        <p className="mt-2 text-sm text-zinc-500">Halaman anggaran hanya untuk Bendahara Pengeluaran, Kepala Sekolah, Admin Keuangan, Direktur, dan Admin.</p>
      </Card>
    );
  }

  const handleCreate = async () => {
    try {
      await create.mutateAsync({ ...form, amount: parseRupiahInput(form.amount) });
      setForm({ ...EMPTY_FORM, unit: ownUnit, academicYear: form.academicYear });
      setShowForm(false);
      toast.success("Akun anggaran disimpan");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast.success(message);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const rows = budgets.data ?? [];
  const hasRowActions = rows.some(
    (account) => (account.status === "DISUSUN" && !account.submittedAt && canSubmit) || (account.status === "DISUSUN" && account.submittedAt && canEndorse)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Anggaran"
        description="Akun anggaran per unit per tahun ajaran. Diajukan setelah disahkan Direktur."
        actions={
          <Button onClick={() => setShowForm((value) => !value)} variant="outline">
            {showForm ? "Tutup" : "Akun baru"}
          </Button>
        }
      />

      {showForm ? (
        <Card className="p-5">
          <CardTitle>Akun anggaran baru</CardTitle>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Nama akun">
              <TextInput value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Contoh: Kegiatan belajar mengajar" />
            </Field>
            <Field label="Kategori">
              <SelectInput value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {EXPENSE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabel(category)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Unit">
              <SelectInput value={form.unit || ownUnit} onChange={(event) => setForm({ ...form, unit: event.target.value })} disabled={Boolean(ownUnit)}>
                {EXPENSE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Tahun ajaran">
              <TextInput value={form.academicYear} onChange={(event) => setForm({ ...form, academicYear: event.target.value })} placeholder="2025/2026" />
            </Field>
            <Field label="Nominal" hint={formatRupiah(parseRupiahInput(form.amount))}>
              <TextInput value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} inputMode="numeric" placeholder="0" />
            </Field>
            <Field label="Deskripsi">
              <TextArea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Rencana penggunaan anggaran" />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button loading={create.isPending} onClick={handleCreate}>
              Simpan akun
            </Button>
          </div>
        </Card>
      ) : null}

      {canEndorse ? (
        <Card className="p-5">
          <CardTitle>Plafon per unit</CardTitle>
          <p className="mt-1 text-sm text-zinc-500">Total akun unit per tahun ajaran tidak boleh melebihi plafon (R08, mode blokir).</p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Field label="Unit">
                <SelectInput value={capUnit} onChange={(event) => setCapUnit(event.target.value)}>
                  {EXPENSE_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </div>
            <div className="w-44">
              <Field label="Tahun ajaran">
                <TextInput value={form.academicYear} onChange={(event) => setForm({ ...form, academicYear: event.target.value })} />
              </Field>
            </div>
            <div className="w-44">
              <Field label="Plafon" hint={formatRupiah(parseRupiahInput(capAmount))}>
                <TextInput value={capAmount} onChange={(event) => setCapAmount(event.target.value)} inputMode="numeric" placeholder="0" />
              </Field>
            </div>
            <Button
              variant="outline"
              loading={setCap.isPending}
              onClick={() =>
                run(() => setCap.mutateAsync({ unit: capUnit, academicYear: form.academicYear, amount: parseRupiahInput(capAmount) }), "Plafon disimpan")
              }
            >
              Simpan plafon
            </Button>
          </div>
          {caps.data?.length ? (
            <p className="mt-3 text-xs text-zinc-500">
              {caps.data.map((cap) => `${cap.unit} ${cap.academicYear}: ${formatRupiah(cap.amount)}`).join(" · ")}
            </p>
          ) : null}
        </Card>
      ) : null}

      <Card className="p-5">
        <CardTitle>{budgets.data?.length ?? 0} akun anggaran</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1040px] text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="pb-2.5 pr-4 whitespace-nowrap font-medium">Akun</th>
                <th className="pb-2.5 pr-4 whitespace-nowrap font-medium">Unit · Tahun</th>
                <th className="pb-2.5 pr-4 whitespace-nowrap text-right font-medium">Anggaran</th>
                <th className="pb-2.5 pr-4 whitespace-nowrap text-right font-medium">Ajuan</th>
                <th className="pb-2.5 pr-4 whitespace-nowrap text-right font-medium">Sisa</th>
                <th className="pb-2.5 pr-4 whitespace-nowrap font-medium">Status</th>
                {hasRowActions ? <th className="pb-2.5 whitespace-nowrap text-right font-medium">Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((account) => (
                <tr key={account.id} className="border-b border-zinc-100 align-top last:border-0 hover:bg-zinc-50/60">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-zinc-900">{account.name}</p>
                    <p className="text-xs text-zinc-500">{categoryLabel(account.category)}</p>
                  </td>
                  <td className="py-3 pr-4 text-zinc-600">
                    {account.unit}
                    <span className="block text-xs text-zinc-400">{account.academicYear}</span>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap text-right">
                    <Money value={account.amount} />
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap text-right">
                    <Money value={account.requested} />
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap text-right">
                    <Money value={account.remaining} />
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    {account.status === "DISUSUN" && account.submittedAt ? (
                      <SoftBadge tone="warning">Menunggu Direktur</SoftBadge>
                    ) : (
                      <span className={`inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium ${BUDGET_STATUS_STYLE[account.status]}`}>
                        {BUDGET_STATUS_LABEL[account.status]}
                      </span>
                    )}
                    {account.reviewNote ? <p className="mt-1 max-w-[220px] whitespace-normal text-xs text-zinc-500">{account.reviewNote}</p> : null}
                  </td>
                  {hasRowActions ? (
                  <td className="py-3 pr-4 text-right">
                    <div className="flex flex-col items-end gap-1">
                      {account.status === "DISUSUN" && canSubmit && !account.submittedAt ? (
                        <Button variant="outline" loading={submit.isPending} onClick={() => run(() => submit.mutateAsync(account.id), "Anggaran diteruskan ke Direktur")}>
                          Teruskan
                        </Button>
                      ) : null}
                      {account.status === "DISUSUN" && account.submittedAt && canEndorse ? (
                        <>
                          <Button loading={endorse.isPending} onClick={() => run(() => endorse.mutateAsync({ id: account.id, decision: "ENDORSE" }), "Anggaran disahkan")}>
                            Sahkan
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              const note = window.prompt("Catatan pengembalian");
                              if (note) run(() => endorse.mutateAsync({ id: account.id, decision: "RETURN", note }), "Anggaran dikembalikan");
                            }}
                          >
                            Kembalikan
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 ? <p className="py-8 text-center text-sm text-zinc-500">Belum ada akun anggaran.</p> : null}
        </div>
      </Card>
    </div>
  );
}
