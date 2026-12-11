import { ExpenseActor, ExpenseAuthError, requireSuper } from "./access";
import { EXPENSE_CATEGORIES } from "./constants";
import { prisma } from "@/lib/prisma";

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
    const parsed = map.get("categories") ? JSON.parse(map.get("categories")!) : null;
    if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string") && parsed.length) categories = parsed;
  } catch {
    // malformed setting falls back to defaults
  }

  const isoDate = (value?: string) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);

  return {
    openingDate: isoDate(map.get("openingDate")),
    closingDate: isoDate(map.get("closingDate")),
    approvalThreshold: Number.isFinite(threshold) && threshold >= 0 ? threshold : DEFAULTS.approvalThreshold,
    lpjDueDays: Number.isFinite(dueDays) && dueDays > 0 ? dueDays : DEFAULTS.lpjDueDays,
    blockOnOverdueLpj: map.get("blockOnOverdueLpj") === "true",
    categories,
  };
}

export async function updateExpenseSettings(actor: ExpenseActor, input: Partial<ExpenseSettingsDto>) {
  requireSuper(actor);

  if (input.approvalThreshold !== undefined) {
    if (!Number.isFinite(input.approvalThreshold) || input.approvalThreshold < 0) throw new ExpenseAuthError("Batas persetujuan tidak valid", 400);
    await prisma.expenseSetting.upsert({ where: { key: "approvalThreshold" }, create: { key: "approvalThreshold", value: String(input.approvalThreshold) }, update: { value: String(input.approvalThreshold) } });
  }
  if (input.lpjDueDays !== undefined) {
    if (!Number.isFinite(input.lpjDueDays) || input.lpjDueDays <= 0) throw new ExpenseAuthError("Tenggat LPJ tidak valid", 400);
    await prisma.expenseSetting.upsert({ where: { key: "lpjDueDays" }, create: { key: "lpjDueDays", value: String(input.lpjDueDays) }, update: { value: String(input.lpjDueDays) } });
  }
  if (input.blockOnOverdueLpj !== undefined) {
    await prisma.expenseSetting.upsert({ where: { key: "blockOnOverdueLpj" }, create: { key: "blockOnOverdueLpj", value: String(input.blockOnOverdueLpj) }, update: { value: String(input.blockOnOverdueLpj) } });
  }
  for (const key of ["openingDate", "closingDate"] as const) {
    const value = input[key];
    if (value === undefined) continue;
    if (value !== null && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ExpenseAuthError("Tanggal opening/closing tidak valid", 400);
    await prisma.expenseSetting.upsert({ where: { key }, create: { key, value: value ?? "" }, update: { value: value ?? "" } });
  }
  if (input.categories !== undefined) {
    const categories = input.categories.map((name) => name.trim()).filter(Boolean);
    if (!categories.length) throw new ExpenseAuthError("Minimal satu kategori diperlukan", 400);
    await prisma.expenseSetting.upsert({ where: { key: "categories" }, create: { key: "categories", value: JSON.stringify(categories) }, update: { value: JSON.stringify(categories) } });
  }

  return getExpenseSettings();
}
