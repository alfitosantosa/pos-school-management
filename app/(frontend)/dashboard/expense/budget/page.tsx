"use client";

import {
  useCreateExpenseBudget,
  useDeleteExpenseBudget,
  useEndorseExpenseBudget,
  useExpenseBudgets,
  useExpenseCaps,
  useSetExpenseCap,
  useSubmitExpenseBudget,
  useUpdateExpenseBudget,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetMajors } from "@/app/(hooks)/hooks/Majors/useMajors";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import Loading from "@/components/loading";
import { Button, Card, CardTitle, Field, Money, PageHeader, SelectInput, SoftBadge, TextArea, TextInput } from "@/components/expense/ui";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  BUDGET_STATUS_LABEL,
  BUDGET_STATUS_STYLE,
  EXPENSE_CATEGORIES,
  EXPENSE_DIRECTOR_ROLES,
  EXPENSE_FINANCE_ADMIN_ROLES,
  EXPENSE_KEPSEK_ROLES,
  EXPENSE_PAGE_ROLES,
  categoryLabel,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { useSession } from "@/lib/authClients";
import * as React from "react";
import { MoreHorizontal } from "lucide-react";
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
  const update = useUpdateExpenseBudget();
  const remove = useDeleteExpenseBudget();
  const caps = useExpenseCaps();
  const { data: majors } = useGetMajors();
  const setCap = useSetExpenseCap();
  const [capUnit, setCapUnit] = React.useState<string>("");
  const [capAmount, setCapAmount] = React.useState("");

  const [form, setForm] = React.useState<BudgetForm>(EMPTY_FORM);
  const [showForm, setShowForm] = React.useState(false);
  const [editing, setEditing] = React.useState<(BudgetForm & { id: string }) | null>(null);
  const [confirming, setConfirming] = React.useState<{ id: string; name: string; unit: string; academicYear: string; amount: string } | null>(null);

  const unitOptions = React.useMemo(() => {
    const fromMajors = (majors ?? []).filter((major) => major.isActive).map((major) => major.name);
    const legacy = (budgets.data ?? []).map((account) => account.unit).filter((unit) => !fromMajors.includes(unit));
    return [...fromMajors, ...new Set(legacy)];
  }, [majors, budgets.data]);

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
  const showActions = hasRowActions || rows.some((account) => account.status === "DISUSUN");

  const handleEdit = async () => {
    if (!editing) return;
    try {
      await update.mutateAsync({
        id: editing.id,
        name: editing.name,
        description: editing.description,
        category: editing.category,
        unit: editing.unit,
        academicYear: editing.academicYear,
        amount: parseRupiahInput(editing.amount),
      });
      setEditing(null);
      toast.success("Akun anggaran diperbarui");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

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
                {unitOptions.map((unit) => (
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
                <SelectInput value={capUnit || unitOptions[0] || ""} onChange={(event) => setCapUnit(event.target.value)}>
                  {unitOptions.map((unit) => (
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
        <div className="mt-4">
          <Table>
            <TableHeader>
              <TableRow className="text-[11px] uppercase tracking-wide text-zinc-500 hover:bg-transparent">
                <TableHead className="h-9 whitespace-nowrap">Akun</TableHead>
                <TableHead className="h-9 whitespace-nowrap">Unit · Tahun</TableHead>
                <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">Anggaran</TableHead>
                <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">Ajuan</TableHead>
                <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">Sisa</TableHead>
                <TableHead className="h-9 whitespace-nowrap pl-6">Status</TableHead>
                {showActions ? <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">Aksi</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((account) => (
                <TableRow key={account.id} className="align-top">
                  <TableCell className="py-3">
                    <p className="font-medium text-zinc-900">{account.name}</p>
                    <p className="text-xs text-zinc-500">{categoryLabel(account.category)}</p>
                  </TableCell>
                  <TableCell className="py-3 whitespace-nowrap text-zinc-600">
                    {account.unit}
                    <span className="block text-xs text-zinc-400">{account.academicYear}</span>
                  </TableCell>
                  <TableCell className="py-3 whitespace-nowrap text-right"><Money value={account.amount} /></TableCell>
                  <TableCell className="py-3 whitespace-nowrap text-right"><Money value={account.requested} /></TableCell>
                  <TableCell className="py-3 whitespace-nowrap text-right"><Money value={account.remaining} /></TableCell>
                  <TableCell className="py-3 pl-6 whitespace-nowrap">
                    {account.status === "DISUSUN" && account.submittedAt ? (
                      <SoftBadge tone="warning">Menunggu Direktur</SoftBadge>
                    ) : (
                      <span className={`inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium ${BUDGET_STATUS_STYLE[account.status]}`}>
                        {BUDGET_STATUS_LABEL[account.status]}
                      </span>
                    )}
                    {account.reviewNote ? <p className="mt-1 max-w-[220px] whitespace-normal text-xs text-zinc-500">{account.reviewNote}</p> : null}
                  </TableCell>
                  {showActions ? (
                    <TableCell className="py-3 text-right">
                      <div className="flex flex-col items-end gap-1">
                        {account.status === "DISUSUN" && canSubmit && !account.submittedAt ? (
                          <Button
                            variant="outline"
                            onClick={() => setConfirming({ id: account.id, name: account.name, unit: account.unit, academicYear: account.academicYear, amount: account.amount })}
                          >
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
                        {account.status === "DISUSUN" ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" aria-label={`Aksi ${account.name}`}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() =>
                                  setEditing({
                                    id: account.id,
                                    name: account.name,
                                    description: account.description ?? "",
                                    category: account.category,
                                    unit: account.unit,
                                    academicYear: account.academicYear,
                                    amount: String(account.amount),
                                  })
                                }
                              >
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                disabled={Boolean(account.submittedAt)}
                                onClick={() => {
                                  if (!window.confirm(`Hapus akun "${account.name}"?`)) return;
                                  void run(() => remove.mutateAsync(account.id), "Anggaran dihapus");
                                }}
                              >
                                Hapus
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {rows.length === 0 ? <p className="py-8 text-center text-sm text-zinc-500">Belum ada akun anggaran.</p> : null}
        </div>
      </Card>

      <Dialog open={Boolean(confirming)} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Teruskan ke Direktur?</DialogTitle>
          </DialogHeader>
          {confirming ? (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">Periksa ringkasan akun ini sebelum diteruskan. Setelah diteruskan, akun menunggu pengesahan Direktur.</p>
              <dl className="divide-y divide-border rounded-lg border border-border">
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Akun</dt>
                  <dd className="text-right font-medium text-foreground">{confirming.name}</dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Unit</dt>
                  <dd className="text-right text-foreground">{confirming.unit}</dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Tahun ajaran</dt>
                  <dd className="text-right text-foreground">{confirming.academicYear}</dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Nominal</dt>
                  <dd className="text-right font-semibold tabular-nums text-foreground">{formatRupiah(Number(confirming.amount))}</dd>
                </div>
              </dl>
              <p className="text-xs text-muted-foreground">Direktur dapat mengesahkan atau mengembalikan akun ini dengan catatan.</p>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)}>
              Batal
            </Button>
            <Button
              loading={submit.isPending}
              onClick={() => {
                if (!confirming) return;
                void run(() => submit.mutateAsync(confirming.id), "Anggaran diteruskan ke Direktur").then(() => setConfirming(null));
              }}
            >
              Teruskan ke Direktur
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit akun anggaran</DialogTitle>
          </DialogHeader>
          {editing ? (
            <div className="grid gap-4">
              <Field label="Nama akun">
                <TextInput value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Kategori">
                  <SelectInput value={editing.category} onChange={(event) => setEditing({ ...editing, category: event.target.value })}>
                    {EXPENSE_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {categoryLabel(category)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Unit">
                  <TextInput value={editing.unit} disabled />
                </Field>
                <Field label="Tahun ajaran">
                  <TextInput value={editing.academicYear} onChange={(event) => setEditing({ ...editing, academicYear: event.target.value })} />
                </Field>
                <Field label="Nominal" hint={formatRupiah(parseRupiahInput(editing.amount))}>
                  <TextInput value={editing.amount} inputMode="numeric" onChange={(event) => setEditing({ ...editing, amount: event.target.value })} />
                </Field>
              </div>
              <Field label="Deskripsi">
                <TextArea value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} />
              </Field>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Batal
            </Button>
            <Button loading={update.isPending} onClick={handleEdit}>
              Simpan perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
