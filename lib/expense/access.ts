import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { NextRequest } from "next/server";
import {
  EXPENSE_ADMIN_ROLES,
  EXPENSE_APPROVER_ROLES,
  EXPENSE_DIRECTOR_ROLES,
  EXPENSE_FINANCE_ADMIN_ROLES,
  EXPENSE_KEPSEK_ROLES,
  EXPENSE_TREASURER_ROLES,
} from "./constants";

export interface ExpenseActor {
  id: string; // UserData id (falls back to auth user id)
  userId: string;
  name: string;
  role: string;
  rawRole: string;
  unit: string | null;
}

const norm = (value?: string | null) => (value ?? "").trim().toLowerCase();

export function isTreasurer(actor: ExpenseActor) {
  return EXPENSE_TREASURER_ROLES.includes(norm(actor.role));
}

export function isKepalaSekolah(actor: ExpenseActor) {
  return EXPENSE_KEPSEK_ROLES.includes(norm(actor.role));
}

export function isDirector(actor: ExpenseActor) {
  return EXPENSE_DIRECTOR_ROLES.includes(norm(actor.role));
}

/** Admin Keuangan dan Admin: pencairan, verifikasi bon/LPJ. */
export function isFinanceAdmin(actor: ExpenseActor) {
  return (
    EXPENSE_FINANCE_ADMIN_ROLES.includes(norm(actor.role)) ||
    EXPENSE_ADMIN_ROLES.includes(norm(actor.role))
  );
}

export function isSuper(actor: ExpenseActor) {
  return EXPENSE_ADMIN_ROLES.includes(norm(actor.role));
}

/** Everyone who may read across units: Direktur, Admin Keuangan, Admin. Kepala Sekolah is unit-scoped. */
export function canCrossUnit(actor: ExpenseActor) {
  return isDirector(actor) || isFinanceAdmin(actor);
}

/** Everyone who may review a request: Kepala Sekolah, Direktur, Admin Keuangan, Admin. */
export function canApprove(actor: ExpenseActor) {
  return EXPENSE_APPROVER_ROLES.includes(norm(actor.role));
}

export class ExpenseAuthError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

/** Resolve the signed-in user into an actor. Throws 401 when there is no session. */
export async function getExpenseActor(
  request: NextRequest,
): Promise<ExpenseActor> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) throw new ExpenseAuthError("Sesi tidak ditemukan", 401);

  const userData = await prisma.userData.findFirst({
    where: { userId: session.user.id },
    include: { role: true, major: true },
  });

  const role = userData?.role?.name || session.user.role || "user";
  return {
    id: userData?.id || session.user.id,
    userId: session.user.id,
    name: userData?.name || session.user.name || session.user.email || "User",
    role,
    rawRole: role,
    unit: userData?.major?.name ?? null,
  };
}

export function requireTreasurer(actor: ExpenseActor) {
  if (!isTreasurer(actor))
    throw new ExpenseAuthError(
      "Hanya Bendahara Pengeluaran yang bisa melakukan tindakan ini",
    );
}

/** PRD §3/R01: Bendahara Pengeluaran membuat/mengubah; Direktur, Admin Keuangan, dan Admin boleh atas nama (audit on behalf). */
export function requireTreasurerOrSupport(actor: ExpenseActor) {
  if (!isTreasurer(actor) && !isDirector(actor) && !isFinanceAdmin(actor)) {
    throw new ExpenseAuthError(
      "Hanya Bendahara Pengeluaran (atau Direktur/Admin Keuangan atas nama) yang bisa melakukan tindakan ini",
    );
  }
}

/** Kepala Sekolah (atau Admin/Direktur atas nama) yang meneruskan ke Direktur. */
export function requireSubmitter(actor: ExpenseActor) {
  // PRD §3: Kepala Sekolah meneruskan; Admin Keuangan dan Admin boleh atas nama. Direktur memutuskan langsung.
  if (!isKepalaSekolah(actor) && !isFinanceAdmin(actor)) {
    throw new ExpenseAuthError(
      "Hanya Kepala Sekolah yang bisa meneruskan ke Direktur",
    );
  }
}

export function requireDirector(actor: ExpenseActor) {
  if (!isDirector(actor))
    throw new ExpenseAuthError("Hanya Direktur yang bisa memutuskan");
}

export function requireApprover(actor: ExpenseActor) {
  if (!canApprove(actor))
    throw new ExpenseAuthError(
      "Hanya Kepala Sekolah, Direktur, atau Admin Keuangan yang bisa melakukan tindakan ini",
    );
}

export function requireFinanceAdmin(actor: ExpenseActor) {
  if (!isFinanceAdmin(actor))
    throw new ExpenseAuthError(
      "Hanya Admin Keuangan yang bisa mencatat pencairan dan verifikasi",
    );
}

export function requireAdmin(actor: ExpenseActor) {
  if (!isSuper(actor))
    throw new ExpenseAuthError("Hanya Admin yang bisa melakukan tindakan ini");
}

export const requireSuper = requireAdmin;

/** Direktur, Admin Keuangan, dan Admin melihat semua unit; Bendahara dan Kepala Sekolah terikat unitnya. */
export function visibilityFilter(actor: ExpenseActor): {
  unit?: string;
  treasurerId?: string;
} {
  if (canCrossUnit(actor)) return {};
  return actor.unit ? { unit: actor.unit } : { treasurerId: actor.id };
}

/** Days allowed between disbursement and LPJ submission. */
export async function lpjDueDays(): Promise<number> {
  const setting = await prisma.expenseSetting.findUnique({
    where: { key: "lpjDueDays" },
  });
  const parsed = Number(setting?.value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 7;
}
