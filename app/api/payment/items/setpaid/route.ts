import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const body = (await request.json().catch(() => null)) as {
      paymentItemsIds?: unknown;
      paymentId?: unknown;
    } | null;
    const paymentItemsIds = Array.isArray(body?.paymentItemsIds)
      ? [
          ...new Set(
            body!.paymentItemsIds
              .filter(
                (id): id is string => typeof id === "string" && !!id.trim(),
              )
              .map((id) => id.trim()),
          ),
        ]
      : [];
    if (!paymentItemsIds.length)
      throw new IncomeAuthError(
        "paymentItemsIds harus berupa array tidak kosong",
        400,
      );

    const paymentId =
      typeof body?.paymentId === "string" && body.paymentId.trim()
        ? body.paymentId.trim()
        : null;
    if (!paymentId) throw new IncomeAuthError("paymentId wajib diisi", 400);

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        select: { id: true, studentId: true, majorId: true },
      });
      if (!payment)
        throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);
      assertMajorAccess(actor, payment.majorId);

      const items = await tx.paymentItems.findMany({
        where: { id: { in: paymentItemsIds } },
      });
      if (items.length !== paymentItemsIds.length)
        throw new IncomeAuthError("Sebagian item tagihan tidak ditemukan", 400);
      for (const item of items) {
        if (item.studentId !== payment.studentId)
          throw new IncomeAuthError(
            "Item tagihan bukan milik siswa pada pembayaran ini",
            400,
          );
        if (item.isPaid && item.paymentId && item.paymentId !== paymentId) {
          throw new IncomeAuthError(
            "Item tagihan sudah tertaut ke pembayaran lain",
            400,
          );
        }
      }

      // Lepas item lama milik pembayaran ini yang tidak lagi dipilih.
      await tx.paymentItems.updateMany({
        where: { paymentId, id: { notIn: paymentItemsIds } },
        data: { paymentId: null, isPaid: false },
      });

      await tx.paymentItems.updateMany({
        where: { id: { in: paymentItemsIds } },
        data: { paymentId, isPaid: true },
      });

      const aggregate = await tx.paymentItems.aggregate({
        where: { paymentId },
        _sum: { subtotal: true },
      });
      await tx.payment.update({
        where: { id: paymentId },
        data: { amount: aggregate._sum.subtotal ?? 0 },
      });

      return { count: items.length, amount: aggregate._sum.subtotal ?? 0 };
    });

    return NextResponse.json(
      {
        success: true,
        message: `Updated ${result.count} payment items to isPaid: true`,
        count: result.count,
        amount: String(result.amount),
      },
      { status: 200 },
    );
  } catch (error) {
    return incomeError(error);
  }
}
