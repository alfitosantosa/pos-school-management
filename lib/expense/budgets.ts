import { Prisma } from "@/prisma/generated/client";
import { prisma } from "@/lib/prisma";
import type { ExpenseBudgetAccount, ExpenseBudgetInput, BudgetStatus } from "@/app/(types)/types/expense-types";
import { ExpenseActor, ExpenseAuthError, canApprove, isDirector, isFinanceAdmin, isKepalaSekolah, isTreasurer, visibilityFilter } from "./access";
import { money } from "./money";

const decimal = (value: number) => new Prisma.Decimal(money(value));
const num = (value: Prisma.Decimal | null | undefined) => Number(value ?? 0);

/** Pengajuan yang masih memakai anggaran akun (PRD R08: Diajukan sampai LPJ). */
export const ACTIVE_REQUEST_STATUSES = ["SUBMITTED", "NEED_REVISION", "APPROVED", "DISBURSED", "IN_USE", "LPJ_SUBMITTED", "LPJ_REVISION"];

type AccountRow = Prisma.ExpenseBudgetAccountGetPayload<{ include: { requests: { select: { totalRequested: true; status: true } } } }>;

function toDto(account: AccountRow): ExpenseBudgetAccount {
  const requested = account.requests
    .filter((r) => ACTIVE_REQUEST_STATUSES.includes(r.status))
    .reduce((sum, r) => sum + num(r.totalRequested), 0);
  return {
    id: account.id,
    name: account.name,
    description: account.description,
    category: account.category,
    unit: account.unit,
    academicYear: account.academicYear,
    amount: account.amount.toString(),
    status: account.status as BudgetStatus,
    reviewNote: account.reviewNote,
    submittedById: account.submittedById,
    submittedByName: account.submittedByName,
    submittedAt: account.submittedAt?.toISOString() ?? null,
    endorsedById: account.endorsedById,
    endorsedByName: account.endorsedByName,
    endorsedAt: account.endorsedAt?.toISOString() ?? null,
    createdById: account.createdById,
    createdByName: account.createdByName,
    remaining: String(money(num(account.amount) - requested)),
    requested: String(requested),
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  };
}

const INCLUDE = { requests: { select: { totalRequested: true, status: true } } } satisfies Prisma.ExpenseBudgetAccountInclude;

export async function listBudgetAccounts(actor: ExpenseActor, searchParams: URLSearchParams) {
  const where: Prisma.ExpenseBudgetAccountWhereInput = { ...visibilityFilter(actor) };
  const status = searchParams.get("status");
  if (status) where.status = status;
  const academicYear = searchParams.get("academicYear");
  if (academicYear) where.academicYear = academicYear;
  const unit = searchParams.get("unit");
  if (unit && canApprove(actor)) where.unit = unit;
  const search = searchParams.get("search")?.trim();
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }
  const rows = await prisma.expenseBudgetAccount.findMany({ where, include: INCLUDE, orderBy: [{ academicYear: "desc" }, { createdAt: "desc" }] });
  return { data: rows.map(toDto) };
}

/** Akun yang boleh dipilih saat membuat pengajuan (FR-A4). */
export async function listSelectableAccounts(actor: ExpenseActor) {
  const where: Prisma.ExpenseBudgetAccountWhereInput = { status: "DIANGGARKAN" };
  if (actor.unit) where.unit = actor.unit;
  const rows = await prisma.expenseBudgetAccount.findMany({ where, include: INCLUDE, orderBy: [{ academicYear: "desc" }, { name: "asc" }] });
  return rows.map(toDto).filter((account) => Number(account.remaining) > 0);
}

export async function getBudgetAccount(id: string) {
  const account = await prisma.expenseBudgetAccount.findUnique({ where: { id }, include: INCLUDE });
  if (!account) throw new ExpenseAuthError("Akun anggaran tidak ditemukan", 404);
  return account;
}

function assertEditable(account: { status: string }) {
  if (account.status !== "DISUSUN") throw new ExpenseAuthError("Akun yang sudah dianggarkan terkunci", 400);
}

