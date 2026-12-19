import { ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENT_SIZE } from "./constants";

/**
 * Penyimpanan berkas pengeluaran memakai file server bersama
 * (NEXT_PUBLIC_FILESERVER_URL, respons `{ fileUrl }`), bukan disk lokal.
 */
const FILESERVER_URL =
  process.env.EXPENSE_FILESERVER_URL ??
  process.env.NEXT_PUBLIC_FILESERVER_URL ??
  "https://file.santosatech.id/api/upload";

export interface StoredFile {
  /** URL absolut berkas di file server. */
  key: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
}

export class ExpenseFileError extends Error {}

const isExternalUrl = (value: string) => /^https?:\/\//i.test(value);

/** Only URLs returned by the configured file server may be stored as attachments. */
export function isAllowedFileUrl(value: string): boolean {
  if (!isExternalUrl(value)) return false;
  try {
    return new URL(value).origin === new URL(FILESERVER_URL).origin;
  } catch {
    return false;
  }
}

export async function storeUpload(file: File): Promise<StoredFile> {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
    throw new ExpenseFileError("Format file harus JPG, PNG, atau PDF");
  }
  if (file.size > MAX_ATTACHMENT_SIZE) {
    throw new ExpenseFileError("Ukuran file maksimal 1 MB");
  }

  const form = new FormData();
  form.append("file", file, file.name || "bukti");

  let response: Response;
  try {
    response = await fetch(FILESERVER_URL, { method: "POST", body: form });
  } catch {
    throw new ExpenseFileError("File server tidak dapat dihubungi");
  }
  if (!response.ok)
    throw new ExpenseFileError("Gagal mengunggah berkas ke file server");

  const payload = (await response.json().catch(() => null)) as {
    fileUrl?: string;
    url?: string;
  } | null;
  const fileUrl = payload?.fileUrl ?? payload?.url;
  if (!fileUrl || !isExternalUrl(fileUrl))
    throw new ExpenseFileError(
      "File server tidak mengembalikan URL berkas yang valid",
    );

  return {
    key: fileUrl,
    fileName: file.name || "bukti",
    mimeType: file.type,
    size: file.size,
    url: fileUrl,
  };
}
