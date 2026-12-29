"use server";
import {
  createPaginationResponse,
  extractPaginationParams,
} from "@/lib/api/pagination";
import {
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@/prisma/generated/client";
import { NextRequest, NextResponse } from "next/server";

//filter by date
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const fromdate = searchParams.get("fromdate");
  const todate = searchParams.get("todate");
  const requestedMajorId = searchParams.get("majorId");

  if (!fromdate || !todate) {
    return NextResponse.json(
      { error: "Missing fromdate or todate query parameters" },
      { status: 400 },
    );
  }

  try {
    const actor = await requireIncomeActor(request);
    const majorId = scopedMajorId(actor, requestedMajorId);
    const parseWibBoundary = (value: string, endOfDay: boolean) => {
      const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
      const parsed = dateOnly
        ? new Date(
            `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+07:00`,
          )
        : new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    };
    const startDate = parseWibBoundary(fromdate, false);
    const endDate = parseWibBoundary(todate, true);
    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Format tanggal tidak valid" },
        { status: 400 },
      );
    }

    const search = searchParams.get("search")?.trim();
    const status = searchParams.get("status")?.trim();
    const month = searchParams.get("month")?.trim();

    const where: Prisma.PaymentWhereInput = {
      createdAt: { gte: startDate, lte: endDate },
      ...(majorId ? { majorId } : {}),
      ...(status ? { status } : {}),
      ...(month ? { month } : {}),
      ...(search
        ? {
            OR: [
              { receiptNumber: { contains: search, mode: "insensitive" } },
              { month: { contains: search, mode: "insensitive" } },
              { status: { contains: search, mode: "insensitive" } },
              { notes: { contains: search, mode: "insensitive" } },
              { student: { name: { contains: search, mode: "insensitive" } } },
              { major: { name: { contains: search, mode: "insensitive" } } },
              {
                accountBank: {
                  OR: [
                    { accountName: { contains: search, mode: "insensitive" } },
                    { accountBank: { contains: search, mode: "insensitive" } },
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const include = {
      student: {
        include: {
          class: true,
        },
      },
      major: true,
      accountBank: true,
      createdBy: true,
      paymentItems: true,
    } satisfies Prisma.PaymentInclude;

    // Legacy callers get the full array; `page` opts into the paginated shape.
    if (!searchParams.has("page")) {
      const payments = await prisma.payment.findMany({
        where,
        include,
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json(payments);
    }

    const { page, limit, skip } = extractPaginationParams(searchParams);
    const sortDir: Prisma.SortOrder =
      searchParams.get("sortDir") === "desc" ? "desc" : "asc";
    const orderBy = ((): Prisma.PaymentOrderByWithRelationInput => {
      switch (searchParams.get("sortBy")) {
        case "student":
          return { student: { name: sortDir } };
        case "receiptNumber":
          return { receiptNumber: sortDir };
        case "month":
          return { month: sortDir };
        case "amount":
          return { amount: sortDir };
        case "accountBank":
          return { accountBank: { accountName: sortDir } };
        case "transferDate":
          return { transferDate: sortDir };
        case "paymentDate":
          return { paymentDate: sortDir };
        case "dueDate":
          return { dueDate: sortDir };
        case "createdAt":
          return { createdAt: sortDir };
        default:
          return { createdAt: "desc" };
      }
    })();

    const [payments, totalPayments, paidAggregate, pendingCount] =
      await prisma.$transaction([
        prisma.payment.findMany({ where, include, orderBy, skip, take: limit }),
        prisma.payment.count({ where }),
        prisma.payment.aggregate({
          where: { AND: [where, { status: "paid" }] },
          _count: true,
          _sum: { amount: true },
        }),
        prisma.payment.count({
          where: { AND: [where, { status: "pending" }] },
        }),
      ]);

    const paidCount = paidAggregate._count;
    const totalPaid = Number(paidAggregate._sum.amount ?? 0);

    return NextResponse.json({
      ...createPaginationResponse(payments, totalPayments, page, limit),
      summary: { totalPayments, paidCount, pendingCount, totalPaid },
    });
  } catch (error) {
    return incomeError(error);
  }
}
