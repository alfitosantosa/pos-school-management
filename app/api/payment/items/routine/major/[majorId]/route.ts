// model PaymentItemsRoutine {
//   id            String      @id @default(uuid())
//   studentId     String
//   paymentTypeId String
//   quantity      Decimal
//   amount        Decimal
//   subtotal      Decimal
//   name          String
//   createdAt     DateTime    @default(now())
//   updatedAt     DateTime    @updatedAt
//   PaymentType   PaymentType @relation(fields: [paymentTypeId], references: [id])
//   student       UserData    @relation(fields: [studentId], references: [id])

import { prisma } from "@/lib/db/prisma";
import {
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ majorId: string }> },
) {
  const requested = await params;

  if (!requested.majorId) {
    return NextResponse.json(
      { error: "Dibutuhkan Id Sekolah" },
      { status: 400 },
    );
  }
  try {
    const actor = await requireIncomeActor(request);
    const majorId = scopedMajorId(actor, requested.majorId);
    const paymentItems = await prisma.paymentItemsRoutine.findMany({
      where: {
        student: {
          majorId,
        },
      },
      include: {
        PaymentType: true,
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
    return Response.json(paymentItems);
  } catch (error) {
    return incomeError(error);
  }
}
