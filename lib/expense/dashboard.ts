import {
  canApprove,
  canCrossUnit,
  ExpenseActor,
  visibilityFilter,
} from "./access";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/prisma/generated/client";

const num = (value: Prisma.Decimal | null | undefined) => Number(value ?? 0);

export interface ExpenseDashboardMonthRow {
  year: number;
  month: number;
  requested: number;
  disbursed: number;
  receipts: number;
  count: number;
}

export interface ExpenseDashboardUnitRow {
  unit: string;
  budget: number;
  requested: number;
  disbursed: number;
  receipts: number;
  count: number;
}

export interface ExpenseDashboardUnitMonthRow {
  unit: string;
  year: number;
  month: number;
  requested: number;
}

/** PRD §7 tabel pengajuan: Pengajuan · Anggaran · Ajuan · Realisasi · Status. */
export interface ExpenseDashboardRequestRow {
  id: string;
  number: string;
  name: string;
  unit: string;
  status: string;
  createdAt: string;
  budget: number;
  requested: number;
  receipts: number;
}

export interface ExpenseDashboardResult {
  summary: {
    requested: number;
    approved: number;
    disbursed: number;
    receipts: number;
    count: number;
    budget: number;
    unaccounted: number;
  };
  byMonth: ExpenseDashboardMonthRow[];
  byUnit: ExpenseDashboardUnitRow[];
  byUnitMonthly: ExpenseDashboardUnitMonthRow[];
  requests: ExpenseDashboardRequestRow[];
  /** Panel "Perlu keputusan": pengajuan Diajukan dan akun anggaran menunggu pengesahan. */
  pending: { requests: number; budgets: number };
}

