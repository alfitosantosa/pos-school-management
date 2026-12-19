// model Payment {
//   id            String      @id @default(cuid())
//   studentId     String
//   paymentTypeId String
//   amount        Decimal
//   dueDate       DateTime?
//   status        String      @default("pending")
//   notes         String?
//   createdAt     DateTime    @default(now())
//   updatedAt     DateTime    @updatedAt
//   paymentDate   DateTime
//   receiptNumber String?
//   paymentType   PaymentType @relation(fields: [paymentTypeId], references: [id])
//   student       UserData    @relation("StudentPayment", fields: [studentId], references: [id], onDelete: Cascade)

//   @@map("payments")
// }

// receiptNumber = oderid in midtrans;

import { prisma } from "@/lib/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const body = (await request.json().catch(() => null)) as {
      id?: unknown;
      receiptNumber?: unknown;
    } | null;
    const id =
      typeof body?.id === "string" && body.id.trim() ? body.id.trim() : "";
    const receiptNumber =
      typeof body?.receiptNumber === "string" && body.receiptNumber.trim()
        ? body.receiptNumber.trim()
        : "";
    if (!id || !receiptNumber)
      throw new IncomeAuthError("id dan receiptNumber wajib diisi", 400);
    const payment = await prisma.payment.findUnique({
      where: { id },
      select: { id: true, majorId: true },
    });
    if (!payment) throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);
    assertMajorAccess(actor, payment.majorId);

    //check receiptNumber in db

    const checkReceipt = await prisma.payment.findFirst({
      where: { receiptNumber },
    });

    if (!checkReceipt) {
      const newPayment = await prisma.payment.update({
        where: {
          id,
        },
        data: {
          status: "pending",
          receiptNumber,
        },
      });
      return NextResponse.json(newPayment);
    }
    if (checkReceipt) {
      return NextResponse.json({ message: "receipt number already exist" });
      // generarate again
    }
  } catch (error) {
    return incomeError(error);
  }
}
