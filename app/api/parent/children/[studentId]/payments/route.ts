import { prisma } from "@/lib/db/prisma";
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
        bankRef: true,
        paymentDate: true,
        transferDate: true,
        receiptNumber: true,
        month: true,
        createdAt: true,
        accountBank: true,
        createdBy: { select: { name: true } },
        student: {
          select: {
            id: true,
            name: true,
            nisn: true,
            address: true,
            parentPhone: true,
            email: true,
            class: { select: { name: true } },
          },
        },
        major: {
          select: {
            id: true,
            name: true,
            code: true,
            phone: true,
            address: true,
            adminName: true,
            signatureUrl: true,
          },
        },
        paymentItems: {
          select: {
            id: true,
            name: true,
            amount: true,
            subtotal: true,
            quantity: true,
            month: true,
            year: true,
            skuType: true,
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
