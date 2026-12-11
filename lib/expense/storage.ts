import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENT_SIZE } from "./constants";

const UPLOAD_DIR = process.env.EXPENSE_UPLOAD_DIR || path.join(process.cwd(), "uploads", "expense");

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

export interface StoredFile {
  key: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
}

export class ExpenseFileError extends Error {}

export async function storeUpload(file: File): Promise<StoredFile> {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
    throw new ExpenseFileError("Format file harus JPG, PNG, atau PDF");
  }
  if (file.size > MAX_ATTACHMENT_SIZE) {
    throw new ExpenseFileError("Ukuran file maksimal 10 MB");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const key = `${randomUUID()}.${EXT_BY_MIME[file.type]}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, key), buffer);

  return {
    key,
    fileName: file.name || key,
    mimeType: file.type,
    size: file.size,
    url: `/api/expense/files/${key}`,
  };
}

/** Read a stored file by key. Rejects path traversal. */
export async function readUpload(key: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!/^[a-zA-Z0-9-]+\.(jpg|png|pdf)$/.test(key)) return null;
  try {
    const buffer = await readFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, key));
    const ext = key.split(".").pop();
    const mimeType = ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : "image/jpeg";
    return { buffer, mimeType };
  } catch {
    return null;
  }
}
