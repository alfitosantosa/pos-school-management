"use client";

import { uploadExpenseFile } from "@/app/(hooks)/hooks/Expense/useExpense";
import {
  AttachmentKind,
  ExpenseAttachment,
  ExpenseAttachmentInput,
  ExpenseStatus,
  LpjStatus,
  ReceiptStatus,
} from "@/app/(types)/types/expense-types";
import {
  EXPENSE_STATUS_LABEL,
  EXPENSE_STATUS_STYLE,
  LPJ_STATUS_LABEL,
  RECEIPT_STATUS_LABEL,
  RECEIPT_STATUS_STYLE,
} from "@/lib/expense/constants";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatRupiah } from "@/lib/expense/money";
import { cn } from "@/lib/utils";
import { Check, ExternalLink, FileText, Loader2, Upload } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

export function Money({
  value,
  className,
}: {
  value: string | number | null | undefined;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", className)}>{formatRupiah(value)}</span>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: ExpenseStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium",
        EXPENSE_STATUS_STYLE[status],
        className,
      )}
    >
      {EXPENSE_STATUS_LABEL[status]}
    </span>
  );
}

export function LpjBadge({ status }: { status: LpjStatus | null }) {
  if (!status) return <span className="text-xs text-zinc-400">—</span>;
  const style =
    status === "APPROVED"
      ? "bg-emerald-50 text-emerald-700"
      : status === "REVISION"
        ? "bg-red-50 text-red-700"
        : status === "SUBMITTED"
          ? "bg-amber-50 text-amber-700"
          : "bg-zinc-100 text-zinc-700";
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium",
        style,
      )}
    >
      {LPJ_STATUS_LABEL[status]}
    </span>
  );
}

export function ReceiptBadge({ status }: { status: ReceiptStatus }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium",
        RECEIPT_STATUS_STYLE[status],
      )}
    >
      {RECEIPT_STATUS_LABEL[status]}
    </span>
  );
}

export function SoftBadge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "dark";
}) {
  const tones = {
    neutral: "bg-zinc-100 text-zinc-700",
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    danger: "bg-red-50 text-red-700",
    dark: "bg-zinc-900 text-zinc-50",
  };
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center rounded-md px-2.5 text-[12px] font-medium",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-zinc-950 sm:text-[29px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-[560px] text-sm leading-relaxed text-zinc-500">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn("rounded-xl border border-zinc-200 bg-white", className)}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[15px] font-semibold text-zinc-950">{children}</h2>
  );
}

export function DataRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-zinc-500">{label}</span>
      <span
        className={cn("text-zinc-900", strong && "text-[15px] font-semibold")}
      >
        {value}
      </span>
    </div>
  );
}

const fieldClass =
  "h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus-visible:border-zinc-400 focus-visible:ring-2 focus-visible:ring-zinc-100 disabled:bg-zinc-50";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-900">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs text-zinc-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldClass, props.className)} />;
}

export function TextArea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return (
    <textarea
      {...props}
      className={cn(fieldClass, "h-auto min-h-[84px] py-2.5", props.className)}
    />
  );
}

export function SelectInput(
  props: React.SelectHTMLAttributes<HTMLSelectElement>,
) {
  return (
    <select {...props} className={cn(fieldClass, "pr-8", props.className)} />
  );
}

export function Button({
  variant = "primary",
  className,
  loading,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "danger" | "ghost";
  loading?: boolean;
}) {
  const variants = {
    primary: "bg-zinc-900 text-zinc-50 hover:bg-zinc-800",
    outline: "border border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50",
    danger: "bg-red-500 text-white hover:bg-red-600",
    ghost: "text-zinc-600 hover:bg-zinc-100",
  };
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
        variants[variant],
        className,
      )}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function SectionEmpty({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-zinc-200 px-6 py-12 text-center">
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      {description ? (
        <p className="text-sm text-zinc-500">{description}</p>
      ) : null}
    </div>
  );
}

export function UploadField({
  label,
  hint,
  kind,
  value,
  onChange,
  required,
}: {
  label: string;
  hint?: string;
  kind: AttachmentKind;
  value?: ExpenseAttachmentInput | null;
  onChange: (value: ExpenseAttachmentInput | null) => void;
  required?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const uploaded = await uploadExpenseFile(await compressImage(file));
      onChange({
        kind,
        key: uploaded.key,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        size: uploaded.size,
      });
      toast.success("File diunggah");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal mengunggah file",
      );
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-5 py-6 text-center">
        <p className="text-[13px] font-medium text-zinc-900">{label}</p>
        <p className="mt-1 text-xs text-zinc-500">
          {hint ?? "JPG, PNG, atau PDF · maks 1 MB"}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <Button
          type="button"
          variant="outline"
          className="mt-3 h-8 text-xs"
          onClick={() => inputRef.current?.click()}
          loading={busy}
        >
          <Upload className="h-3.5 w-3.5" />{" "}
          {value ? "Ganti file" : "Pilih file"}
        </Button>
        {required && !value ? (
          <p className="mt-2 text-xs text-amber-700">Wajib diunggah</p>
        ) : null}
      </div>
      {value ? (
        <FileRow
          name={value.fileName}
          size={value.size}
          mimeType={value.mimeType}
          uploaded
          onRemove={() => onChange(null)}
        />
      ) : null}
    </div>
  );
}

