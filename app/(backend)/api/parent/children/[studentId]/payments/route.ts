import { prisma } from "@/lib/prisma";
import {
  assertParentStudent,
  incomeError,
  requireParentActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    const actor = await requireParentActor(request);
    const { studentId } = await params;
    assertParentStudent(actor, studentId);

    const payments = await prisma.payment.findMany({
      where: { studentId },
      select: {
        id: true,
        studentId: true,
        amount: true,
        status: true,
        notes: true,
        paymentDate: true,
        transferDate: true,
        receiptNumber: true,
        month: true,
        createdAt: true,
        accountBank: true,
        paymentItems: {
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
      orderBy: { paymentDate: "desc" },
    });
    return NextResponse.json(payments);
  } catch (error) {
    return incomeError(error);
  }
}
