"use server";
import {
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { prisma } from "@/lib/db/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const fromdate = request.nextUrl.searchParams.get("fromdate");
  const todate = request.nextUrl.searchParams.get("todate");
  const requestedMajorId = request.nextUrl.searchParams.get("majorId");
  const skuType = request.nextUrl.searchParams.get("skuType")?.trim();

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

    const payments = await prisma.payment.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
        ...(majorId && { majorId }),
        ...(skuType ? { paymentItems: { some: { skuType } } } : {}),
      },
      include: {
        student: {
          include: {
            class: true,
          },
        },
        major: true,
        accountBank: true,
        createdBy: true,
        paymentItems: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const amountOf = (payment: (typeof payments)[number]) =>
      skuType
        ? payment.paymentItems
            .filter((item) => item.skuType === skuType)
            .reduce((sum, item) => sum + Number(item.subtotal ?? 0), 0)
        : payment.amount
          ? Number(payment.amount)
          : 0;

    // Transform data sesuai format yang diinginkan
    const summary = {
      total: payments.reduce((sum, p) => sum + amountOf(p), 0),
      sumTransaction: payments.length,
    };

    // Group by Year-Month
    const yearMonthlyMap = new Map<
      string,
      { year: string; month: string; total: number; sumTransaction: number }
    >();

    payments.forEach((payment) => {
      const year = payment.createdAt.getFullYear().toString();
      const month = payment.createdAt.toLocaleString("default", {
        month: "long",
      });
      const key = `${year}-${month}`;

      if (!yearMonthlyMap.has(key)) {
        yearMonthlyMap.set(key, {
          year,
          month,
          total: 0,
          sumTransaction: 0,
        });
      }

      const entry = yearMonthlyMap.get(key)!;
      entry.total += amountOf(payment);
      entry.sumTransaction += 1;
    });

    const yearMonthly = Array.from(yearMonthlyMap.values());

    // Group by Major
    const byMajorMap = new Map<
      string,
      { major: string; total: number; sumTransaction: number }
    >();

    payments.forEach((payment) => {
      const majorName = payment.major?.name || "Unknown";

      if (!byMajorMap.has(majorName)) {
        byMajorMap.set(majorName, {
          major: majorName,
          total: 0,
          sumTransaction: 0,
        });
      }

      const entry = byMajorMap.get(majorName)!;
      entry.total += amountOf(payment);
      entry.sumTransaction += 1;
    });

    const byMajor = Array.from(byMajorMap.values());

    // Group by Major-Month
    const byMajorMonthlyMap = new Map<
      string,
      {
        major: string;
        month: string;
        year: string;
        total: number;
        sumTransaction: number;
      }
    >();

    payments.forEach((payment) => {
      const majorName = payment.major?.name || "Unknown";
      const year = payment.createdAt.getFullYear().toString();
      const month = payment.createdAt.toLocaleString("default", {
        month: "long",
      });
      const key = `${majorName}-${year}-${month}`;

      if (!byMajorMonthlyMap.has(key)) {
        byMajorMonthlyMap.set(key, {
          major: majorName,
          month,
          year,
          total: 0,
          sumTransaction: 0,
        });
      }

      const entry = byMajorMonthlyMap.get(key)!;
      entry.total += amountOf(payment);
      entry.sumTransaction += 1;
    });

    const byMajorMonthly = Array.from(byMajorMonthlyMap.values());

    // Group by SKU-Major (item subtotals per SKU per unit)
    const bySkuMajorMap = new Map<
      string,
      { sku: string; major: string; total: number; sumTransaction: number }
    >();

    payments.forEach((payment) => {
      const majorName = payment.major?.name || "Unknown";
      payment.paymentItems.forEach((item) => {
        if (skuType && item.skuType !== skuType) return;
        const key = `${item.skuType}-${majorName}`;
        if (!bySkuMajorMap.has(key)) {
          bySkuMajorMap.set(key, {
            sku: item.skuType,
            major: majorName,
            total: 0,
            sumTransaction: 0,
          });
        }
        const entry = bySkuMajorMap.get(key)!;
        entry.total += Number(item.subtotal ?? 0);
        entry.sumTransaction += 1;
      });
    });

    const bySkuMajor = Array.from(bySkuMajorMap.values());

    const result = {
      summary,
      yearMonthly,
      byMajor,
      byMajorMonthly,
      bySkuMajor,
    };

    return NextResponse.json(result);
  } catch (error) {
    return incomeError(error);
  }
}