export async function createBudgetAccount(actor: ExpenseActor, input: ExpenseBudgetInput) {
  if (!isTreasurerOrReviewer(actor)) throw new ExpenseAuthError("Anda tidak berwenang menyusun anggaran");
  if (!input.name?.trim()) throw new ExpenseAuthError("Nama akun anggaran wajib diisi", 400);
  if (!input.academicYear?.trim()) throw new ExpenseAuthError("Tahun ajaran wajib diisi", 400);
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new ExpenseAuthError("Nominal anggaran harus lebih dari 0", 400);

  // Bendahara hanya menyusun untuk unitnya sendiri.
  const unit = actor.unit || input.unit;
  if (!unit) throw new ExpenseAuthError("Unit/sekolah wajib diisi", 400);
  const major = await resolveMajor(unit);

  const created = await prisma.expenseBudgetAccount.create({
    data: {
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      unit: major?.name ?? unit,
      majorId: major?.id ?? null,
      academicYear: input.academicYear.trim(),
      amount: decimal(input.amount),
      createdById: actor.id,
      createdByName: actor.name,
    },
    include: INCLUDE,
  });
  return toDto(created);
}

export async function updateBudgetAccount(actor: ExpenseActor, id: string, input: ExpenseBudgetInput) {
  if (!isTreasurerOrReviewer(actor)) throw new ExpenseAuthError("Anda tidak berwenang mengubah anggaran");
  const account = await getBudgetAccount(id);
  assertEditable(account);
  assertSameUnit(actor, account.unit);
  if (!input.name?.trim()) throw new ExpenseAuthError("Nama akun anggaran wajib diisi", 400);
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new ExpenseAuthError("Nominal anggaran harus lebih dari 0", 400);

  const updated = await prisma.expenseBudgetAccount.update({
    where: { id },
    data: {
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      academicYear: input.academicYear.trim(),
      amount: decimal(input.amount),
    },
    include: INCLUDE,
  });
  return toDto(updated);
}

/** Kepala Sekolah / Admin Keuangan / Admin meneruskan akun ke Direktur. */
export async function submitBudgetAccount(actor: ExpenseActor, id: string) {
  if (!isKepalaSekolah(actor) && !isFinanceAdmin(actor)) {
    throw new ExpenseAuthError("Hanya Kepala Sekolah atau Admin Keuangan yang bisa meneruskan anggaran");
  }
  const account = await getBudgetAccount(id);
  assertEditable(account);

  const updated = await prisma.expenseBudgetAccount.update({
    where: { id },
    data: { submittedById: actor.id, submittedByName: actor.name, submittedAt: new Date() },
    include: INCLUDE,
  });
  await notifyRoles(["Direktur", "Director"], `Anggaran ${updated.name} (${updated.unit}) menunggu pengesahan`, "/dashboard/expense/budget");
  return toDto(updated);
}

/** Direktur mengesahkan atau mengembalikan. Endorse memeriksa plafon unit (R08, mode blokir). */
export async function endorseBudgetAccount(actor: ExpenseActor, id: string, note?: string) {
  if (!isDirector(actor)) throw new ExpenseAuthError("Hanya Direktur yang bisa mengesahkan anggaran");
  const account = await getBudgetAccount(id);
  assertEditable(account);
  if (!account.submittedAt) throw new ExpenseAuthError("Anggaran belum diperiksa Kepala Sekolah", 400);

  const cap = await prisma.expenseUnitCap.findUnique({ where: { unit_academicYear: { unit: account.unit, academicYear: account.academicYear } } });
  if (cap) {
    const siblings = await prisma.expenseBudgetAccount.findMany({
      where: { unit: account.unit, academicYear: account.academicYear },
      select: { amount: true },
    });
    const total = siblings.reduce((sum, row) => sum + num(row.amount), 0);
    if (money(total) > num(cap.amount)) {
      throw new ExpenseAuthError(`Total akun unit melebihi plafon Rp ${money(num(cap.amount)).toLocaleString("id-ID")}`, 400);
    }
  }

  const updated = await prisma.expenseBudgetAccount.update({
    where: { id },
    data: {
      status: "DIANGGARKAN",
      endorsedById: actor.id,
      endorsedByName: actor.name,
      endorsedAt: new Date(),
      reviewNote: note?.trim() || null,
    },
    include: INCLUDE,
  });
  await notifyUnit(updated.unit, `Anggaran ${updated.name} sudah disahkan Direktur`, "/dashboard/expense/budget");
  return toDto(updated);
}

/** Direktur mengembalikan akun ke Bendahara dengan catatan (A14: tanpa status Ditolak). */
export async function returnBudgetAccount(actor: ExpenseActor, id: string, note: string) {
  if (!isDirector(actor)) throw new ExpenseAuthError("Hanya Direktur yang bisa mengembalikan anggaran");
  if (!note?.trim()) throw new ExpenseAuthError("Catatan pengembalian wajib diisi", 400);
  const account = await getBudgetAccount(id);
  assertEditable(account);

  const updated = await prisma.expenseBudgetAccount.update({
    where: { id },
    data: { submittedById: null, submittedByName: null, submittedAt: null, reviewNote: note.trim() },
    include: INCLUDE,
  });
  await notifyUnit(updated.unit, `Anggaran ${updated.name} dikembalikan: ${note.trim()}`, "/dashboard/expense/budget");
  return toDto(updated);
}

