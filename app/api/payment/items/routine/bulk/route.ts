import { prisma } from "@/lib/db/prisma";
import {
  IncomeActor,
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
} from "@/lib/income/access";
import { NextRequest } from "next/server";

function validate(raw: Record<string, unknown>): RoutineInput {
  const studentId =
    typeof raw.studentId === "string" ? raw.studentId.trim() : "";
  const paymentTypeId =
    typeof raw.paymentTypeId === "string" ? raw.paymentTypeId.trim() : "";
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const quantity = Number(raw.quantity);
  const amount = Number(raw.amount);
  if (!studentId || !paymentTypeId || !name)
    throw new IncomeAuthError("Field wajib belum lengkap", 400);
  if (!Number.isFinite(quantity) || quantity <= 0)
    throw new IncomeAuthError("quantity harus lebih dari 0", 400);
  if (!Number.isFinite(amount) || amount < 0)
    throw new IncomeAuthError("amount tidak valid", 400);
  return {
    studentId,
    paymentTypeId,
    name,
    quantity,
    amount,
    subtotal: Math.round(amount * quantity * 100) / 100,
  };
}

interface RoutineInput {
  studentId: string;
  paymentTypeId: string;
  name: string;
  quantity: number;
  amount: number;
  subtotal: number;
}

async function assertScoped(actor: IncomeActor, input: RoutineInput) {
  const [student, paymentType] = await Promise.all([
    prisma.userData.findUnique({
      where: { id: input.studentId },
      select: { majorId: true },
    }),
    prisma.paymentType.findUnique({
      where: { id: input.paymentTypeId },
      select: { majorId: true },
    }),
  ]);
  if (!student) throw new IncomeAuthError("Siswa tidak ditemukan", 404);
  if (!paymentType)
    throw new IncomeAuthError("Jenis tagihan tidak ditemukan", 404);
  assertMajorAccess(actor, student.majorId);
  assertMajorAccess(actor, paymentType.majorId);
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object")
      throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const input = validate(body as Record<string, unknown>);
    await assertScoped(actor, input);
    const data = await prisma.paymentItemsRoutine.create({ data: input });
    return Response.json({
      message: "Success create payment items routine",
      data,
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
    if (!body || typeof body.id !== "string")
      throw new IncomeAuthError("id wajib dikirim", 400);
    const existing = await prisma.paymentItemsRoutine.findUnique({
      where: { id: body.id },
      select: { student: { select: { majorId: true } } },
    });
    if (!existing) throw new IncomeAuthError("Item rutin tidak ditemukan", 404);
    assertMajorAccess(actor, existing.student.majorId);
    const input = validate(body);
    await assertScoped(actor, input);
    const data = await prisma.paymentItemsRoutine.update({
      where: { id: body.id },
      data: input,
    });
    return Response.json({
      message: `Success update payment items routine id: ${body.id}`,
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
      throw new IncomeAuthError("Tidak ada id yang dikirim", 400);
    const rows = await prisma.paymentItemsRoutine.findMany({
      where: { id: { in: idList } },
      select: { id: true, name: true, student: { select: { majorId: true } } },
    });
    if (rows.length !== idList.length)
      throw new IncomeAuthError("Sebagian item rutin tidak ditemukan", 404);
    for (const row of rows) assertMajorAccess(actor, row.student.majorId);
    const data = await prisma.paymentItemsRoutine.deleteMany({
      where: { id: { in: idList } },
    });
    return Response.json({
      message: `Deleted ${data.count} payment items routine ${rows[0]?.name ?? ""}`,
    });
  } catch (error) {
    return incomeError(error);
  }
}
