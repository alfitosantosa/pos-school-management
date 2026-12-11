import { canApprove, ExpenseActor, visibilityFilter } from "./access";
import { prisma } from "@/lib/prisma";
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

export interface ExpenseDashboardResult {
  summary: { requested: number; approved: number; disbursed: number; receipts: number; count: number };
  byMonth: ExpenseDashboardMonthRow[];
  byUnit: ExpenseDashboardUnitRow[];
  byUnitMonthly: ExpenseDashboardUnitMonthRow[];
}

const periodKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

/** Aggregate expense requests per month and per unit within a period. Scoped by role. */
export async function expenseDashboard(actor: ExpenseActor, searchParams: URLSearchParams): Promise<ExpenseDashboardResult> {
  const where: Prisma.ExpenseRequestWhereInput = { ...visibilityFilter(actor) };

  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (from || to) {
    where.createdAt = {};
    if (from) (where.createdAt as Prisma.DateTimeFilter).gte = new Date(`${from}T00:00:00.000Z`);
    if (to) (where.createdAt as Prisma.DateTimeFilter).lte = new Date(`${to}T23:59:59.999Z`);
  }

  // Unit filter is only honored for approvers; a treasurer is always pinned to their own unit.
  const unit = searchParams.get("unit");
  if (unit && canApprove(actor)) where.unit = unit;

  const rows = await prisma.expenseRequest.findMany({
    where,
    select: {
      unit: true,
      createdAt: true,
      totalRequested: true,
      totalApproved: true,
      disbursements: { select: { amount: true } },
      receipts: { select: { amount: true } },
    },
  });

  const summary = { requested: 0, approved: 0, disbursed: 0, receipts: 0, count: rows.length };
  const monthMap = new Map<string, ExpenseDashboardMonthRow>();
  const unitMap = new Map<string, ExpenseDashboardUnitRow>();
  const unitMonthMap = new Map<string, ExpenseDashboardUnitMonthRow>();

  for (const row of rows) {
    const requested = num(row.totalRequested);
    const approved = num(row.totalApproved);
    const disbursed = row.disbursements.reduce((sum, d) => sum + num(d.amount), 0);
    const receipts = row.receipts.reduce((sum, r) => sum + num(r.amount), 0);
    const year = row.createdAt.getFullYear();
    const month = row.createdAt.getMonth() + 1;
    const key = periodKey(row.createdAt);

    summary.requested += requested;
    summary.approved += approved;
    summary.disbursed += disbursed;
    summary.receipts += receipts;

    const monthRow = monthMap.get(key) ?? { year, month, requested: 0, disbursed: 0, receipts: 0, count: 0 };
    monthRow.requested += requested;
    monthRow.disbursed += disbursed;
    monthRow.receipts += receipts;
    monthRow.count += 1;
    monthMap.set(key, monthRow);

    const unitRow = unitMap.get(row.unit) ?? { unit: row.unit, requested: 0, disbursed: 0, receipts: 0, count: 0 };
    unitRow.requested += requested;
    unitRow.disbursed += disbursed;
    unitRow.receipts += receipts;
    unitRow.count += 1;
    unitMap.set(row.unit, unitRow);

    const unitMonthKey = `${row.unit}::${key}`;
    const unitMonthRow = unitMonthMap.get(unitMonthKey) ?? { unit: row.unit, year, month, requested: 0 };
    unitMonthRow.requested += requested;
    unitMonthMap.set(unitMonthKey, unitMonthRow);
  }

  const byMonth = [...monthMap.values()].sort((a, b) => a.year - b.year || a.month - b.month);
  const byUnit = [...unitMap.values()].sort((a, b) => b.requested - a.requested);
  const byUnitMonthly = [...unitMonthMap.values()].sort((a, b) => a.year - b.year || a.month - b.month || a.unit.localeCompare(b.unit));

  return { summary, byMonth, byUnit, byUnitMonthly };
}
