"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import * as React from "react";
import { Button } from "./ui";

export interface PromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  input?: boolean;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: (value: string) => void | Promise<void>;
}

/** Dialog input/konfirmasi pengganti window.prompt/confirm. */
export function PromptDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  required = false,
  input = true,
  confirmLabel = "Simpan",
  destructive = false,
  loading = false,
  onConfirm,
}: PromptDialogProps) {
  const [value, setValue] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setValue("");
      setError("");
    }
  }, [open]);

  const submit = async () => {
    const trimmed = value.trim();
    if (input && required && !trimmed) {
      setError("Kolom ini wajib diisi");
      return;
    }
    await onConfirm(trimmed);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {input ? (
          <div className="space-y-2">
            {label ? (
              <label
                className="text-sm font-medium text-zinc-900"
                htmlFor="prompt-dialog-input"
              >
                {label}
              </label>
            ) : null}
            <Textarea
              id="prompt-dialog-input"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError("");
              }}
              placeholder={placeholder}
              aria-invalid={Boolean(error)}
            />
            {error ? <p className="text-xs text-red-600">{error}</p> : null}
          </div>
        ) : null}
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Batal
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            loading={loading}
            onClick={() => void submit()}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
