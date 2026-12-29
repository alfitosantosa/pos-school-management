// eslint-disable-next-line @typescript-eslint/no-require-imports
const midtransClient = require("midtrans-client");
import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  getIncomeActor,
  incomeError,
} from "@/lib/income/access";
import { canAccessIncomePage } from "@/lib/auth/roleAccess";
import { NextRequest, NextResponse } from "next/server";

const coreApi = () =>
  new midtransClient.CoreApi({
    isProduction: process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true",
    serverKey: process.env.NEXT_PUBLIC_MIDTRANS_SERVER_KEY!,
    clientKey: process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY!,
  });

/**
 * Status pembayaran hanya dapat diubah setelah status transaksi diverifikasi
 * langsung ke Midtrans. Client Snap callback tidak boleh dipercaya.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      id?: unknown;
      receiptNumber?: unknown;
      orderId?: unknown;
    } | null;
    const id =
      typeof body?.id === "string" && body.id.trim() ? body.id.trim() : "";
    if (!id) throw new IncomeAuthError("id pembayaran wajib diisi", 400);

    const actor = await getIncomeActor(request);
    if (!canAccessIncomePage(actor.role)) {
      const payment = await prisma.payment.findUnique({
        where: { id },
        select: { studentId: true, majorId: true },
      });
      if (!payment)
        throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);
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
    } else {
      const payment = await prisma.payment.findUnique({
        where: { id },
        select: { majorId: true },
      });
      if (!payment)
        throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);
      assertMajorAccess(actor, payment.majorId);
    }

    const payment = await prisma.payment.findUnique({
      where: { id },
      select: { id: true, receiptNumber: true, studentId: true, status: true },
    });
    if (!payment) throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);

    const orderId =
      typeof body?.orderId === "string" && body.orderId.trim()
        ? body.orderId.trim()
        : typeof body?.receiptNumber === "string"
          ? body.receiptNumber.trim()
          : payment.receiptNumber;
    if (!orderId) throw new IncomeAuthError("orderId tidak tersedia", 400);

    const status = await coreApi().transaction.status(orderId);
    const paid =
      ["capture", "settlement"].includes(String(status.transaction_status)) &&
      String(status.fraud_status) !== "challenge";
    const paymentAmount = await prisma.payment.findUnique({
      where: { id },
      select: { amount: true },
    });
    if (
      paid &&
      paymentAmount &&
      Number(status.gross_amount) < Number(paymentAmount.amount)
    ) {
      throw new IncomeAuthError(
        "Nominal pembayaran Midtrans kurang dari tagihan",
        400,
      );
    }

    const update = {
      status: paid
        ? "paid"
        : String(status.transaction_status) === "pending"
          ? "pending"
          : "overdue",
      receiptNumber:
        typeof body?.receiptNumber === "string" && body.receiptNumber.trim()
          ? body.receiptNumber.trim()
          : payment.receiptNumber,
    };

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.payment.update({ where: { id }, data: update });
      const transactionTime = new Date(String(status.transaction_time ?? ""));
      if (
        status.transaction_id &&
        status.order_id &&
        Number.isFinite(Number(status.gross_amount))
      ) {
        const transactionData = {
          paymentId: id,
          transactionId: String(status.transaction_id),
          orderId: String(status.order_id),
          grossAmount: Number(status.gross_amount),
          paymentType: String(status.payment_type ?? ""),
          transactionTime: Number.isNaN(transactionTime.getTime())
            ? new Date()
            : transactionTime,
          transactionStatus: String(status.transaction_status ?? ""),
          fraudStatus: String(status.fraud_status ?? ""),
          finishRedirectUrl:
            typeof body?.receiptNumber === "string"
              ? body.receiptNumber.trim()
              : "",
        };
        await tx.paymentTransaction.upsert({
          where: { paymentId: id },
          create: transactionData,
          update: transactionData,
        });
      }
      return result;
    });
    return NextResponse.json(updated);
  } catch (error) {
    return incomeError(error);
  }
}