/** Plafon per unit per tahun ajaran (FR-A5). */
/** Hapus akun anggaran yang belum diteruskan dan belum dipakai pengajuan. */
export async function deleteBudgetAccount(actor: ExpenseActor, id: string) {
  if (!isTreasurerOrReviewer(actor)) throw new ExpenseAuthError("Anda tidak berwenang menghapus anggaran");
  const account = await getBudgetAccount(id);
  assertEditable(account);
  if (account.submittedAt) throw new ExpenseAuthError("Akun sedang menunggu pengesahan Direktur; minta dikembalikan dulu", 400);
  assertSameUnit(actor, account.unit);
  const used = await prisma.expenseRequest.count({ where: { budgetAccountId: id } });
  if (used > 0) throw new ExpenseAuthError("Akun sudah dipakai pengajuan sehingga tidak bisa dihapus", 400);
  await prisma.expenseBudgetAccount.delete({ where: { id } });
  return { id };
}

export async function setUnitCap(actor: ExpenseActor, input: { unit: string; academicYear: string; amount: number }) {
  if (!isDirector(actor)) throw new ExpenseAuthError("Hanya Direktur yang bisa mengatur plafon");
  if (!input.unit?.trim() || !input.academicYear?.trim()) throw new ExpenseAuthError("Unit dan tahun ajaran wajib diisi", 400);
  if (!Number.isFinite(input.amount) || input.amount < 0) throw new ExpenseAuthError("Plafon tidak valid", 400);
  const major = await resolveMajor(input.unit.trim());
  const unit = major?.name ?? input.unit.trim();
  const row = await prisma.expenseUnitCap.upsert({
    where: { unit_academicYear: { unit, academicYear: input.academicYear.trim() } },
    create: { unit, majorId: major?.id ?? null, academicYear: input.academicYear.trim(), amount: decimal(input.amount), updatedById: actor.id },
    update: { majorId: major?.id ?? null, amount: decimal(input.amount), updatedById: actor.id },
  });
  return { unit: row.unit, academicYear: row.academicYear, amount: row.amount.toString() };
}

/** Nama unit pengeluaran harus merujuk ke tabel majors bila sekolahnya terdaftar. */
async function resolveMajor(unit: string) {
  return prisma.major.findFirst({ where: { name: unit }, select: { id: true, name: true } });
}

export async function listUnitCaps(academicYear?: string) {
  const rows = await prisma.expenseUnitCap.findMany({
    where: academicYear ? { academicYear } : undefined,
    orderBy: [{ academicYear: "desc" }, { unit: "asc" }],
  });
  return rows.map((row) => ({ unit: row.unit, majorId: row.majorId, academicYear: row.academicYear, amount: row.amount.toString() }));
}

function isTreasurerOrReviewer(actor: ExpenseActor) {
  return isTreasurer(actor) || canApprove(actor);
}

function assertSameUnit(actor: ExpenseActor, unit: string) {
  if (canApprove(actor)) return;
  if (actor.unit !== unit) throw new ExpenseAuthError("Anda hanya bisa mengubah anggaran unit sendiri", 403);
}


async function notifyRoles(roles: string[], message: string, link: string) {
  const users = await prisma.userData.findMany({
    where: { role: { name: { in: roles, mode: "insensitive" } } },
    select: { userId: true },
  });
  const ids = users.map((row) => row.userId).filter((id): id is string => Boolean(id));
  if (!ids.length) return;
  await prisma.expenseNotification.createMany({ data: ids.map((userId) => ({ userId, message, link })) });
}

/** Bendahara Pengeluaran dan Kepala Sekolah unit terkait. */
async function notifyUnit(unit: string, message: string, link: string) {
  const users = await prisma.userData.findMany({
    where: {
      major: { name: unit },
      role: { name: { in: ["Bendahara", "Bendahara Pengeluaran", "Kepala Sekolah", "Head Of School"], mode: "insensitive" } },
    },
    select: { userId: true },
  });
  const ids = users.map((row) => row.userId).filter((id): id is string => Boolean(id));
  if (!ids.length) return;
  await prisma.expenseNotification.createMany({ data: ids.map((userId) => ({ userId, message, link })) });
}
