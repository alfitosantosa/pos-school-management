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
import { useGetAcademicYears } from "@/app/(hooks)/hooks/AcademicYears/useAcademicYear";
import { useGetMajors } from "@/app/(hooks)/hooks/Majors/useMajors";
import { useGetUsers } from "@/app/(hooks)/hooks/Users/useUsers";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import Loading from "@/components/loading";
import {
  Button,
  Card,
  CardTitle,
  Field,
  Money,
  PageHeader,
  SelectInput,
  SoftBadge,
  TextArea,
  TextInput,
} from "@/components/expense/ui";
import { PromptDialog } from "@/components/expense/PromptDialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/authClients";
import * as React from "react";
import {
  Check,
  ChevronDown,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

/** Tahun ajaran berjalan: 1 Jul–30 Jun. */
function currentAcademicYear() {
  const now = new Date();
  const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}/${start + 1}`;
}

type BudgetItemRow = {
  key: number;
  name: string;
  qty: string;
  unitPrice: string;
};
type BudgetForm = {
  name: string;
  description: string;
  category: string;
  unit: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  pjUserId: string;
  items: BudgetItemRow[];
};

const newItemRow = (key: number): BudgetItemRow => ({
  key,
  name: "",
  qty: "1",
  unitPrice: "",
});

const PJ_EXCLUDED_ROLES = [
  "student",
  "parent",
  "murid",
  "siswa",
  "orang tua",
  "orangtua",
];

const EMPTY_FORM: BudgetForm = {
  name: "",
  description: "",
  category: EXPENSE_CATEGORIES[0],
  unit: "",
  academicYear: currentAcademicYear(),
  startDate: "",
  endDate: "",
  pjUserId: "",
  items: [newItemRow(1)],
};

const toDateInput = (value: string | null) => (value ? value.slice(0, 10) : "");

const itemTotal = (items: BudgetItemRow[]) =>
  items.reduce(
    (sum, item) =>
      sum + Number(item.qty || 0) * parseRupiahInput(item.unitPrice),
    0,
  );

const toItemPayload = (items: BudgetItemRow[]) =>
  items
    .map((item) => ({
      name: item.name.trim(),
      qty: Number(item.qty || 0),
      unitPrice: parseRupiahInput(item.unitPrice),
    }))
    .filter((item) => item.name || item.unitPrice > 0);

export default function BudgetPage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const role = userData?.role?.name;
  const ownUnit = userData?.major?.name ?? "";

  const budgets = useExpenseBudgets({});
  const create = useCreateExpenseBudget();
  const submit = useSubmitExpenseBudget();
  const endorse = useEndorseExpenseBudget();
  const update = useUpdateExpenseBudget();
  const remove = useDeleteExpenseBudget();
  const nextItemKey = React.useRef(2);
  const [capUnit, setCapUnit] = React.useState<string>("");
  const [capAcademicYear, setCapAcademicYear] = React.useState<string>(
    currentAcademicYear(),
  );
  const [capAmount, setCapAmount] = React.useState("");
  const caps = useExpenseCaps(capAcademicYear);
  const { data: majors } = useGetMajors();
  const { data: academicYears } = useGetAcademicYears();
  const { data: users } = useGetUsers();
  const setCap = useSetExpenseCap();

  const [form, setForm] = React.useState<BudgetForm>(EMPTY_FORM);
  const [showForm, setShowForm] = React.useState(false);
  const [editing, setEditing] = React.useState<
    (BudgetForm & { id: string }) | null
  >(null);
  const [confirming, setConfirming] = React.useState<{
    id: string;
    name: string;
    unit: string;
    academicYear: string;
    amount: string;
  } | null>(null);
  const [returning, setReturning] = React.useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = React.useState<{
    id: string;
    name: string;
  } | null>(null);

  const unitOptions = React.useMemo(() => {
    const fromMajors = (majors ?? [])
      .filter((major) => major.isActive)
      .map((major) => major.name);
    const legacy = (budgets.data ?? [])
      .map((account) => account.unit)
      .filter((unit) => !fromMajors.includes(unit));
    return [...fromMajors, ...new Set(legacy)];
  }, [majors, budgets.data]);

  const academicYearOptions = React.useMemo(() => {
    const fromMaster = (academicYears ?? []).map((year) => year.year);
    return fromMaster.length ? fromMaster : [currentAcademicYear()];
  }, [academicYears]);

  const pjOptions = React.useMemo(
    () =>
      (users ?? [])
        .filter(
          (user) =>
            user.isActive !== false &&
            !PJ_EXCLUDED_ROLES.includes(
              (user.role?.name ?? "").trim().toLowerCase(),
            ),
        )
        .map((user) => ({ id: user.userId ?? user.id, name: user.name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [users],
  );

  React.useEffect(() => {
    if (ownUnit) setForm((prev) => ({ ...prev, unit: prev.unit || ownUnit }));
  }, [ownUnit]);

  React.useEffect(() => {
    if (!capUnit && unitOptions.length) setCapUnit(unitOptions[0]);
  }, [capUnit, unitOptions]);

  React.useEffect(() => {
    const self = (users ?? []).find(
      (user) => user.userId === session?.user?.id || user.id === userData?.id,
    );
    const selfId = self?.userId ?? self?.id;
    if (selfId)
      setForm((prev) => (prev.pjUserId ? prev : { ...prev, pjUserId: selfId }));
  }, [users, userData?.id, session?.user?.id]);

  const canOpen = hasExpenseRole(role, [...EXPENSE_PAGE_ROLES.anggaran]);
  const canSubmit = hasExpenseRole(role, [
    ...EXPENSE_KEPSEK_ROLES,
    ...EXPENSE_FINANCE_ADMIN_ROLES,
  ]);
  const canEndorse = hasExpenseRole(role, [...EXPENSE_DIRECTOR_ROLES]);

  if (isPending || isLoadingUser) return <Loading />;
  if (!canOpen) {
    return (
      <Card className="p-5">
        <CardTitle>Akses ditolak</CardTitle>
        <p className="mt-2 text-sm text-zinc-500">
          Halaman anggaran hanya untuk Bendahara Pengeluaran, Kepala Sekolah,
          Admin Keuangan, Direktur, dan Admin.
        </p>
      </Card>
    );
  }

  const buildPayload = (value: BudgetForm) => {
    const pj = pjOptions.find((user) => user.id === value.pjUserId);
    return {
      name: value.name,
      description: value.description,
      category: value.category,
      unit: value.unit,
      academicYear: value.academicYear,
      startDate: value.startDate || undefined,
      endDate: value.endDate || undefined,
      pjUserId: value.pjUserId || undefined,
      pjUserName: pj?.name,
      items: toItemPayload(value.items),
    };
  };

  const validateBudget = (value: BudgetForm) => {
    if (!value.name.trim()) return "Nama akun wajib diisi";
    if (!value.startDate || !value.endDate)
      return "Tanggal mulai dan selesai kegiatan wajib diisi";
    if (value.endDate < value.startDate)
      return "Tanggal selesai harus sama atau setelah tanggal mulai";
    const rows = toItemPayload(value.items);
    if (!rows.length) return "Tambahkan minimal satu rincian item";
    if (rows.some((item) => !item.name || item.qty <= 0 || item.unitPrice <= 0))
      return "Lengkapi nama, jumlah, dan nominal setiap item";
    return null;
  };

  const handleCreate = async () => {
    const error = validateBudget(form);
    if (error) return toast.error(error);
    try {
      await create.mutateAsync(buildPayload(form));
      setForm({
        ...EMPTY_FORM,
        unit: ownUnit,
        academicYear: form.academicYear,
        items: [newItemRow(nextItemKey.current++)],
      });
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
    (account) =>
      (account.status === "DISUSUN" && !account.submittedAt && canSubmit) ||
      (account.status === "DISUSUN" && account.submittedAt && canEndorse),
  );
  const showActions =
    hasRowActions || rows.some((account) => account.status === "DISUSUN");

  const handleEdit = async () => {
    if (!editing) return;
    const error = validateBudget(editing);
    if (error) return toast.error(error);
    try {
      await update.mutateAsync({ id: editing.id, ...buildPayload(editing) });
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
          <Button
            onClick={() => setShowForm((value) => !value)}
            variant="outline"
          >
            {showForm ? "Tutup" : "Akun baru"}
          </Button>
        }
      />

      {showForm ? (
        <Card className="p-5">
          <CardTitle>Akun anggaran baru</CardTitle>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Nama kegiatan">
              <TextInput
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="Contoh: Persami sekolah"
              />
            </Field>
            <Field label="Kategori">
              <SelectInput
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
              >
                {EXPENSE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabel(category)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Unit">
              <SelectInput
                value={form.unit || ownUnit}
                onChange={(event) =>
                  setForm({ ...form, unit: event.target.value })
                }
                disabled={Boolean(ownUnit)}
              >
                {unitOptions.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Tahun anggaran">
              <SelectInput
                value={form.academicYear}
                onChange={(event) =>
                  setForm({ ...form, academicYear: event.target.value })
                }
              >
                {academicYearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Tanggal mulai kegiatan">
              <TextInput
                type="date"
                value={form.startDate}
                onChange={(event) =>
                  setForm({ ...form, startDate: event.target.value })
                }
              />
            </Field>
            <Field
              label="Tanggal selesai kegiatan"
              hint="Menjadi acuan batas waktu pembuatan LPJ."
            >
              <TextInput
                type="date"
                value={form.endDate}
                onChange={(event) =>
                  setForm({ ...form, endDate: event.target.value })
                }
              />
            </Field>
            <Field label="Penanggung jawab (PJ)">
              <PjCombobox
                options={pjOptions}
                value={form.pjUserId}
                onValueChange={(value) => setForm({ ...form, pjUserId: value })}
              />
            </Field>
            <Field label="Deskripsi">
              <TextArea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Rencana penggunaan anggaran"
              />
            </Field>
          </div>

          <div className="my-5 h-px bg-zinc-200" />
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Rincian item anggaran</CardTitle>
              <p className="mt-1 text-xs text-zinc-500">
                Nominal anggaran dihitung otomatis dari total seluruh item.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-8 text-xs"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  items: [...prev.items, newItemRow(nextItemKey.current++)],
                }))
              }
            >
              <Plus className="h-3.5 w-3.5" /> Tambah item
            </Button>
          </div>
          <div className="mt-3">
            <div className="hidden grid-cols-[minmax(0,1fr)_80px_150px_130px_28px] items-center gap-3 px-1 py-2 text-xs text-zinc-500 sm:grid">
              <span>Item</span>
              <span>Jumlah unit</span>
              <span>Nominal per unit</span>
              <span>Subtotal</span>
              <span />
            </div>
            <div className="divide-y divide-zinc-100">
              {form.items.map((item) => {
                const subtotal =
                  Number(item.qty || 0) * parseRupiahInput(item.unitPrice);
                return (
                  <div
                    key={item.key}
                    className="grid grid-cols-2 items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_80px_150px_130px_28px] sm:gap-3 sm:py-2"
                  >
                    <div className="col-span-2 sm:col-span-1">
                      <TextInput
                        value={item.name}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            items: prev.items.map((row) =>
                              row.key === item.key
                                ? { ...row, name: event.target.value }
                                : row,
                            ),
                          }))
                        }
                        placeholder="Nama item"
                      />
                    </div>
                    <TextInput
                      type="number"
                      min={1}
                      inputMode="numeric"
                      aria-label="Jumlah unit"
                      value={item.qty}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          items: prev.items.map((row) =>
                            row.key === item.key
                              ? { ...row, qty: event.target.value }
                              : row,
                          ),
                        }))
                      }
                      placeholder="Jumlah"
                    />
                    <TextInput
                      inputMode="numeric"
                      aria-label="Nominal per unit"
                      value={item.unitPrice}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          items: prev.items.map((row) =>
                            row.key === item.key
                              ? { ...row, unitPrice: event.target.value }
                              : row,
                          ),
                        }))
                      }
                      placeholder="Nominal / unit"
                    />
                    <span className="text-sm tabular-nums text-zinc-900">
                      {formatRupiah(subtotal)}
                    </span>
                    <button
                      type="button"
                      aria-label="Hapus item"
                      disabled={form.items.length === 1}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          items: prev.items.filter(
                            (row) => row.key !== item.key,
                          ),
                        }))
                      }
                      className="text-zinc-400 hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-end gap-3 border-t border-zinc-100 pt-3 text-sm">
              <span className="text-zinc-500">Total pagu anggaran</span>
              <span className="text-[16px] font-semibold tabular-nums text-zinc-950">
                {formatRupiah(itemTotal(form.items))}
              </span>
            </div>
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
          <p className="mt-1 text-sm text-zinc-500">
            Total akun unit per tahun ajaran tidak boleh melebihi plafon (R08,
            mode blokir).
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Field label="Unit">
                <SelectInput
                  value={capUnit || unitOptions[0] || ""}
                  onChange={(event) => setCapUnit(event.target.value)}
                >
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
                <TextInput
                  value={capAcademicYear}
                  onChange={(event) => setCapAcademicYear(event.target.value)}
                />
              </Field>
            </div>
            <div className="w-44">
              <Field
                label="Plafon"
                hint={formatRupiah(parseRupiahInput(capAmount))}
              >
                <TextInput
                  value={capAmount}
                  onChange={(event) => setCapAmount(event.target.value)}
                  inputMode="numeric"
                  placeholder="0"
                />
              </Field>
            </div>
            <Button
              variant="outline"
              loading={setCap.isPending}
              onClick={() =>
                run(
                  () =>
                    setCap.mutateAsync({
                      unit: capUnit || unitOptions[0] || "",
                      academicYear: capAcademicYear,
                      amount: parseRupiahInput(capAmount),
                    }),
                  "Plafon disimpan",
                )
              }
            >
              Simpan plafon
            </Button>
          </div>
          {caps.data?.length ? (
            <p className="mt-3 text-xs text-zinc-500">
              {caps.data
                .map(
                  (cap) =>
                    `${cap.unit} ${cap.academicYear}: ${formatRupiah(cap.amount)}`,
                )
                .join(" · ")}
            </p>
          ) : null}
        </Card>
      ) : null}

      <Card className="p-5">
        <CardTitle>{budgets.data?.length ?? 0} akun anggaran</CardTitle>
        <div className="mt-4">
          <div className="space-y-3 lg:hidden">
            {rows.map((account) => (
              <div
                key={account.id}
                className="rounded-lg border border-zinc-200 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-900">{account.name}</p>
                    <p className="text-xs text-zinc-500">
                      {categoryLabel(account.category)} · {account.unit} ·{" "}
                      {account.academicYear}
                    </p>
                  </div>
                  {account.status === "DISUSUN" && account.submittedAt ? (
                    <SoftBadge tone="warning">Menunggu Direktur</SoftBadge>
                  ) : (
                    <span
                      className={`inline-flex h-[22px] shrink-0 items-center rounded-md px-2.5 text-[12px] font-medium ${BUDGET_STATUS_STYLE[account.status]}`}
                    >
                      {BUDGET_STATUS_LABEL[account.status]}
                    </span>
                  )}
                </div>
                {account.reviewNote ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    {account.reviewNote}
                  </p>
                ) : null}
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-zinc-500">Anggaran</span>
                    <p className="font-medium text-zinc-900">
                      <Money value={account.amount} />
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500">Ajuan</span>
                    <p className="font-medium text-zinc-900">
                      <Money value={account.requested} />
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500">Sisa</span>
                    <p className="font-medium text-zinc-900">
                      <Money value={account.remaining} />
                    </p>
                  </div>
                </div>
                {account.status === "DISUSUN" ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canSubmit && !account.submittedAt ? (
                      <Button
                        variant="outline"
                        onClick={() =>
                          setConfirming({
                            id: account.id,
                            name: account.name,
                            unit: account.unit,
                            academicYear: account.academicYear,
                            amount: account.amount,
                          })
                        }
                      >
                        Teruskan
                      </Button>
                    ) : null}
                    {account.submittedAt && canEndorse ? (
                      <>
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
                      </>
                    ) : null}
                    {!account.submittedAt ? (
                      <>
                        <Button
                          variant="outline"
                          onClick={() =>
                            setEditing({
                              id: account.id,
                              name: account.name,
                              description: account.description ?? "",
                              category: account.category,
                              unit: account.unit,
                              academicYear: account.academicYear,
                              startDate: toDateInput(account.startDate),
                              endDate: toDateInput(account.endDate),
                              pjUserId: account.pjUserId ?? "",
                              items: account.items.length
                                ? account.items.map((item, index) => ({
                                    key: -(index + 1),
                                    name: item.name,
                                    qty: String(item.qty),
                                    unitPrice: String(Number(item.unitPrice)),
                                  }))
                                : [newItemRow(1)],
                            })
                          }
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() =>
                            setDeleting({ id: account.id, name: account.name })
                          }
                        >
                          Hapus
                        </Button>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow className="text-[11px] uppercase tracking-wide text-zinc-500 hover:bg-transparent">
                  <TableHead className="h-9 whitespace-nowrap">Akun</TableHead>
                  <TableHead className="h-9 whitespace-nowrap">
                    Unit · Tahun
                  </TableHead>
                  <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">
                    Anggaran
                  </TableHead>
                  <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">
                    Ajuan
                  </TableHead>
                  <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">
                    Sisa
                  </TableHead>
                  <TableHead className="h-9 whitespace-nowrap pl-6">
                    Status
                  </TableHead>
                  {showActions ? (
                    <TableHead className="h-9 w-[1%] whitespace-nowrap text-right">
                      Aksi
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((account) => (
                  <TableRow key={account.id} className="align-top">
                    <TableCell className="py-3">
                      <p className="font-medium text-zinc-900">
                        {account.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {categoryLabel(account.category)}
                      </p>
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap text-zinc-600">
                      {account.unit}
                      <span className="block text-xs text-zinc-400">
                        {account.academicYear}
                      </span>
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap text-right">
                      <Money value={account.amount} />
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap text-right">
                      <Money value={account.requested} />
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap text-right">
                      <Money value={account.remaining} />
                    </TableCell>
                    <TableCell className="py-3 pl-6 whitespace-nowrap">
                      {account.status === "DISUSUN" && account.submittedAt ? (
                        <SoftBadge tone="warning">Menunggu Direktur</SoftBadge>
                      ) : (
                        <span
                          className={`inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium ${BUDGET_STATUS_STYLE[account.status]}`}
                        >
                          {BUDGET_STATUS_LABEL[account.status]}
                        </span>
                      )}
                      {account.reviewNote ? (
                        <p className="mt-1 max-w-[220px] whitespace-normal text-xs text-zinc-500">
                          {account.reviewNote}
                        </p>
                      ) : null}
                    </TableCell>
                    {showActions ? (
                      <TableCell className="py-3 text-right">
                        <div className="flex flex-col items-end gap-1">
                          {account.status === "DISUSUN" &&
                          canSubmit &&
                          !account.submittedAt ? (
                            <Button
                              variant="outline"
                              onClick={() =>
                                setConfirming({
                                  id: account.id,
                                  name: account.name,
                                  unit: account.unit,
                                  academicYear: account.academicYear,
                                  amount: account.amount,
                                })
                              }
                            >
                              Teruskan
                            </Button>
                          ) : null}
                          {account.status === "DISUSUN" &&
                          account.submittedAt &&
                          canEndorse ? (
                            <>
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
                                  setReturning({
                                    id: account.id,
                                    name: account.name,
                                  })
                                }
                              >
                                Kembalikan
                              </Button>
                            </>
                          ) : null}
                          {account.status === "DISUSUN" ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  aria-label={`Aksi ${account.name}`}
                                >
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
                                      startDate: toDateInput(account.startDate),
                                      endDate: toDateInput(account.endDate),
                                      pjUserId: account.pjUserId ?? "",
                                      items: account.items.length
                                        ? account.items.map((item, index) => ({
                                            key: -(index + 1),
                                            name: item.name,
                                            qty: String(item.qty),
                                            unitPrice: String(
                                              Number(item.unitPrice),
                                            ),
                                          }))
                                        : [newItemRow(1)],
                                    })
                                  }
                                >
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  disabled={Boolean(account.submittedAt)}
                                  onClick={() =>
                                    setDeleting({
                                      id: account.id,
                                      name: account.name,
                                    })
                                  }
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
          </div>
          {rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              Belum ada akun anggaran.
            </p>
          ) : null}
        </div>
      </Card>

      <Dialog
        open={Boolean(confirming)}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Teruskan ke Direktur?</DialogTitle>
          </DialogHeader>
          {confirming ? (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                Periksa ringkasan akun ini sebelum diteruskan. Setelah
                diteruskan, akun menunggu pengesahan Direktur.
              </p>
              <dl className="divide-y divide-border rounded-lg border border-border">
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Akun</dt>
                  <dd className="text-right font-medium text-foreground">
                    {confirming.name}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Unit</dt>
                  <dd className="text-right text-foreground">
                    {confirming.unit}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Tahun ajaran</dt>
                  <dd className="text-right text-foreground">
                    {confirming.academicYear}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Nominal</dt>
                  <dd className="text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(Number(confirming.amount))}
                  </dd>
                </div>
              </dl>
              <p className="text-xs text-muted-foreground">
                Direktur dapat mengesahkan atau mengembalikan akun ini dengan
                catatan.
              </p>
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
                void run(
                  () => submit.mutateAsync(confirming.id),
                  "Anggaran diteruskan ke Direktur",
                ).then(() => setConfirming(null));
              }}
            >
              Teruskan ke Direktur
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit akun anggaran</DialogTitle>
          </DialogHeader>
          {editing ? (
            <div className="grid max-h-[70vh] gap-4 overflow-y-auto pr-1">
              <Field label="Nama kegiatan">
                <TextInput
                  value={editing.name}
                  onChange={(event) =>
                    setEditing({ ...editing, name: event.target.value })
                  }
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Kategori">
                  <SelectInput
                    value={editing.category}
                    onChange={(event) =>
                      setEditing({ ...editing, category: event.target.value })
                    }
                  >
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
                <Field label="Tahun anggaran">
                  <SelectInput
                    value={editing.academicYear}
                    onChange={(event) =>
                      setEditing({
                        ...editing,
                        academicYear: event.target.value,
                      })
                    }
                  >
                    {academicYearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Penanggung jawab (PJ)">
                  <PjCombobox
                    options={pjOptions}
                    value={editing.pjUserId}
                    onValueChange={(value) =>
                      setEditing({ ...editing, pjUserId: value })
                    }
                  />
                </Field>
                <Field label="Tanggal mulai kegiatan">
                  <TextInput
                    type="date"
                    value={editing.startDate}
                    onChange={(event) =>
                      setEditing({ ...editing, startDate: event.target.value })
                    }
                  />
                </Field>
                <Field label="Tanggal selesai kegiatan">
                  <TextInput
                    type="date"
                    value={editing.endDate}
                    onChange={(event) =>
                      setEditing({ ...editing, endDate: event.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="Deskripsi">
                <TextArea
                  value={editing.description}
                  onChange={(event) =>
                    setEditing({ ...editing, description: event.target.value })
                  }
                />
              </Field>
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-zinc-900">
                    Rincian item anggaran
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() =>
                      setEditing((prev) =>
                        prev
                          ? {
                              ...prev,
                              items: [
                                ...prev.items,
                                newItemRow(nextItemKey.current++),
                              ],
                            }
                          : prev,
                      )
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah item
                  </Button>
                </div>
                <div className="mt-2 divide-y divide-zinc-100">
                  {editing.items.map((item) => {
                    const subtotal =
                      Number(item.qty || 0) * parseRupiahInput(item.unitPrice);
                    return (
                      <div
                        key={item.key}
                        className="grid grid-cols-2 items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_70px_130px_110px_28px] sm:py-2"
                      >
                        <div className="col-span-2 sm:col-span-1">
                          <TextInput
                            value={item.name}
                            onChange={(event) =>
                              setEditing((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      items: prev.items.map((row) =>
                                        row.key === item.key
                                          ? { ...row, name: event.target.value }
                                          : row,
                                      ),
                                    }
                                  : prev,
                              )
                            }
                          />
                        </div>
                        <TextInput
                          type="number"
                          min={1}
                          inputMode="numeric"
                          aria-label="Jumlah unit"
                          value={item.qty}
                          onChange={(event) =>
                            setEditing((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    items: prev.items.map((row) =>
                                      row.key === item.key
                                        ? { ...row, qty: event.target.value }
                                        : row,
                                    ),
                                  }
                                : prev,
                            )
                          }
                        />
                        <TextInput
                          inputMode="numeric"
                          value={item.unitPrice}
                          onChange={(event) =>
                            setEditing((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    items: prev.items.map((row) =>
                                      row.key === item.key
                                        ? {
                                            ...row,
                                            unitPrice: event.target.value,
                                          }
                                        : row,
                                    ),
                                  }
                                : prev,
                            )
                          }
                        />
                        <span className="text-xs tabular-nums text-zinc-700">
                          {formatRupiah(subtotal)}
                        </span>
                        <button
                          type="button"
                          aria-label="Hapus item"
                          disabled={editing.items.length === 1}
                          onClick={() =>
                            setEditing((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    items: prev.items.filter(
                                      (row) => row.key !== item.key,
                                    ),
                                  }
                                : prev,
                            )
                          }
                          className="text-zinc-400 hover:text-red-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center justify-end gap-3 border-t border-zinc-100 pt-2 text-sm">
                  <span className="text-zinc-500">Total</span>
                  <span className="font-semibold tabular-nums text-zinc-950">
                    {formatRupiah(itemTotal(editing.items))}
                  </span>
                </div>
              </div>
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
          await run(
            () =>
              endorse.mutateAsync({
                id: returning.id,
                decision: "RETURN",
                note,
              }),
            "Anggaran dikembalikan",
          );
          setReturning(null);
        }}
      />

      <PromptDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Hapus akun anggaran"
        description={
          deleting
            ? `Hapus akun "${deleting.name}"? Data pengajuan yang terkait dapat ikut terpengaruh.`
            : undefined
        }
        input={false}
        confirmLabel="Hapus"
        destructive
        loading={remove.isPending}
        onConfirm={async () => {
          if (!deleting) return;
          await run(() => remove.mutateAsync(deleting.id), "Anggaran dihapus");
          setDeleting(null);
        }}
      />
    </div>
  );
}

function PjCombobox({
  options,
  value,
  onValueChange,
}: {
  options: { id: string; name: string }[];
  value: string;
  onValueChange: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const selected = options.find((option) => option.id === value) ?? null;
  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return query
      ? options.filter((option) => option.name.toLowerCase().includes(query))
      : options;
  }, [options, search]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-left text-sm text-zinc-900 outline-none focus-visible:border-zinc-400 focus-visible:ring-2 focus-visible:ring-zinc-100",
            !selected && "text-zinc-400",
          )}
        >
          <span className="truncate">
            {selected ? selected.name : "Pilih penanggung jawab"}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {selected ? (
              <X
                className="h-4 w-4 opacity-50 hover:opacity-100"
                onClick={(event) => {
                  event.stopPropagation();
                  onValueChange("");
                }}
              />
            ) : null}
            <ChevronDown className="h-4 w-4 opacity-50" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-[var(--radix-popover-trigger-width)] p-0"
      >
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama penanggung jawab..."
            className="h-7 w-full bg-transparent text-sm outline-none placeholder:text-zinc-400"
          />
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-400">
              Tidak ada yang cocok
            </p>
          ) : (
            filtered.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onValueChange(option.id);
                  setOpen(false);
                  setSearch("");
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-zinc-100",
                  option.id === value && "bg-zinc-100",
                )}
              >
                <span className="truncate">{option.name}</span>
                <Check
                  className={cn(
                    "h-4 w-4 shrink-0",
                    option.id === value ? "opacity-100" : "opacity-0",
                  )}
                />
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
