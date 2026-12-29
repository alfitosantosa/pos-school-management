import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/prisma/generated/client";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

const PAYMENT_STATUSES = ["pending", "paid", "overdue"];

function requiredText(value: unknown, label: string, max = 500) {
  if (typeof value !== "string" || !value.trim())
    throw new IncomeAuthError(`${label} wajib diisi`, 400);
  const text = value.trim();
  if (text.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return text;
}

function optionalText(value: unknown, label: string, max = 1000) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string")
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  const text = value.trim();
  if (text.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return text || null;
}

function requiredDate(value: unknown, label: string) {
  const date = new Date(String(value ?? ""));
  if (!value || Number.isNaN(date.getTime()))
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  return date;
}

function optionalDate(value: unknown, label: string) {
  if (value === undefined || value === null || value === "") return null;
  return requiredDate(value, label);
}

function validAmount(value: unknown, label = "Nominal") {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0)
    throw new IncomeAuthError(`${label} harus lebih dari 0`, 400);
  return Math.round(n * 100) / 100;
}

function parsePaymentItemsIds(value: unknown): string[] | null {
  if (value === undefined) return null;
  if (
    !Array.isArray(value) ||
    !value.every((id) => typeof id === "string" && id.trim())
  ) {
    throw new IncomeAuthError("Daftar item pembayaran tidak valid", 400);
  }
  return [...new Set(value.map((id) => (id as string).trim()))];
}

function validatePayload(body: Record<string, unknown>) {
  const studentId = requiredText(body.studentId, "Siswa", 100);
  const accountBankId = requiredText(body.accountBankId, "Rekening bank", 100);
  const month = requiredText(body.month, "Bulan", 50);
  const receiptNumber = requiredText(body.receiptNumber, "Nomor kwitansi", 120);
  const status =
    body.status === undefined || body.status === null || body.status === ""
      ? "pending"
      : String(body.status);
  if (!PAYMENT_STATUSES.includes(status))
    throw new IncomeAuthError("Status pembayaran tidak valid", 400);
  const paymentDate = requiredDate(body.paymentDate, "Tanggal pembayaran");
  const dueDate = optionalDate(body.dueDate, "Jatuh tempo");
  const transferDate = optionalDate(body.transferDate, "Tanggal transfer");
  const notes = optionalText(body.notes, "Catatan");
  const bankRef = optionalText(body.bankRef, "Referensi bank", 200);
  return {
    studentId,
    accountBankId,
    month,
    receiptNumber,
    status,
    paymentDate,
    dueDate,
    transferDate,
    notes,
    bankRef,
  };
}

