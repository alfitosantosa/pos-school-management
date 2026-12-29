import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const majorId = scopedMajorId(
      actor,
      request.nextUrl.searchParams.get("majorId"),
    );
    const transactions = await prisma.paymentTransaction.findMany({
      where: majorId ? { payment: { majorId } } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(transactions);
  } catch (error) {
    return incomeError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const paymentId =
      typeof body.paymentId === "string" ? body.paymentId.trim() : "";
    const transactionId =
      typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
    const paymentType =
      typeof body.paymentType === "string" ? body.paymentType.trim() : "";
    const transactionStatus =
      typeof body.transactionStatus === "string"
        ? body.transactionStatus.trim()
        : "";
    const fraudStatus =
      typeof body.fraudStatus === "string" ? body.fraudStatus.trim() : "";
    const finishRedirectUrl =
      typeof body.finishRedirectUrl === "string"
        ? body.finishRedirectUrl.trim()
        : "";
    const grossAmount = Number(body.grossAmount);
    const transactionTime = new Date(String(body.transactionTime ?? ""));
    if (!paymentId || !transactionId || !orderId)
      throw new IncomeAuthError("Data transaksi tidak lengkap", 400);
    if (!Number.isFinite(grossAmount) || grossAmount <= 0)
      throw new IncomeAuthError("Nominal transaksi tidak valid", 400);
    if (Number.isNaN(transactionTime.getTime()))
      throw new IncomeAuthError("Waktu transaksi tidak valid", 400);
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      select: { id: true, majorId: true },
    });
    if (!payment) throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);
    const actorMajor = scopedMajorId(actor, null);
    if (actorMajor && actorMajor !== payment.majorId)
      throw new IncomeAuthError(
        "Anda hanya bisa mengakses data branch sendiri",
        403,
      );

    const data = {
      paymentId,
      transactionId,
      orderId,
      grossAmount,
      paymentType,
      transactionTime,
      transactionStatus,
      fraudStatus,
      finishRedirectUrl,
    };
    const newTransaction = await prisma.paymentTransaction.upsert({
      where: { paymentId },
      create: data,
      update: data,
    });
    return NextResponse.json(newTransaction);
  } catch (error) {
    return incomeError(error);
  }
}
