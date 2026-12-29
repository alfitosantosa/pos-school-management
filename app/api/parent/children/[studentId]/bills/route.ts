import { prisma } from "@/lib/db/prisma";
import {
  assertParentStudent,
  incomeError,
  requireParentActor,
} from "@/lib/income/access";
import { expireStaleParentPaymentRequests } from "@/lib/parent/parentPaymentExpiry";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    const actor = await requireParentActor(request);
    const { studentId } = await params;
    assertParentStudent(actor, studentId);
    await expireStaleParentPaymentRequests({
      parentId: actor.parentId,
      studentId,
    });

    const [student, items] = await Promise.all([
      prisma.userData.findUnique({
        where: { id: studentId },
        select: {
          id: true,
          name: true,
          majorId: true,
          class: { select: { name: true } },
        },
      }),
      prisma.paymentItems.findMany({
        where: { studentId, isPaid: false },
        include: {
          PaymentType: { select: { id: true, name: true } },
          parentPaymentRequestItems: {
            where: {
              request: {
                status: { in: ["awaiting_payment", "awaiting_verification"] },
              },
            },
            select: {
              requestId: true,
              request: { select: { id: true, status: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    if (!student)
      return NextResponse.json(
        { error: "Siswa tidak ditemukan", message: "Siswa tidak ditemukan" },
        { status: 404 },
      );
    const accountBanks = await prisma.accountBank.findMany({
      where: { majorId: student.majorId ?? "" },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ student, items, accountBanks });
  } catch (error) {
    return incomeError(error);
  }
}
