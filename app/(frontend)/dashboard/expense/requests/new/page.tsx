"use client";

import {
  useCreateExpenseRequest,
  useSelectableBudgets,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import type { ExpenseAttachmentInput } from "@/app/(types)/types/expense-types";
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
  UploadField,
} from "@/components/expense/ui";
import {
  EXPENSE_TREASURER_ROLES,
  categoryLabel,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { useSession } from "@/lib/authClients";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

type ItemRow = {
  key: number;
  budgetItemId?: string;
  name: string;
  qty: string;
  price: string;
};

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

export default function NewRequestPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const create = useCreateExpenseRequest();
  const accounts = useSelectableBudgets();

  const [accountId, setAccountId] = React.useState("");
  const [neededDate, setNeededDate] = React.useState("");
  const [purpose, setPurpose] = React.useState("");
  const [items, setItems] = React.useState<ItemRow[]>([
    { key: 1, name: "", qty: "1", price: "" },
  ]);
  const [attachment, setAttachment] =
    React.useState<ExpenseAttachmentInput | null>(null);
  const nextKey = React.useRef(2);

  const total = items.reduce(
    (sum, item) => sum + Number(item.qty || 0) * parseRupiahInput(item.price),
    0,
  );
  const canAct = hasExpenseRole(userData?.role?.name, EXPENSE_TREASURER_ROLES);
  const account = accounts.data?.find((row) => row.id === accountId);
  const budgetItems = account?.items ?? [];
  const fromBudget = budgetItems.length > 0;
  const loading = isPending || isLoadingUser;

  // Phase 2: item pengajuan otomatis muncul dari rincian anggaran yang dipilih.
  React.useEffect(() => {
    if (!accountId) return;
    const selected = accounts.data?.find((row) => row.id === accountId);
    const rows = selected?.items ?? [];
    if (!rows.length) return;
    setItems(
      rows.map((item) => ({
        key: item.position + 1,
        budgetItemId: item.id,
        name: item.name,
        qty: String(item.qty),
        price: String(Number(item.unitPrice)),
      })),
    );
    nextKey.current = rows.length + 1;
  }, [accountId, accounts.data]);

  const updateItem = (key: number, patch: Partial<ItemRow>) =>
    setItems((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  const addItem = () => {
    setItems((rows) => [
      ...rows,
      { key: nextKey.current++, name: "", qty: "1", price: "" },
    ]);
  };

  const removeItem = (key: number) =>
    setItems((rows) => rows.filter((row) => row.key !== key));

  const handleCreate = async () => {
    if (!accountId) return toast.error("Pilih akun anggaran");
    if (!neededDate) return toast.error("Tanggal dibutuhkan wajib diisi");
    if (!attachment) return toast.error("Quotation wajib dilampirkan");
    const rows = items
      .map((item) => ({
        budgetItemId: item.budgetItemId,
        name: item.name.trim(),
        qty: Number(item.qty || 0),
        unitPrice: parseRupiahInput(item.price),
      }))
      .filter((item) => item.name || item.unitPrice > 0);
    if (!rows.length) return toast.error("Tambahkan minimal satu item");
    if (
      rows.some((item) => !item.name || item.qty <= 0 || item.unitPrice <= 0)
    ) {
      return toast.error("Lengkapi nama, jumlah, dan harga satuan setiap item");
    }
    if (fromBudget && rows.some((item) => !item.budgetItemId)) {
      return toast.error("Item pengajuan harus berasal dari rincian anggaran");
    }

    try {
      const result = await create.mutateAsync({
        budgetAccountId: accountId,
        neededDate,
        purpose: purpose.trim() || undefined,
        items: rows,
        attachments: [attachment],
      });
      toast.success(
        "Draf pengajuan disimpan, menunggu Kepala Sekolah meneruskan",
      );
      router.push(`/dashboard/expense/requests/${result.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menyimpan pengajuan",
      );
    }
  };

  if (loading) return <Loading />;

  if (!canAct) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengajuan baru"
          description="Buat pengajuan dana untuk kegiatan unit atau yayasan."
        />
        <Card className="p-8 text-center">
          <SoftBadge tone="warning">Tidak punya akses</SoftBadge>
          <p className="mt-3 text-sm text-zinc-600">
            Hanya Bendahara Pengeluaran yang bisa membuat pengajuan dana.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengajuan baru"
        description="Pilih akun anggaran, isi rincian, lalu simpan draf. Kepala Sekolah yang meneruskan ke Direktur."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          <CardTitle>Informasi pengajuan</CardTitle>

          <div className="mt-6 space-y-5">
            <Field
              label="Akun anggaran"
              hint={
                account
                  ? `${account.unit} · ${account.academicYear} · sisa ${formatRupiah(account.remaining)}`
                  : "Hanya akun yang sudah disahkan Direktur."
              }
            >
              <SelectInput
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                <option value="">
                  {accounts.isLoading ? "Memuat akun…" : "Pilih akun anggaran"}
                </option>
                {accounts.data?.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name} — {categoryLabel(row.category)}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <Field label="Tanggal dibutuhkan">
              <TextInput
                type="date"
                value={neededDate}
                onChange={(e) => setNeededDate(e.target.value)}
              />
            </Field>

            <Field label="Tujuan">
              <TextArea
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Kenapa dana ini dibutuhkan?"
              />
            </Field>
          </div>

          <div className="my-6 h-px bg-zinc-200" />

          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Rincian item</CardTitle>
              <p className="mt-1 text-xs text-zinc-500">
                {fromBudget
                  ? "Item dari rincian anggaran; isi nominal sesuai harga aktual di quotation."
                  : "Pilih akun anggaran untuk memuat item dari rincian anggaran."}
              </p>
            </div>
            {fromBudget ? null : (
              <Button
                type="button"
                variant="outline"
                className="h-8 text-xs"
                onClick={addItem}
              >
                <Plus className="h-3.5 w-3.5" /> Tambah item
              </Button>
            )}
          </div>

          <div className="mt-3">
            <div className="hidden grid-cols-[minmax(0,1fr)_72px_150px_120px_28px] items-center gap-3 px-1 py-2 text-xs text-zinc-500 sm:grid">
              <span>Item</span>
              <span>Jumlah</span>
              <span>Harga satuan</span>
              <span>Subtotal</span>
              <span />
            </div>
            {items.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-sm text-zinc-500">
                Belum ada item. Tambahkan item pengajuan.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {items.map((item) => {
                  const subtotal =
                    Number(item.qty || 0) * parseRupiahInput(item.price);
                  return (
                    <div
                      key={item.key}
                      className="grid grid-cols-2 items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_72px_150px_120px_28px] sm:gap-3 sm:py-2"
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <TextInput
                          value={item.name}
                          onChange={(e) =>
                            updateItem(item.key, { name: e.target.value })
                          }
                          placeholder="Nama item"
                          disabled={fromBudget}
                          aria-label="Nama item"
                        />
                      </div>
                      <TextInput
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={item.qty}
                        onChange={(e) =>
                          updateItem(item.key, { qty: e.target.value })
                        }
                        placeholder="Jumlah"
                        aria-label="Jumlah"
                      />
                      <RupiahInput
                        value={item.price}
                        onChange={(value) =>
                          updateItem(item.key, { price: value })
                        }
                        placeholder="Harga satuan"
                      />
                      <span className="text-sm text-zinc-900 tabular-nums">
                        {formatRupiah(subtotal)}
                      </span>
                      {fromBudget ? (
                        <span />
                      ) : (
                        <button
                          type="button"
                          aria-label="Hapus item"
                          onClick={() => removeItem(item.key)}
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="my-6 h-px bg-zinc-200" />

          <UploadField
            label="Lampiran quotation (wajib)"
            hint="Unggah penawaran/quotation sesuai harga aktual (PDF/JPG, maks 1 MB)"
            kind="QUOTATION"
            value={attachment}
            onChange={setAttachment}
          />
        </Card>

        <div>
          <Card className="sticky top-20 p-6">
            <CardTitle>Ringkasan</CardTitle>
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Total</span>
                <Money
                  value={total}
                  className="text-[20px] font-semibold text-zinc-950"
                />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Sisa akun</span>
                <Money value={account?.remaining ?? 0} />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Status</span>
                <SoftBadge>Draf</SoftBadge>
              </div>
            </div>
            <div className="my-5 h-px bg-zinc-200" />
            <div className="space-y-3">
              <Button
                type="button"
                className="h-10 w-full"
                loading={create.isPending}
                onClick={handleCreate}
              >
                Simpan draf
              </Button>
              <p className="text-xs text-zinc-500">
                Kepala Sekolah memeriksa draf lalu meneruskannya ke Direktur.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
