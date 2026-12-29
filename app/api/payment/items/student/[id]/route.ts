import { prisma } from "@/lib/db/prisma";
import {
  assertStudentReadable,
  getIncomeActor,
  incomeError,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!id) {
    return NextResponse.json({ error: "Student ID required" }, { status: 400 });
  }

  try {
    const actor = await getIncomeActor(request);
    await assertStudentReadable(actor, id);
    const payments = await prisma.paymentItems.findMany({
      where: {
        studentId: id,
      },
      include: {
        PaymentType: true,
        payment: true,
        student: {
          include: {
            class: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    return NextResponse.json(payments);
  } catch (error) {
    return incomeError(error);
  }
}
