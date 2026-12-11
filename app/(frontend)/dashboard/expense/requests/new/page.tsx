"use client";

import { useCreateExpenseRequest, useExpenseSettings } from "@/app/(hooks)/hooks/Expense/useExpense";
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
import { EXPENSE_CATEGORIES, EXPENSE_UNITS } from "@/lib/expense/constants";
import { formatRupiah, parseRupiahInput } from "@/lib/expense/money";
import { useSession } from "@/lib/authClients";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

type ItemRow = { key: number; name: string; qty: string; price: string };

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
      onBlur={() => onChange(value ? formatRupiah(parseRupiahInput(value)) : "")}
    />
  );
}

export default function NewRequestPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading: isLoadingUser } = useGetUserByIdBetterAuth(session?.user?.id as string);
  const create = useCreateExpenseRequest();
  const { data: settings } = useExpenseSettings();
  const categories = settings?.categories?.length ? settings.categories : EXPENSE_CATEGORIES;

  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [unit, setUnit] = React.useState("");
  const [neededDate, setNeededDate] = React.useState("");
  const [purpose, setPurpose] = React.useState("");
  const [items, setItems] = React.useState<ItemRow[]>([{ key: 1, name: "", qty: "1", price: "" }]);
  const [attachment, setAttachment] = React.useState<ExpenseAttachmentInput | null>(null);
  const nextKey = React.useRef(2);

  const total = items.reduce((sum, item) => sum + Number(item.qty || 0) * parseRupiahInput(item.price), 0);
  const canAct = (userData?.role?.name ?? "").toLowerCase() === "bendahara";
  const ownUnit = userData?.major?.name ?? "";
  React.useEffect(() => {
    if (ownUnit) setUnit(ownUnit);
  }, [ownUnit]);
  const loading = isPending || isLoadingUser;

  const updateItem = (key: number, patch: Partial<ItemRow>) =>
    setItems((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const addItem = () => {
    setItems((rows) => [...rows, { key: nextKey.current++, name: "", qty: "1", price: "" }]);
  };

  const removeItem = (key: number) => setItems((rows) => rows.filter((row) => row.key !== key));

  const handleCreate = async (submit: boolean) => {
    if (!name.trim()) return toast.error("Activity name is required");
    if (!category) return toast.error("Select a request category");
    if (!unit) return toast.error("Select a unit / school");
    if (!neededDate) return toast.error("Needed date is required");
    const rows = items
      .map((item) => ({ name: item.name.trim(), qty: Number(item.qty || 0), unitPrice: parseRupiahInput(item.price) }))
      .filter((item) => item.name || item.unitPrice > 0);
    if (!rows.length) return toast.error("Add at least one item");
    if (rows.some((item) => !item.name || item.qty <= 0 || item.unitPrice <= 0)) {
      return toast.error("Complete the name, quantity, and unit price for each item");
    }

    try {
      const result = await create.mutateAsync({
        name: name.trim(),
        category,
        unit,
        neededDate,
        purpose: purpose.trim() || undefined,
        items: rows,
        attachments: attachment ? [attachment] : undefined,
        submit,
      });
      toast.success(submit ? "Request submitted successfully" : "Request draft saved");
      router.push(`/dashboard/expense/requests/${result.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save request");
    }
  };

  if (loading) return <Loading />;

  if (!canAct) {
    return (
      <div className="space-y-6">
        <PageHeader title="New request" description="Create a fund request for a unit or foundation activity." />
        <Card className="p-8 text-center">
          <SoftBadge tone="warning">No access</SoftBadge>
          <p className="mt-3 text-sm text-zinc-600">Only the Treasurer can create fund requests.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="New request" description="Fill in brief details, attach proof, and submit. One page, no extra steps." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          <CardTitle>Request information</CardTitle>

          <div className="mt-6 space-y-5">
            <Field label="Activity name">
              <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Example: AC service for the teachers' room" />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <SelectInput value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Select category</option>
                  {categories.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Unit / school" hint={ownUnit ? "Locked to your account unit." : undefined}>
                {ownUnit ? (
                  <TextInput value={ownUnit} readOnly disabled />
                ) : (
                  <SelectInput value={unit} onChange={(e) => setUnit(e.target.value)}>
                    <option value="">Select unit</option>
                    {EXPENSE_UNITS.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </SelectInput>
                )}
              </Field>
            </div>

            <Field label="Needed date">
              <TextInput type="date" value={neededDate} onChange={(e) => setNeededDate(e.target.value)} />
            </Field>

            <Field label="Purpose">
              <TextArea value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Why are these funds needed?" />
            </Field>
          </div>

          <div className="my-6 h-px bg-zinc-200" />

          <div className="flex items-center justify-between">
            <CardTitle>Line items</CardTitle>
            <Button type="button" variant="outline" className="h-8 text-xs" onClick={addItem}>
              <Plus className="h-3.5 w-3.5" /> Add item
            </Button>
          </div>

          <div className="mt-3">
            <div className="grid grid-cols-[minmax(0,1fr)_72px_150px_120px_28px] items-center gap-3 px-1 py-2 text-xs text-zinc-500">
              <span>Item</span>
              <span>Qty</span>
              <span>Unit price</span>
              <span>Subtotal</span>
              <span />
            </div>
            {items.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-sm text-zinc-500">No items yet. Add a request item.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {items.map((item) => {
                  const subtotal = Number(item.qty || 0) * parseRupiahInput(item.price);
                  return (
                    <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_72px_150px_120px_28px] items-center gap-3 py-2">
                      <TextInput value={item.name} onChange={(e) => updateItem(item.key, { name: e.target.value })} placeholder="Item name" />
                      <TextInput type="number" min={1} value={item.qty} onChange={(e) => updateItem(item.key, { qty: e.target.value })} placeholder="1" />
                      <RupiahInput value={item.price} onChange={(value) => updateItem(item.key, { price: value })} placeholder="Rp 0" />
                      <span className="text-sm text-zinc-900 tabular-nums">{formatRupiah(subtotal)}</span>
                      <button type="button" aria-label="Remove item" onClick={() => removeItem(item.key)} className="text-zinc-400 hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="my-6 h-px bg-zinc-200" />

          <UploadField
            label="Attachment"
            hint="Upload a budget plan or quotation (PDF/JPG, max 10 MB)"
            kind="SUPPORT"
            value={attachment}
            onChange={setAttachment}
          />
        </Card>

        <div>
          <Card className="sticky top-20 p-6">
            <CardTitle>Summary</CardTitle>
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Total</span>
                <Money value={total} className="text-[20px] font-semibold text-zinc-950" />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Status</span>
                <SoftBadge>Draft</SoftBadge>
              </div>
            </div>
            <div className="my-5 h-px bg-zinc-200" />
            <div className="space-y-3">
              <Button type="button" className="h-10 w-full" loading={create.isPending} onClick={() => handleCreate(true)}>
                Submit for approval
              </Button>
              <Button type="button" variant="outline" className="h-10 w-full" disabled={create.isPending} onClick={() => handleCreate(false)}>
                Save draft
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
