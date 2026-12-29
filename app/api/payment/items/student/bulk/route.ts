import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const name =
      typeof body.name === "string" && body.name.trim() ? body.name.trim() : "";
    const paymentTypeId =
      typeof body.paymentTypeId === "string" && body.paymentTypeId.trim()
        ? body.paymentTypeId.trim()
        : "";
    const month =
      typeof body.month === "string" && body.month.trim()
        ? body.month.trim()
        : "";
    const year =
      typeof body.year === "string" && body.year.trim() ? body.year.trim() : "";
    const classId =
      typeof body.classId === "string" && body.classId.trim()
        ? body.classId.trim()
        : "";
    const skuType =
      typeof body.skuType === "string" && body.skuType.trim()
        ? body.skuType.trim()
        : "";
    const quantity = Number(body.quantity);
    const amount = Number(body.amount);
    if (!name || !paymentTypeId || !month || !year || !classId || !skuType)
      throw new IncomeAuthError("Field wajib belum lengkap", 400);
    if (!Number.isFinite(quantity) || quantity <= 0)
      throw new IncomeAuthError("quantity harus lebih dari 0", 400);
    if (!Number.isFinite(amount) || amount < 0)
      throw new IncomeAuthError("amount tidak valid", 400);
    if (!/^\d{2}$/.test(month) || Number(month) < 1 || Number(month) > 12)
      throw new IncomeAuthError("month harus MM (01-12)", 400);
    if (!/^\d{4}$/.test(year))
      throw new IncomeAuthError("year harus YYYY", 400);

    const paymentType = await prisma.paymentType.findUnique({
      where: { id: paymentTypeId },
      select: { majorId: true },
    });
    if (!paymentType)
      throw new IncomeAuthError("Jenis tagihan tidak ditemukan", 404);
    assertMajorAccess(actor, paymentType.majorId);
    const requestedMajorId =
      typeof body.majorId === "string" ? body.majorId : null;
    const scoped = scopedMajorId(actor, requestedMajorId);
    const majorId = scoped ?? paymentType.majorId;
    if (majorId !== paymentType.majorId)
      throw new IncomeAuthError("Jenis tagihan tidak sesuai branch", 400);
    if (classId !== "all") {
      const cls = await prisma.class.findUnique({
        where: { id: classId },
        select: { majorId: true },
      });
      if (!cls) throw new IncomeAuthError("Kelas tidak ditemukan", 404);
      assertMajorAccess(actor, cls.majorId);
      if (cls.majorId !== majorId)
        throw new IncomeAuthError("Kelas tidak sesuai branch", 400);
    }

    const students = await prisma.userData.findMany({
      where: {
        role: { name: "Student" },
        majorId,
        ...(classId === "all" ? {} : { classId }),
      },
      select: { id: true },
    });
    if (!students.length)
      throw new IncomeAuthError(
        "Tidak ada siswa pada kelas/branch tersebut",
        400,
      );

    const bool = (value: unknown, fallback = false) =>
      typeof value === "boolean" ? value : value === "true" ? true : fallback;
    const subtotal = Math.round(amount * quantity * 100) / 100;
    const result = await prisma.paymentItems.createMany({
      data: students.map((student) => ({
        name,
        skuType,
        paymentTypeId,
        month,
        year,
        isPaid: bool(body.isPaid),
        isMonthly: bool(body.isMonthly),
        isActive: body.isActive === undefined ? true : bool(body.isActive),
        isFixedAmount: bool(body.isFixedAmount),
        isFixedQuantity: bool(body.isFixedQuantity),
        quantity,
        amount,
        subtotal,
        studentId: student.id,
      })),
    });

    return NextResponse.json(result);
  } catch (error) {
    return incomeError(error);
  }
}
