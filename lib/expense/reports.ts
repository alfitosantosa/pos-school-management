import { canCrossUnit, ExpenseActor, visibilityFilter } from "./access";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/prisma/generated/client";
import { money } from "./money";

const num = (value: Prisma.Decimal | null | undefined) => Number(value ?? 0);

export interface ReportRow {
  id: string;
  number: string;
  name: string;
  category: string;
  unit: string;
  treasurerName: string;
  status: string;
  createdAt: string;
  budget: number;
  requested: number;
  approved: number;
  disbursed: number;
  receipts: number;
  change: number;
  remaining: number;
}

export interface ReportResult {
  rows: ReportRow[];
  summary: {
    count: number;
    budget: number;
    requested: number;
    approved: number;
    disbursed: number;
    receipts: number;
    change: number;
    remaining: number;
  };
  filters: {
    from: string | null;
    to: string | null;
    unit: string | null;
    category: string | null;
  };
}

/** Report query for FR-33: per unit/category/period, no pagination (export needs every row). */
export async function reportExpenseRequests(
  actor: ExpenseActor,
  searchParams: URLSearchParams,
): Promise<ReportResult> {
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
  const category = searchParams.get("category");
  if (category) where.category = category;
  const unit = searchParams.get("unit");
  if (unit) {
    if (canCrossUnit(actor)) where.unit = unit;
    else if (actor.unit && unit !== actor.unit)
      return {
        rows: [],
        summary: {
          count: 0,
          budget: 0,
          requested: 0,
          approved: 0,
          disbursed: 0,
          receipts: 0,
          change: 0,
          remaining: 0,
        },
        filters: { from, to, unit: null, category },
      };
  }
  const status = searchParams.get("status");
  if (status)
    where.status = status.includes(",") ? { in: status.split(",") } : status;
  const search = searchParams.get("search")?.trim();
  if (search)
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { number: { contains: search, mode: "insensitive" } },
      { treasurerName: { contains: search, mode: "insensitive" } },
    ];

  const rows = await prisma.expenseRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      disbursements: { select: { amount: true } },
      receipts: { select: { amount: true } },
      settlements: { select: { amount: true, type: true } },
      budgetAccount: { select: { amount: true } },
    },
  });

  const data: ReportRow[] = rows.map((row) => {
    const disbursed = row.disbursements.reduce(
      (sum, d) => sum + num(d.amount),
      0,
    );
    const receipts = row.receipts.reduce((sum, r) => sum + num(r.amount), 0);
    const change = row.settlements
      .filter((s) => s.type === "RETURN_CHANGE")
      .reduce((sum, s) => sum + num(s.amount), 0);
    return {
      id: row.id,
      number: row.number,
      name: row.name,
      category: row.category,
      unit: row.unit,
      treasurerName: row.treasurerName,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      budget: num(row.budgetAccount?.amount),
      requested: num(row.totalRequested),
      approved: num(row.totalApproved),
      disbursed: money(disbursed),
      receipts: money(receipts),
      change: money(change),
      remaining: money(disbursed - receipts - change),
    };
  });

  const summary = data.reduce(
    (acc, row) => ({
      count: acc.count + 1,
      budget: acc.budget + row.budget,
      requested: acc.requested + row.requested,
      approved: acc.approved + row.approved,
      disbursed: acc.disbursed + row.disbursed,
      receipts: acc.receipts + row.receipts,
      change: acc.change + row.change,
      remaining: acc.remaining + row.remaining,
    }),
    {
      count: 0,
      budget: 0,
      requested: 0,
      approved: 0,
      disbursed: 0,
      receipts: 0,
      change: 0,
      remaining: 0,
    },
  );

  return { rows: data, summary, filters: { from, to, unit, category } };
}