const periodKey = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth() + 1}`;

/** Aggregate expense requests per month and per unit within a period. Scoped by role. */
export async function expenseDashboard(
  actor: ExpenseActor,
  searchParams: URLSearchParams,
): Promise<ExpenseDashboardResult> {
  const where: Prisma.ExpenseRequestWhereInput = { ...visibilityFilter(actor) };

  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (from || to) {
    where.createdAt = {};
    if (from)
      (where.createdAt as Prisma.DateTimeFilter).gte = new Date(
        `${from}T00:00:00.000Z`,
      );
    if (to)
      (where.createdAt as Prisma.DateTimeFilter).lte = new Date(
        `${to}T23:59:59.999Z`,
      );
  }

  // Unit filter is only honored for approvers; a treasurer is always pinned to their own unit.
  const unit = searchParams.get("unit");
  const scopedUnit = unit && canCrossUnit(actor) ? unit : undefined;
  if (scopedUnit) where.unit = scopedUnit;

  const rows = await prisma.expenseRequest.findMany({
    where,
    select: {
      id: true,
      number: true,
      name: true,
      unit: true,
      status: true,
      createdAt: true,
      totalRequested: true,
      totalApproved: true,
      budgetAccount: { select: { amount: true } },
      disbursements: { select: { amount: true } },
      receipts: { select: { amount: true, status: true } },
      settlements: { select: { amount: true, type: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const accountWhere: Prisma.ExpenseBudgetAccountWhereInput = {
    status: "DIANGGARKAN",
  };
  if (scopedUnit) accountWhere.unit = scopedUnit;
  else if (!canCrossUnit(actor) && actor.unit) accountWhere.unit = actor.unit;
  const accounts = await prisma.expenseBudgetAccount.findMany({
    where: accountWhere,
    select: { unit: true, amount: true },
  });

  const budgetTotal = accounts.reduce(
    (sum, account) => sum + num(account.amount),
    0,
  );
  const budgetByUnit = new Map<string, number>();
  for (const account of accounts)
    budgetByUnit.set(
      account.unit,
      (budgetByUnit.get(account.unit) ?? 0) + num(account.amount),
    );

  const summary = {
    requested: 0,
    approved: 0,
    disbursed: 0,
    receipts: 0,
    count: rows.length,
    budget: budgetTotal,
    unaccounted: 0,
  };
  const monthMap = new Map<string, ExpenseDashboardMonthRow>();
  const unitMap = new Map<string, ExpenseDashboardUnitRow>();
  const unitMonthMap = new Map<string, ExpenseDashboardUnitMonthRow>();

  for (const row of rows) {
    const requested = num(row.totalRequested);
    const approved = num(row.totalApproved);
    const disbursed = row.disbursements.reduce(
      (sum, d) => sum + num(d.amount),
      0,
    );
    const receipts = row.receipts.reduce((sum, r) => sum + num(r.amount), 0);
    const year = row.createdAt.getFullYear();
    const month = row.createdAt.getMonth() + 1;
    const key = periodKey(row.createdAt);

    summary.requested += requested;
    summary.approved += approved;
    summary.disbursed += disbursed;
    summary.receipts += receipts;

    // PRD §7: dana cair − bon valid − kembalian untuk pengajuan yang belum Selesai.
    if (row.status !== "COMPLETED" && row.status !== "CANCELLED") {
      const validReceipts = row.receipts
        .filter((r) => r.status !== "NEED_FIX")
        .reduce((sum, r) => sum + num(r.amount), 0);
      const change = row.settlements
        .filter((s) => s.type === "RETURN_CHANGE")
        .reduce((sum, s) => sum + num(s.amount), 0);
      summary.unaccounted += disbursed - validReceipts - change;
    }

    const monthRow = monthMap.get(key) ?? {
      year,
      month,
      requested: 0,
      disbursed: 0,
      receipts: 0,
      count: 0,
    };
    monthRow.requested += requested;
    monthRow.disbursed += disbursed;
    monthRow.receipts += receipts;
    monthRow.count += 1;
    monthMap.set(key, monthRow);

    const unitRow = unitMap.get(row.unit) ?? {
      unit: row.unit,
      budget: budgetByUnit.get(row.unit) ?? 0,
      requested: 0,
      disbursed: 0,
      receipts: 0,
      count: 0,
    };
    unitRow.requested += requested;
    unitRow.disbursed += disbursed;
    unitRow.receipts += receipts;
    unitRow.count += 1;
    unitMap.set(row.unit, unitRow);

    const unitMonthKey = `${row.unit}::${key}`;
    const unitMonthRow = unitMonthMap.get(unitMonthKey) ?? {
      unit: row.unit,
      year,
      month,
      requested: 0,
    };
    unitMonthRow.requested += requested;
    unitMonthMap.set(unitMonthKey, unitMonthRow);
  }

  // Unit dengan anggaran tapi belum ada pengajuan tetap muncul di perbandingan.
  for (const [accountUnit, amount] of budgetByUnit) {
    if (!unitMap.has(accountUnit))
      unitMap.set(accountUnit, {
        unit: accountUnit,
        budget: amount,
        requested: 0,
        disbursed: 0,
        receipts: 0,
        count: 0,
      });
  }

  const byMonth = [...monthMap.values()].sort(
    (a, b) => a.year - b.year || a.month - b.month,
  );
  const byUnit = [...unitMap.values()].sort(
    (a, b) => b.requested - a.requested,
  );
  const byUnitMonthly = [...unitMonthMap.values()].sort(
    (a, b) =>
      a.year - b.year || a.month - b.month || a.unit.localeCompare(b.unit),
  );

  const requests = rows.slice(0, 50).map((row) => ({
    id: row.id,
    number: row.number,
    name: row.name,
    unit: row.unit,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    budget: num(row.budgetAccount?.amount),
    requested: num(row.totalRequested),
    receipts: row.receipts.reduce((sum, r) => sum + num(r.amount), 0),
  }));

  const pending = await pendingDecisions(actor, scopedUnit);

  return { summary, byMonth, byUnit, byUnitMonthly, requests, pending };
}

/** PRD §7 panel Perlu keputusan. Admin & Admin Keuangan melihat antrean; Bendahara/Kepala Sekolah tidak perlu panel. */
async function pendingDecisions(actor: ExpenseActor, unit?: string) {
  if (!canApprove(actor)) return { requests: 0, budgets: 0 };
  const scopeUnit =
    unit ?? (!canCrossUnit(actor) ? (actor.unit ?? undefined) : undefined);
  const [requests, budgets] = await Promise.all([
    prisma.expenseRequest.count({
      where: { status: "SUBMITTED", ...(scopeUnit ? { unit: scopeUnit } : {}) },
    }),
    prisma.expenseBudgetAccount.count({
      where: {
        status: "DISUSUN",
        submittedAt: { not: null },
        ...(scopeUnit ? { unit: scopeUnit } : {}),
      },
    }),
  ]);
  return { requests, budgets };
}
