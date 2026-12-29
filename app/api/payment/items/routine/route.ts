import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest } from "next/server";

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

function nonNegative(value: unknown, label: string) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0)
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  return n;
}

function validate(body: Record<string, unknown>) {
  const studentId = text(body.studentId, "Siswa", 100);
  const paymentTypeId = text(body.paymentTypeId, "Jenis tagihan", 100);
  const name = text(body.name, "Nama item", 200);
  const quantity = positive(body.quantity, "Quantity");
  const amount = nonNegative(body.amount, "Nominal");
  return {
    studentId,
    paymentTypeId,
    name,
    quantity,
    amount,
    subtotal: Math.round(amount * quantity * 100) / 100,
  };
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const majorId = scopedMajorId(actor, null);
    const items = await prisma.paymentItemsRoutine.findMany({
      where: majorId ? { student: { majorId } } : undefined,
      include: { PaymentType: true, student: true },
    });
    return Response.json(items);
  } catch (error) {
    return incomeError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const payload = await request.json().catch(() => null);
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.PaymentItemsRoutines)
        ? payload.PaymentItemsRoutines
        : payload
          ? [payload]
          : [];
    if (!rows.length)
      return Response.json(
        { message: "Data item rutin wajib diisi" },
        { status: 400 },
      );

    const validated = await Promise.all(
      rows.map(async (raw: unknown) => {
        if (!raw || typeof raw !== "object")
          throw new IncomeAuthError("Data item rutin tidak valid", 400);
        const input = validate(raw as Record<string, unknown>);
        const student = await prisma.userData.findUnique({
          where: { id: input.studentId },
          select: { majorId: true },
        });
        if (!student) throw new IncomeAuthError("Siswa tidak ditemukan", 404);
        assertMajorAccess(actor, student.majorId);
        const paymentType = await prisma.paymentType.findUnique({
          where: { id: input.paymentTypeId },
          select: { majorId: true },
        });
        if (!paymentType)
          throw new IncomeAuthError("Jenis tagihan tidak ditemukan", 404);
        assertMajorAccess(actor, paymentType.majorId);
        return input;
      }),
    );

    if (rows.length === 1) {
      const data = await prisma.paymentItemsRoutine.create({
        data: validated[0],
      });
      return Response.json({
        message: "Success create payment items routine",
        data,
      });
    }
    const result = await prisma.paymentItemsRoutine.createMany({
      data: validated,
    });
    return Response.json({
      message: "Success create payment items routine",
      count: result.count,
    });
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
    const id = text(body.id, "id", 100);
    const existing = await prisma.paymentItemsRoutine.findUnique({
      where: { id },
      select: { id: true, student: { select: { majorId: true } } },
    });
    if (!existing) throw new IncomeAuthError("Item rutin tidak ditemukan", 404);
    assertMajorAccess(actor, existing.student.majorId);
    const input = validate(body);
    const student = await prisma.userData.findUnique({
      where: { id: input.studentId },
      select: { majorId: true },
    });
    if (!student) throw new IncomeAuthError("Siswa tidak ditemukan", 404);
    assertMajorAccess(actor, student.majorId);
    const paymentType = await prisma.paymentType.findUnique({
      where: { id: input.paymentTypeId },
      select: { majorId: true },
    });
    if (!paymentType)
      throw new IncomeAuthError("Jenis tagihan tidak ditemukan", 404);
    assertMajorAccess(actor, paymentType.majorId);
    const data = await prisma.paymentItemsRoutine.update({
      where: { id },
      data: input,
    });
    return Response.json({
      message: `Success update payment items routine id: ${id}`,
      data,
    });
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
    if (!idList.length)
      return Response.json(
        { message: "Tidak ada id yang dikirim" },
        { status: 400 },
      );
    const items = await prisma.paymentItemsRoutine.findMany({
      where: { id: { in: idList } },
      select: { id: true, student: { select: { majorId: true } } },
    });
    for (const item of items) assertMajorAccess(actor, item.student.majorId);
    if (items.length !== idList.length)
      throw new IncomeAuthError("Sebagian item rutin tidak ditemukan", 404);
    const data = await prisma.paymentItemsRoutine.deleteMany({
      where: { id: { in: idList } },
    });
    return Response.json({
      message: `Deleted ${data.count} payment items routine`,
    });
  } catch (error) {
    return incomeError(error);
  }
}
