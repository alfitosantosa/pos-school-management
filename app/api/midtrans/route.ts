import midtransClient from "midtrans-client";
import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  getIncomeActor,
  incomeError,
} from "@/lib/income/access";
import { canAccessIncomePage } from "@/lib/auth/roleAccess";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const actor = await getIncomeActor(request);
    const requestBody = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!requestBody || typeof requestBody !== "object")
      throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const transactionDetails = requestBody.transaction_details as
      { order_id?: unknown } | undefined;
    const orderId =
      typeof transactionDetails?.order_id === "string"
        ? transactionDetails.order_id.trim()
        : "";
    if (!orderId) throw new IncomeAuthError("order_id wajib diisi", 400);

    const payment = await prisma.payment.findUnique({
      where: { receiptNumber: orderId },
      select: { id: true, studentId: true, majorId: true, amount: true },
    });
    if (!payment) throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);

    if (canAccessIncomePage(actor.role)) {
      assertMajorAccess(actor, payment.majorId);
    } else {
      const own = await prisma.userData.findFirst({
        where: {
          OR: [
            { id: payment.studentId, userId: actor.userId },
            { studentIds: { has: payment.studentId } },
          ],
        },
        select: { id: true },
      });
      if (!own)
        throw new IncomeAuthError(
          "Anda tidak punya akses ke pembayaran ini",
          403,
        );
    }

    const grossAmount = Number(payment.amount);
    const itemDetails = Array.isArray(requestBody.item_details)
      ? requestBody.item_details.map((item, index) => {
          if (!item || typeof item !== "object") return item;
          const row = item as Record<string, unknown>;
          return index === 0 ? { ...row, price: grossAmount } : row;
        })
      : requestBody.item_details;

    const snap = new midtransClient.Snap({
      isProduction: process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true",
      serverKey: process.env.NEXT_PUBLIC_MIDTRANS_SERVER_KEY!,
      clientKey: process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY!,
    });

    const transaction = await snap.createTransaction({
      ...requestBody,
      transaction_details: {
        ...transactionDetails,
        order_id: orderId,
        gross_amount: grossAmount,
      },
      ...(itemDetails ? { item_details: itemDetails } : {}),
    });

    return NextResponse.json(transaction);
  } catch (error) {
    return incomeError(error);
  }
}
