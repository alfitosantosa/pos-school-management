import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest } from "next/server";

export interface ExpenseActor {
  id: string; // UserData id (falls back to auth user id)
  userId: string;
  name: string;
  role: string;
  rawRole: string;
  unit: string | null;
}

import { EXPENSE_ADMIN_ROLES, EXPENSE_APPROVER_ROLES as APPROVER_ROLES, EXPENSE_TREASURER_ROLES as TREASURER_ROLES } from "./constants";
const DIRECTOR_ROLES = ["head of school", "direktur", "director"];

const norm = (value?: string | null) => (value ?? "").trim().toLowerCase();

export function isTreasurer(actor: ExpenseActor) {
  return TREASURER_ROLES.includes(norm(actor.role));
}

export function canApprove(actor: ExpenseActor) {
  return APPROVER_ROLES.includes(norm(actor.role));
}

export function isDirector(actor: ExpenseActor) {
  return DIRECTOR_ROLES.includes(norm(actor.role));
}

export function isSuper(actor: ExpenseActor) {
  return EXPENSE_ADMIN_ROLES.includes(norm(actor.role));
}

export class ExpenseAuthError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

/** Resolve the signed-in user into an actor. Throws 401 when there is no session. */
export async function getExpenseActor(request: NextRequest): Promise<ExpenseActor> {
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
  if (!isTreasurer(actor)) throw new ExpenseAuthError("Hanya Bendahara yang bisa melakukan tindakan ini");
}

export function requireApprover(actor: ExpenseActor) {
  if (!canApprove(actor)) throw new ExpenseAuthError("Hanya Bendahara Admin atau Direktur yang bisa melakukan tindakan ini");
}

export function requireAdmin(actor: ExpenseActor) {
  if (!isSuper(actor)) throw new ExpenseAuthError("Hanya Admin yang bisa mencatat pencairan dana");
}

export function requireSuper(actor: ExpenseActor) {
  if (!isSuper(actor)) throw new ExpenseAuthError("Hanya Admin yang bisa melakukan tindakan ini");
}

/** Treasurer sees only their own major's requests; approvers see every major. */
export function visibilityFilter(actor: ExpenseActor): { unit?: string; treasurerId?: string } {
  if (canApprove(actor)) return {};
  return actor.unit ? { unit: actor.unit } : { treasurerId: actor.id };
}

/** Approval threshold: requests above it need a Direktur decision. */
export async function approvalThreshold(): Promise<number> {
  const setting = await prisma.expenseSetting.findUnique({ where: { key: "approvalThreshold" } });
  const parsed = Number(setting?.value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 5_000_000;
}

/** Days allowed between disbursement and LPJ submission. */
export async function lpjDueDays(): Promise<number> {
  const setting = await prisma.expenseSetting.findUnique({ where: { key: "lpjDueDays" } });
  const parsed = Number(setting?.value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 7;
}
