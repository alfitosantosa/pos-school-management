"use client";

import {
  useExpenseSettings,
  useUpdateExpenseSettings,
} from "@/app/(hooks)/hooks/Expense/useExpense";
import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import {
  Button,
  Card,
  CardTitle,
  Field,
  PageHeader,
  SoftBadge,
  TextArea,
  TextInput,
} from "@/components/expense/ui";
import Loading from "@/components/loading";
import { useSession } from "@/lib/authClients";
import { EXPENSE_ADMIN_ROLES, hasExpenseRole } from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import * as React from "react";
import { toast } from "sonner";

export default function PengaturanPengeluaranPage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  const { data: settings, isLoading } = useExpenseSettings();
  const update = useUpdateExpenseSettings();

  const canManage = hasExpenseRole(userData?.role?.name, EXPENSE_ADMIN_ROLES);
  const [threshold, setThreshold] = React.useState("");
  const [dueDays, setDueDays] = React.useState("");
  const [blockOverdue, setBlockOverdue] = React.useState(false);
  const [categories, setCategories] = React.useState("");
  const [openingDate, setOpeningDate] = React.useState("");
  const [closingDate, setClosingDate] = React.useState("");

  React.useEffect(() => {
    if (!settings) return;
    setThreshold(formatRupiah(settings.approvalThreshold));
    setDueDays(String(settings.lpjDueDays));
    setBlockOverdue(settings.blockOnOverdueLpj);
    setCategories(settings.categories.join(", "));
    setOpeningDate(settings.openingDate ?? "");
    setClosingDate(settings.closingDate ?? "");
  }, [settings]);

  if (isPending || isLoadingUser || isLoading) return <Loading />;

  if (!canManage) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengaturan"
          description="Batas persetujuan, tenggat LPJ, dan kategori pengeluaran."
        />
        <Card className="p-8 text-center">
          <SoftBadge tone="warning">Tidak punya akses</SoftBadge>
          <p className="mt-3 text-sm text-zinc-600">
            Hanya Admin yang bisa mengubah pengaturan.
          </p>
        </Card>
      </div>
    );
  }

  const handleSave = async () => {
    const thresholdValue = parseRupiahInput(threshold);
    const days = Number(dueDays);
    const list = categories
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (thresholdValue < 0) return toast.error("Batas persetujuan tidak valid");
    if (!Number.isFinite(days) || days <= 0)
      return toast.error("Tenggat LPJ harus lebih dari 0 hari");
    if (!list.length) return toast.error("Minimal satu kategori diperlukan");

    try {
      await update.mutateAsync({
        approvalThreshold: thresholdValue,
        lpjDueDays: days,
        blockOnOverdueLpj: blockOverdue,
        categories: list,
        openingDate: openingDate || null,
        closingDate: closingDate || null,
      });
      toast.success("Pengaturan disimpan");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal menyimpan pengaturan",
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan"
        description="Batas persetujuan, tenggat LPJ, dan kategori pengeluaran. Berlaku untuk semua pengajuan."
      />

      <Card className="p-6">
        <CardTitle>Opening &amp; Closing (R09)</CardTitle>
        <p className="mt-1 text-sm text-zinc-500">
          Transaksi sebelum tanggal opening ditolak. Tanggal closing mencatat
          batas input sistem lama.
        </p>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field label="Tanggal opening">
            <TextInput
              type="date"
              value={openingDate}
              onChange={(e) => setOpeningDate(e.target.value)}
            />
          </Field>
          <Field label="Tanggal closing (sistem lama)">
            <TextInput
              type="date"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          <CardTitle>Persetujuan &amp; LPJ</CardTitle>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field
              label="Batas Direktur"
              hint="Disimpan untuk kompatibilitas; v1.2: semua keputusan di Direktur (A10)."
            >
              <TextInput
                inputMode="numeric"
                value={threshold}
                onFocus={() =>
                  setThreshold(String(parseRupiahInput(threshold)))
                }
                onChange={(e) => setThreshold(e.target.value)}
                onBlur={() =>
                  setThreshold(formatRupiah(parseRupiahInput(threshold)))
                }
              />
            </Field>
            <Field
              label="Tenggat LPJ (hari)"
              hint="Dihitung dari tanggal pencairan."
            >
              <TextInput
                inputMode="numeric"
                value={dueDays}
                onChange={(e) => setDueDays(e.target.value)}
              />
            </Field>
          </div>

          <label className="mt-5 flex items-start gap-3 rounded-lg border border-zinc-200 px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={blockOverdue}
              onChange={(e) => setBlockOverdue(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-zinc-900"
            />
            <span>
              <span className="block font-medium text-zinc-900">
                Blokir pengajuan baru saat LPJ terlambat
              </span>
              <span className="block text-xs text-zinc-500">
                Bendahara tidak bisa membuat pengajuan baru sampai LPJ yang
                terlambat selesai.
              </span>
            </span>
          </label>

          <div className="my-5 h-px bg-zinc-200" />

          <CardTitle>Kategori pengeluaran</CardTitle>
          <div className="mt-4">
            <Field
              label="Daftar kategori"
              hint="Pisahkan dengan koma. Kategori ini muncul di formulir pengajuan dan bon."
            >
              <TextArea
                value={categories}
                onChange={(e) => setCategories(e.target.value)}
                className="min-h-[80px]"
              />
            </Field>
          </div>

          <div className="mt-5 flex justify-end">
            <Button onClick={handleSave} loading={update.isPending}>
              Simpan pengaturan
            </Button>
          </div>
        </Card>

        <Card className="h-fit p-6">
          <CardTitle>Ringkasan</CardTitle>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Batas Direktur</span>
              <span className="font-medium text-zinc-900">
                {formatRupiah(parseRupiahInput(threshold))}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Tenggat LPJ</span>
              <span className="font-medium text-zinc-900">
                {dueDays || 0} hari
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Blokir LPJ terlambat</span>
              <SoftBadge tone={blockOverdue ? "dark" : "neutral"}>
                {blockOverdue ? "Aktif" : "Nonaktif"}
              </SoftBadge>
            </div>
          </div>
          <p className="mt-5 text-xs leading-relaxed text-zinc-500">
            Pengajuan di atas batas ini hanya bisa diputuskan Direktur. Untuk
            nominal di bawahnya, Bendahara Admin cukup.
          </p>
        </Card>
      </div>
    </div>
  );
}
