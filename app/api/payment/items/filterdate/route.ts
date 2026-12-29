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
  const status = searchParams.get("status");
  const isPaidParam = searchParams.get("isPaid");
  const skuType = searchParams.get("skuType");
  const classId = searchParams.get("classId");
  const month = searchParams.get("month");
  const year = searchParams.get("year");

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
      if (Number.isNaN(parsed.getTime())) return null;
      return parsed;
    };

    const startDate = fromdate ? parseWibBoundary(fromdate, false) : null;
    const endDate = todate ? parseWibBoundary(todate, true) : null;
    if ((fromdate && !startDate) || (todate && !endDate)) {
      return NextResponse.json(
        { error: "Format tanggal tidak valid" },
        { status: 400 },
      );
    }

    const studentWhere: Prisma.UserDataWhereInput = {
      ...(majorId ? { majorId } : {}),
      ...(classId ? { classId } : {}),
    };

    const search = searchParams.get("search")?.trim();

    const createdAtFilter: Prisma.DateTimeFilter = {};
    if (startDate) createdAtFilter.gte = startDate;
    if (endDate) createdAtFilter.lte = endDate;

    // Paid items belong to the payment date so totals match Data Pembayaran;
    // unpaid items belong to the date the bill was created.
    const dateClause: Prisma.PaymentItemsWhereInput =
      startDate || endDate
        ? {
            OR: [
              { isPaid: false, createdAt: createdAtFilter },
              { isPaid: true, paymentId: null, createdAt: createdAtFilter },
              { isPaid: true, payment: { createdAt: createdAtFilter } },
            ],
          }
        : {};

    const where: Prisma.PaymentItemsWhereInput = {
      ...dateClause,
      ...(Object.keys(studentWhere).length ? { student: studentWhere } : {}),
      ...(status ? { payment: { status } } : {}),
      ...(skuType ? { PaymentType: { skuType } } : {}),
      ...(isPaidParam !== null ? { isPaid: isPaidParam === "true" } : {}),
      ...(month ? { month } : {}),
      ...(year ? { year } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { skuType: { contains: search, mode: "insensitive" } },
              { month: { contains: search, mode: "insensitive" } },
              { year: { contains: search, mode: "insensitive" } },
              { student: { name: { contains: search, mode: "insensitive" } } },
              {
                PaymentType: {
                  name: { contains: search, mode: "insensitive" },
                },
              },
              {
                payment: {
                  receiptNumber: { contains: search, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };

    const include = {
      PaymentType: true,
      payment: true,
      student: {
        include: {
          class: true,
          major: true,
        },
      },
    } satisfies Prisma.PaymentItemsInclude;

    // Legacy callers get the full array; `page` opts into the paginated shape.
    if (!searchParams.has("page")) {
      const paymentItems = await prisma.paymentItems.findMany({
        where,
        include,
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json(paymentItems);
    }

    const { page, limit, skip } = extractPaginationParams(searchParams);
    const sortDir: Prisma.SortOrder =
      searchParams.get("sortDir") === "desc" ? "desc" : "asc";
    const orderBy = ((): Prisma.PaymentItemsOrderByWithRelationInput => {
      switch (searchParams.get("sortBy")) {
        case "class":
          return { student: { class: { name: sortDir } } };
        case "student":
          return { student: { name: sortDir } };
        case "name":
          return { name: sortDir };
        case "amount":
          return { amount: sortDir };
        case "quantity":
          return { quantity: sortDir };
        case "subtotal":
          return { subtotal: sortDir };
        case "month":
          return { month: sortDir };
        case "year":
          return { year: sortDir };
        case "isPaid":
          return { isPaid: sortDir };
        case "createdAt":
          return { createdAt: sortDir };
        case "updatedAt":
          return { updatedAt: sortDir };
        default:
          return { createdAt: "desc" };
      }
    })();

    const [paymentItems, totalItems, paidCount, subtotalAggregate] =
      await prisma.$transaction([
        prisma.paymentItems.findMany({
          where,
          include,
          orderBy,
          skip,
          take: limit,
        }),
        prisma.paymentItems.count({ where }),
        prisma.paymentItems.count({
          where: { AND: [where, { isPaid: true }] },
        }),
        prisma.paymentItems.aggregate({ where, _sum: { subtotal: true } }),
      ]);

    const totalSubtotal = Number(subtotalAggregate._sum.subtotal ?? 0);

    return NextResponse.json({
      ...createPaginationResponse(paymentItems, totalItems, page, limit),
      summary: {
        totalItems,
        paidCount,
        unpaidCount: totalItems - paidCount,
        totalSubtotal,
      },
    });
  } catch (error) {
    return incomeError(error);
  }
}
