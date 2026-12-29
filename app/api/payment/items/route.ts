import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/prisma/generated/client";
import {
  IncomeActor,
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

function text(value: unknown, label: string, max = 200) {
  if (typeof value !== "string" || !value.trim())
    throw new IncomeAuthError(`${label} wajib diisi`, 400);
  const result = value.trim();
  if (result.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return result;
}

function positive(value: unknown, label: string) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0)
    throw new IncomeAuthError(`${label} harus lebih dari 0`, 400);
  return n;
}

/** Nominal tagihan boleh positif atau negatif (diskon/potongan). */
function finiteAmount(value: unknown, label: string) {
  const n = Number(value);
  if (!Number.isFinite(n))
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  return n;
}

function validateItem(body: Record<string, unknown>) {
  const studentId = text(body.studentId, "Siswa", 100);
  const paymentTypeId = text(body.paymentTypeId, "Jenis tagihan", 100);
  const name = text(body.name, "Nama item", 200);
  const month = text(body.month, "Bulan", 50);
  const year = text(body.year, "Tahun", 20);
  const skuType = text(body.skuType, "SKU type", 100);
  const quantity = positive(body.quantity, "Quantity");
  const amount = finiteAmount(body.amount, "Nominal");
  const subtotal = Math.round(amount * quantity * 100) / 100;
  return {
    studentId,
    paymentTypeId,
    name,
    month,
    year,
    skuType,
    quantity,
    amount,
    subtotal,
  };
}

async function assertStudentMajor(
  db: Prisma.TransactionClient | typeof prisma,
  actor: IncomeActor,
  studentId: string,
) {
  const student = await db.userData.findUnique({
    where: { id: studentId },
    select: { id: true, majorId: true },
  });
  if (!student) throw new IncomeAuthError("Siswa tidak ditemukan", 404);
  assertMajorAccess(actor, student.majorId);
  return student;
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const majorId = scopedMajorId(actor, null);
    const items = await prisma.paymentItems.findMany({
      where: majorId ? { student: { majorId } } : undefined,
      include: {
        PaymentType: true,
        payment: true,
        student: { include: { class: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(items);
  } catch (error) {
    return incomeError(error);
  }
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
    const input = validateItem(body);
    await assertStudentMajor(prisma, actor, input.studentId);
    const paymentType = await prisma.paymentType.findUnique({
      where: { id: input.paymentTypeId },
      select: { majorId: true },
    });
    if (!paymentType)
      throw new IncomeAuthError("Jenis tagihan tidak ditemukan", 404);
    assertMajorAccess(actor, paymentType.majorId);
    const created = await prisma.paymentItems.create({
      data: { ...input, isPaid: false },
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
    const id = text(body.id, "ID item", 100);
    const input = validateItem(body);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.paymentItems.findUnique({
        where: { id },
        select: { id: true, paymentId: true, studentId: true },
      });
      if (!existing)
        throw new IncomeAuthError("Item tagihan tidak ditemukan", 404);
      await assertStudentMajor(tx, actor, existing.studentId);
      await assertStudentMajor(tx, actor, input.studentId);
      const paymentType = await tx.paymentType.findUnique({
        where: { id: input.paymentTypeId },
        select: { majorId: true },
      });
      if (!paymentType)
        throw new IncomeAuthError("Jenis tagihan tidak ditemukan", 404);
      assertMajorAccess(actor, paymentType.majorId);

      const item = await tx.paymentItems.update({ where: { id }, data: input });
      if (item.paymentId) {
        const aggregate = await tx.paymentItems.aggregate({
          where: { paymentId: item.paymentId },
          _sum: { subtotal: true },
        });
        await tx.payment.update({
          where: { id: item.paymentId },
          data: { amount: aggregate._sum.subtotal ?? 0 },
        });
      }
      return item;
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
      ids?: unknown;
    } | null;
    const idList: string[] = Array.isArray(body?.ids)
      ? body.ids.filter(
          (id): id is string => typeof id === "string" && !!id.trim(),
        )
      : typeof body?.id === "string" && body.id.trim()
        ? [body.id.trim()]
        : [];
    if (idList.length === 0)
      return NextResponse.json(
        { message: "Tidak ada id yang dikirim" },
        { status: 400 },
      );

    const result = await prisma.$transaction(async (tx) => {
      const items = await tx.paymentItems.findMany({
        where: { id: { in: idList } },
        select: {
          id: true,
          paymentId: true,
          student: { select: { majorId: true } },
        },
      });
      for (const item of items) assertMajorAccess(actor, item.student.majorId);
      if (items.length !== idList.length)
        throw new IncomeAuthError("Sebagian item tagihan tidak ditemukan", 404);

      const paymentIds = [
        ...new Set(
          items
            .map((item) => item.paymentId)
            .filter((paymentId): paymentId is string => Boolean(paymentId)),
        ),
      ];
      const deleted = await tx.paymentItems.deleteMany({
        where: { id: { in: idList } },
      });
      for (const paymentId of paymentIds) {
        const aggregate = await tx.paymentItems.aggregate({
          where: { paymentId },
          _sum: { subtotal: true },
        });
        await tx.payment.update({
          where: { id: paymentId },
          data: { amount: aggregate._sum.subtotal ?? 0 },
        });
      }
      return deleted;
    });

    return NextResponse.json({
      message: `Deleted ${result.count} payment items`,
      count: result.count,
    });
  } catch (error) {
    return incomeError(error);
  }
}
