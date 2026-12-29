import { prisma } from "@/lib/db/prisma";
import { IncomeAuthError, incomeError, requireParentActor } from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireParentActor(request);
    const { id } = await params;
    const data = await prisma.parentPaymentRequest.findFirst({
      where: { id, parentId: actor.parentId },
      include: {
        student: { select: { id: true, name: true, nisn: true } },
        accountBank: true,
        items: {
          include: {
            paymentItem: {
              select: {
                id: true,
                name: true,
                month: true,
                year: true,
                subtotal: true,
                isPaid: true,
              },
            },
          },
        },
        proofs: true,
        payment: { select: { id: true, receiptNumber: true, status: true } },
      },
    });
    if (!data) throw new IncomeAuthError("Permintaan tidak ditemukan", 404);
    return NextResponse.json(data);
  } catch (error) {
    return incomeError(error);
  }
}