/** FR-B4: foto dari kamera HP diperkecil sebelum diunggah. Ponytail: 1600 px / 0.8 jpeg cukup untuk nota. */
async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 1_000_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.(png|jpe?g)$/i, ".jpg"), {
      type: "image/jpeg",
    });
  } catch {
    return file;
  }
}

export function formatFileSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(size / 1024)} KB`;
}

export function FileRow({
  name,
  size,
  mimeType,
  url,
  uploaded,
  onRemove,
  badge,
}: {
  name: string;
  size?: number;
  mimeType?: string;
  url?: string;
  uploaded?: boolean;
  onRemove?: () => void;
  badge?: React.ReactNode;
}) {
  const ext = (mimeType ?? name).split(/[/.]/).pop()?.toUpperCase();
  const [open, setOpen] = React.useState(false);
  const previewKind = attachmentKind(name, mimeType);

  return (
    <>
      <div className="mt-2 flex min-h-12 flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-100 text-zinc-500">
          <FileText className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          {url ? (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="block max-w-full truncate text-left text-[13px] font-medium text-zinc-900 hover:underline"
            >
              {name}
            </button>
          ) : (
            <p className="truncate text-[13px] font-medium text-zinc-900">
              {name}
            </p>
          )}
          <p className="text-xs text-zinc-500">
            {size ? formatFileSize(size) : ""}
            {size && ext ? " · " : ""}
            {ext}
          </p>
        </div>
        {badge ??
          (uploaded ? <SoftBadge tone="success">Terunggah</SoftBadge> : null)}
        {url ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3 text-xs"
            onClick={() => setOpen(true)}
          >
            Lihat
          </Button>
        ) : null}
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="text-xs text-zinc-500 hover:text-zinc-900"
          >
            Hapus
          </button>
        ) : null}
      </div>

      {url ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            className={
              previewKind === "image" ? "sm:max-w-3xl" : "sm:max-w-4xl"
            }
          >
            <DialogHeader>
              <DialogTitle className="truncate pr-8">{name}</DialogTitle>
              <DialogDescription>
                {size ? `${formatFileSize(size)} · ` : ""}
                {ext ?? "Berkas"}
              </DialogDescription>
            </DialogHeader>
            <div className="min-h-[200px] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
              {previewKind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={url}
                  alt={name}
                  className="mx-auto max-h-[70vh] w-auto object-contain"
                />
              ) : previewKind === "pdf" ? (
                <iframe
                  src={url}
                  title={name}
                  className="h-[70vh] w-full bg-white"
                />
              ) : (
                <div className="flex h-[200px] flex-col items-center justify-center gap-2 px-6 text-center">
                  <FileText className="h-8 w-8 text-zinc-400" />
                  <p className="text-sm text-zinc-600">
                    Pratinjau tidak tersedia untuk jenis berkas ini.
                  </p>
                  <p className="text-xs text-zinc-400">
                    Buka di tab baru untuk melihat atau mengunduh.
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-9 px-4 text-sm"
                onClick={() => setOpen(false)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                className="h-9 px-4 text-sm"
                onClick={() =>
                  window.open(url, "_blank", "noopener,noreferrer")
                }
              >
                <ExternalLink className="h-3.5 w-3.5" /> Buka di tab baru
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}

export function attachmentKind(
  name: string,
  mimeType?: string | null,
): "image" | "pdf" | "other" {
  const mime = (mimeType ?? "").toLowerCase();
  if (
    mime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name)
  )
    return "image";
  if (mime === "application/pdf" || /\.pdf$/i.test(name)) return "pdf";
  return "other";
}

export function AttachmentList({
  attachments,
}: {
  attachments: ExpenseAttachment[];
}) {
  if (!attachments.length)
    return <p className="text-sm text-zinc-500">Belum ada lampiran.</p>;
  return (
    <div className="space-y-2">
      {attachments.map((file) => (
        <FileRow
          key={file.id}
          name={file.fileName}
          size={file.size}
          mimeType={file.mimeType}
          url={file.url}
          badge={<SoftBadge tone="success">Terunggah</SoftBadge>}
        />
      ))}
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-3 text-sm text-zinc-900">
      <span
        onClick={(e) => {
          e.preventDefault();
          onChange(!checked);
        }}
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border",
          checked
            ? "border-zinc-900 bg-zinc-900 text-white"
            : "border-zinc-300 bg-white",
        )}
      >
        {checked ? <Check className="h-3 w-3" /> : null}
      </span>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {children}
    </label>
  );
}
