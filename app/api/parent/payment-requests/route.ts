import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/prisma/generated/client";
import {
  IncomeAuthError,
  assertParentStudent,
  incomeError,
  requireParentActor,
} from "@/lib/income/access";
import { expireStaleParentPaymentRequests } from "@/lib/parent/parentPaymentExpiry";
import { NextRequest, NextResponse } from "next/server";

const REQUEST_INCLUDE = {
  student: { select: { id: true, name: true, nisn: true } },
  accountBank: true,
  items: {
    include: {
      paymentItem: {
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
  },
  proofs: true,
  payment: { select: { id: true, receiptNumber: true, status: true } },
} as const;

function text(value: unknown, label: string, max = 200) {
  if (typeof value !== "string" || !value.trim())
    throw new IncomeAuthError(`${label} wajib diisi`, 400);
  const result = value.trim();
  if (result.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return result;
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requireParentActor(request);
    await expireStaleParentPaymentRequests({ parentId: actor.parentId });
    const requests = await prisma.parentPaymentRequest.findMany({
      where: { parentId: actor.parentId },
      include: REQUEST_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(requests);
  } catch (error) {
    return incomeError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireParentActor(request);
    await expireStaleParentPaymentRequests(
      { parentId: actor.parentId },
      { force: true },
    );
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const studentId = text(body.studentId, "Siswa", 100);
    assertParentStudent(actor, studentId);
    const accountBankId = text(body.accountBankId, "Rekening bank", 100);
    const channel =
      typeof body.channel === "string" && body.channel.trim()
        ? body.channel.trim().slice(0, 50)
        : "SIM_TRANSFER";
    const simulatedOrderId =
      typeof body.simulatedOrderId === "string" &&
      body.simulatedOrderId.trim()
        ? body.simulatedOrderId.trim().slice(0, 120)
        : null;
    if (
      !Array.isArray(body.paymentItemIds) ||
      !body.paymentItemIds.every(
        (id) => typeof id === "string" && !!id.trim(),
      )
    )
      throw new IncomeAuthError("Daftar item tagihan tidak valid", 400);
    const itemIds = [
      ...new Set(
        body.paymentItemIds.map((id) => (id as string).trim()),
      ),
    ];
    if (itemIds.length === 0)
      throw new IncomeAuthError("Pilih minimal satu tagihan", 400);

    const created = await prisma.$transaction(
      async (tx) => {
        const student = await tx.userData.findUnique({
          where: { id: studentId },
          select: { id: true, majorId: true },
        });
        if (!student) throw new IncomeAuthError("Siswa tidak ditemukan", 404);
        if (!student.majorId)
          throw new IncomeAuthError("Siswa belum terdaftar di unit", 400);
        const bank = await tx.accountBank.findUnique({
          where: { id: accountBankId },
          select: { id: true, majorId: true },
        });
        if (!bank)
          throw new IncomeAuthError("Rekening bank tidak ditemukan", 404);
        if (bank.majorId !== student.majorId)
          throw new IncomeAuthError(
            "Rekening bank tidak sesuai unit siswa",
            400,
          );

        const items = await tx.paymentItems.findMany({
          where: { id: { in: itemIds } },
          include: {
            parentPaymentRequestItems: {
              where: {
                request: {
                  status: {
                    in: ["awaiting_payment", "awaiting_verification"],
                  },
                },
              },
              select: { requestId: true },
            },
          },
        });
        if (items.length !== itemIds.length)
          throw new IncomeAuthError("Sebagian tagihan tidak ditemukan", 400);
        for (const item of items) {
          if (item.studentId !== studentId)
            throw new IncomeAuthError(
              "Tagihan bukan milik siswa yang dipilih",
              400,
            );
          if (item.isPaid || item.paymentId)
            throw new IncomeAuthError("Tagihan sudah lunas", 400);
          if (item.parentPaymentRequestItems.length > 0)
            throw new IncomeAuthError(
              "Tagihan sedang menunggu pembayaran lain",
              409,
            );
        }
        const totalAmount = items.reduce(
          (sum, item) => sum.plus(item.subtotal),
          new Prisma.Decimal(0),
        );
        if (totalAmount.lte(0))
          throw new IncomeAuthError(
            "Total tagihan harus lebih dari 0 untuk dibayar",
            400,
          );

        const request = await tx.parentPaymentRequest.create({
          data: {
            parentId: actor.parentId,
            studentId,
            majorId: student.majorId,
            accountBankId,
            channel,
            simulatedOrderId,
            totalAmount,
            status: "awaiting_payment",
            items: {
              create: items.map((item) => ({
                paymentItemId: item.id,
                amountSnapshot: item.subtotal,
              })),
            },
          },
          include: REQUEST_INCLUDE,
        });
        return request;
      },
      { isolationLevel: "Serializable" },
    );
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return incomeError(error);
  }
}
