import { ExpenseActor, ExpenseAuthError, requireSuper } from "./access";
import { EXPENSE_CATEGORIES } from "./constants";
import { prisma } from "@/lib/db/prisma";

export interface ExpenseSettingsDto {
  approvalThreshold: number;
  lpjDueDays: number;
  blockOnOverdueLpj: boolean;
  categories: string[];
  /** R09: transaksi sebelum tanggal ini ditolak. */
  openingDate: string | null;
  /** R09: tanggal terakhir input di sistem lama. */
  closingDate: string | null;
}

const DEFAULTS: ExpenseSettingsDto = {
  approvalThreshold: 5_000_000,
  lpjDueDays: 7,
  blockOnOverdueLpj: false,
  categories: [...EXPENSE_CATEGORIES],
  openingDate: null,
  closingDate: null,
};

export async function getExpenseSettings(): Promise<ExpenseSettingsDto> {
  const rows = await prisma.expenseSetting.findMany();
  const map = new Map(rows.map((row) => [row.key, row.value]));

  const threshold = Number(map.get("approvalThreshold"));
  const dueDays = Number(map.get("lpjDueDays"));
  let categories = DEFAULTS.categories;
  try {
    const parsed = map.get("categories")
      ? JSON.parse(map.get("categories")!)
      : null;
    if (
      Array.isArray(parsed) &&
      parsed.every((item) => typeof item === "string") &&
      parsed.length
    )
      categories = parsed;
  } catch {
    // malformed setting falls back to defaults
  }

  const isoDate = (value?: string) =>
    value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

  return {
    openingDate: isoDate(map.get("openingDate")),
    closingDate: isoDate(map.get("closingDate")),
    approvalThreshold:
      Number.isFinite(threshold) && threshold >= 0
        ? threshold
        : DEFAULTS.approvalThreshold,
    lpjDueDays:
      Number.isFinite(dueDays) && dueDays > 0 ? dueDays : DEFAULTS.lpjDueDays,
    blockOnOverdueLpj: map.get("blockOnOverdueLpj") === "true",
    categories,
  };
}

export async function updateExpenseSettings(
  actor: ExpenseActor,
  input: Partial<ExpenseSettingsDto>,
) {
  requireSuper(actor);

  const updates: { key: string; value: string }[] = [];
  const raw = input as Partial<Record<keyof ExpenseSettingsDto, unknown>>;

  if (input.approvalThreshold !== undefined) {
    if (
      typeof input.approvalThreshold !== "number" ||
      !Number.isFinite(input.approvalThreshold) ||
      input.approvalThreshold < 0
    )
      throw new ExpenseAuthError("Batas persetujuan tidak valid", 400);
    updates.push({
      key: "approvalThreshold",
      value: String(input.approvalThreshold),
    });
  }
  if (input.lpjDueDays !== undefined) {
    if (
      typeof input.lpjDueDays !== "number" ||
      !Number.isFinite(input.lpjDueDays) ||
      input.lpjDueDays <= 0
    )
      throw new ExpenseAuthError("Tenggat LPJ tidak valid", 400);
    updates.push({ key: "lpjDueDays", value: String(input.lpjDueDays) });
  }
  if (input.blockOnOverdueLpj !== undefined) {
    if (typeof input.blockOnOverdueLpj !== "boolean")
      throw new ExpenseAuthError("Pengaturan blokir tidak valid", 400);
    updates.push({
      key: "blockOnOverdueLpj",
      value: String(input.blockOnOverdueLpj),
    });
  }
  if (
    raw.openingDate !== undefined &&
    raw.openingDate !== null &&
    (typeof raw.openingDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(raw.openingDate))
  ) {
    throw new ExpenseAuthError("Tanggal opening tidak valid", 400);
  }
  if (
    raw.closingDate !== undefined &&
    raw.closingDate !== null &&
    (typeof raw.closingDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(raw.closingDate))
  ) {
    throw new ExpenseAuthError("Tanggal closing tidak valid", 400);
  }
  if (
    typeof raw.openingDate === "string" &&
    typeof raw.closingDate === "string" &&
    raw.openingDate > raw.closingDate
  ) {
    throw new ExpenseAuthError(
      "Tanggal closing harus sama atau setelah tanggal opening",
      400,
    );
  }
  for (const key of ["openingDate", "closingDate"] as const) {
    const value = input[key];
    if (value === undefined) continue;
    updates.push({ key, value: value ?? "" });
  }
  if (input.categories !== undefined) {
    if (
      !Array.isArray(input.categories) ||
      !input.categories.every((name) => typeof name === "string")
    )
      throw new ExpenseAuthError("Kategori tidak valid", 400);
    const categories = [
      ...new Set(input.categories.map((name) => name.trim()).filter(Boolean)),
    ];
    if (!categories.length)
      throw new ExpenseAuthError("Minimal satu kategori diperlukan", 400);
    if (categories.some((name) => name.length > 80))
      throw new ExpenseAuthError("Nama kategori terlalu panjang", 400);
    updates.push({ key: "categories", value: JSON.stringify(categories) });
  }

  await prisma.$transaction(
    updates.map((row) =>
      prisma.expenseSetting.upsert({
        where: { key: row.key },
        create: row,
        update: { value: row.value },
      }),
    ),
  );
  return getExpenseSettings();
}
