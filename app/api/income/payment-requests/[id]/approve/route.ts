import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/prisma/generated/client";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

function newReceiptNumber() {
  return `KWT-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const { id } = await params;
    const body = (await request.json().catch(() => null)) as {
      bankRef?: unknown;
    } | null;
    const bankRef =
      typeof body?.bankRef === "string" && body.bankRef.trim()
        ? body.bankRef.trim().slice(0, 120)
        : null;

    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.parentPaymentRequest.findUnique({
          where: { id },
          include: {
            items: { include: { paymentItem: true } },
            student: { select: { id: true, majorId: true } },
          },
        });
        if (!existing)
          throw new IncomeAuthError("Permintaan tidak ditemukan", 404);
        assertMajorAccess(actor, existing.majorId);
        if (existing.status === "approved")
          throw new IncomeAuthError("Permintaan sudah disetujui", 409);
        if (existing.status !== "awaiting_verification")
          throw new IncomeAuthError(
            "Permintaan belum siap diverifikasi",
            400,
          );
        if (existing.items.length === 0)
          throw new IncomeAuthError("Permintaan tidak memiliki item", 400);

        const itemIds = existing.items.map((item) => item.paymentItemId);
        const items = await tx.paymentItems.findMany({
          where: { id: { in: itemIds } },
        });
        if (items.length !== itemIds.length)
          throw new IncomeAuthError("Sebagian item tagihan tidak ditemukan", 400);
        for (const item of items) {
          if (item.studentId !== existing.studentId)
            throw new IncomeAuthError("Item tagihan bukan milik siswa", 400);
          if (item.isPaid || item.paymentId)
            throw new IncomeAuthError(
              "Sebagian tagihan sudah lunas atau dibayar transaksi lain",
              409,
            );
        }
        const total = items.reduce(
          (sum, item) => sum.plus(item.subtotal),
          new Prisma.Decimal(0),
        );
        if (total.lte(0))
          throw new IncomeAuthError("Total pembayaran harus lebih dari 0", 400);

        let receiptNumber = newReceiptNumber();
        for (let attempt = 0; attempt < 5; attempt++) {
          const clash = await tx.payment.findUnique({
            where: { receiptNumber },
            select: { id: true },
          });
          if (!clash) break;
          receiptNumber = newReceiptNumber();
        }
        const months = [
          ...new Set(items.map((item) => item.month).filter(Boolean)),
        ].join(", ");

        const payment = await tx.payment.create({
          data: {
            studentId: existing.studentId,
            bendaharaId: actor.id,
            amount: total,
            accountBankId: existing.accountBankId,
            majorId: existing.majorId,
            month: months || "Tagihan",
            status: "paid",
            paymentDate: new Date(),
            transferDate: existing.submittedAt ?? new Date(),
            receiptNumber,
            bankRef: bankRef ?? existing.bankRef ?? undefined,
            notes:
              existing.notes ??
              "Pembayaran portal orang tua (disetujui bendahara)",
          },
        });

        const updatedItems = await tx.paymentItems.updateMany({
          where: {
            id: { in: itemIds },
            isPaid: false,
            paymentId: null,
          },
          data: { isPaid: true, paymentId: payment.id },
        });
        if (updatedItems.count !== itemIds.length)
          throw new IncomeAuthError(
            "Sebagian tagihan berubah saat verifikasi, coba lagi",
            409,
          );

        await tx.parentPaymentRequest.update({
          where: { id },
          data: {
            status: "approved",
            paymentId: payment.id,
            reviewedBy: actor.id,
            reviewedAt: new Date(),
          },
        });
        return payment;
      },
      { isolationLevel: "Serializable" },
    );
    return NextResponse.json(result);
  } catch (error) {
    return incomeError(error);
  }
}
