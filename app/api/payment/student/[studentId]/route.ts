import { prisma } from "@/lib/db/prisma";
import {
  assertStudentReadable,
  getIncomeActor,
  incomeError,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;

  if (!studentId) {
    return NextResponse.json({ error: "Student ID required" }, { status: 400 });
  }

  try {
    const actor = await getIncomeActor(request);
    await assertStudentReadable(actor, studentId);
    const payments = await prisma.payment.findMany({
      where: { studentId: studentId },
      include: {
        student: true,
        paymentTransaction: true,
        accountBank: true,
        createdBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { dueDate: "asc" },
    });
    return NextResponse.json(payments);
  } catch (error) {
    return incomeError(error);
  }
}
