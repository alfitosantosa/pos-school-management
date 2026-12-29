import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireIncomeActor(request);
    const { id } = await params;
    const data = await prisma.parentPaymentRequest.findUnique({
      where: { id },
      include: {
        parent: {
          select: { id: true, name: true, email: true, parentPhone: true },
        },
        student: { select: { id: true, name: true, nisn: true } },
        reviewer: { select: { id: true, name: true } },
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
    assertMajorAccess(actor, data.majorId);
    return NextResponse.json(data);
  } catch (error) {
    return incomeError(error);
  }
}