async function resolveItems(
  tx: Prisma.TransactionClient,
  ids: string[] | null,
  studentId: string,
  paymentId?: string,
) {
  if (!ids) return null;
  const items = await tx.paymentItems.findMany({ where: { id: { in: ids } } });
  if (items.length !== ids.length)
    throw new IncomeAuthError("Sebagian item tagihan tidak ditemukan", 400);
  for (const item of items) {
    if (item.studentId !== studentId)
      throw new IncomeAuthError(
        "Item tagihan bukan milik siswa yang dipilih",
        400,
      );
    if (item.isPaid && item.paymentId && item.paymentId !== paymentId)
      throw new IncomeAuthError(
        "Item tagihan sudah dibayar pada transaksi lain",
        400,
      );
  }
  return items;
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const input = validatePayload(body);
    const paymentItemsIds = parsePaymentItemsIds(body.paymentItemsIds);

    const created = await prisma.$transaction(async (tx) => {
      const student = await tx.userData.findUnique({
        where: { id: input.studentId },
        select: { id: true, majorId: true },
      });
      if (!student) throw new IncomeAuthError("Siswa tidak ditemukan", 404);
      assertMajorAccess(actor, student.majorId);

      const bank = await tx.accountBank.findUnique({
        where: { id: input.accountBankId },
        select: { id: true, majorId: true },
      });
      if (!bank)
        throw new IncomeAuthError("Rekening bank tidak ditemukan", 404);
      if (bank.majorId !== student.majorId)
        throw new IncomeAuthError(
          "Rekening bank tidak sesuai branch siswa",
          400,
        );

      const items = await resolveItems(tx, paymentItemsIds, input.studentId);
      const amount = items
        ? items.reduce(
            (sum, item) => sum.plus(item.subtotal),
            new Prisma.Decimal(0),
          )
        : new Prisma.Decimal(validAmount(body.amount));
      if (amount.lte(0))
        throw new IncomeAuthError("Nominal pembayaran harus lebih dari 0", 400);

      const payment = await tx.payment.create({
        data: {
          studentId: input.studentId,
          bendaharaId: actor.id,
          amount,
          accountBankId: input.accountBankId,
          majorId: student.majorId,
          month: input.month,
          dueDate: input.dueDate ?? undefined,
          status: input.status,
          notes: input.notes ?? undefined,
          paymentDate: input.paymentDate,
          transferDate: input.transferDate ?? undefined,
          receiptNumber: input.receiptNumber,
          bankRef: input.bankRef ?? undefined,
        },
      });

      if (items) {
        await tx.paymentItems.updateMany({
          where: { id: { in: items.map((item) => item.id) } },
          data: { paymentId: payment.id, isPaid: true },
        });
      }
      return payment;
    });

    return NextResponse.json(created);
  } catch (error) {
    return incomeError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const id = requiredText(body.id, "ID pembayaran", 100);
    const input = validatePayload(body);
    const paymentItemsIds = parsePaymentItemsIds(body.paymentItemsIds);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({
        where: { id },
        select: {
          id: true,
          majorId: true,
          studentId: true,
          _count: { select: { paymentItems: true } },
        },
      });
      if (!existing)
        throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);
      assertMajorAccess(actor, existing.majorId);

      const student = await tx.userData.findUnique({
        where: { id: input.studentId },
        select: { id: true, majorId: true },
      });
      if (!student) throw new IncomeAuthError("Siswa tidak ditemukan", 404);
      assertMajorAccess(actor, student.majorId);
      if (
        existing.studentId !== input.studentId &&
        existing._count.paymentItems > 0
      )
        throw new IncomeAuthError(
          "Siswa pembayaran tidak bisa diubah jika sudah ada item",
          400,
        );

      const bank = await tx.accountBank.findUnique({
        where: { id: input.accountBankId },
        select: { id: true, majorId: true },
      });
      if (!bank)
        throw new IncomeAuthError("Rekening bank tidak ditemukan", 404);
      if (bank.majorId !== student.majorId)
        throw new IncomeAuthError(
          "Rekening bank tidak sesuai branch siswa",
          400,
        );

      let amount: Prisma.Decimal;
      if (paymentItemsIds) {
        const items = await resolveItems(
          tx,
          paymentItemsIds,
          input.studentId,
          id,
        );
        if (!items?.length)
          throw new IncomeAuthError("Pilih minimal satu item pembayaran", 400);
        await tx.paymentItems.updateMany({
          where: { paymentId: id, id: { notIn: paymentItemsIds } },
          data: { paymentId: null, isPaid: false },
        });
        await tx.paymentItems.updateMany({
          where: { id: { in: paymentItemsIds } },
          data: { paymentId: id, isPaid: true },
        });
        amount = items.reduce(
          (sum, item) => sum.plus(item.subtotal),
          new Prisma.Decimal(0),
        );
      } else {
        amount = new Prisma.Decimal(validAmount(body.amount));
      }

      return tx.payment.update({
        where: { id },
        data: {
          studentId: input.studentId,
          majorId: student.majorId,
          accountBankId: input.accountBankId,
          month: input.month,
          amount,
          dueDate: input.dueDate,
          status: input.status,
          notes: input.notes,
          paymentDate: input.paymentDate,
          transferDate: input.transferDate,
          receiptNumber: input.receiptNumber,
          bankRef: input.bankRef,
        },
        include: {
          student: true,
          major: true,
          accountBank: true,
        },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    return incomeError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const body = (await request.json().catch(() => null)) as {
      id?: unknown;
    } | null;
    const id = requiredText(body?.id, "ID pembayaran", 100);
    const existing = await prisma.payment.findUnique({
      where: { id },
      select: { id: true, majorId: true },
    });
    if (!existing) throw new IncomeAuthError("Pembayaran tidak ditemukan", 404);
    assertMajorAccess(actor, existing.majorId);

    const deletedPayment = await prisma.$transaction(async (tx) => {
      await tx.paymentItems.updateMany({
        where: { paymentId: id },
        data: { paymentId: null, isPaid: false },
      });
      return tx.payment.delete({ where: { id } });
    });

    return NextResponse.json(deletedPayment, { status: 200 });
  } catch (error) {
    return incomeError(error);
  }
}
