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
    const classId =
      typeof body.classId === "string" && body.classId.trim()
        ? body.classId.trim()
        : "";
    if (!classId) throw new IncomeAuthError("classId wajib diisi", 400);
    const paymentTypeId =
      typeof body.paymentTypeId === "string" && body.paymentTypeId.trim()
        ? body.paymentTypeId.trim()
        : "";
    if (!paymentTypeId)
      throw new IncomeAuthError("paymentTypeId wajib diisi", 400);
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0)
      throw new IncomeAuthError("amount harus lebih dari 0", 400);
    const paymentDate = new Date(String(body.paymentDate ?? ""));
    if (!body.paymentDate || Number.isNaN(paymentDate.getTime()))
      throw new IncomeAuthError("paymentDate tidak valid", 400);
    const accountBankId =
      typeof body.accountBankId === "string" && body.accountBankId.trim()
        ? body.accountBankId.trim()
        : "";
    if (!accountBankId)
      throw new IncomeAuthError("accountBankId wajib diisi", 400);
    const month =
      typeof body.month === "string" && body.month.trim()
        ? body.month.trim()
        : "";
    if (!month) throw new IncomeAuthError("month wajib diisi", 400);
    const status =
      typeof body.status === "string" && body.status.trim()
        ? body.status.trim()
        : "pending";
    if (!["pending", "paid", "overdue"].includes(status))
      throw new IncomeAuthError("Status pembayaran tidak valid", 400);

    const requestedMajorId =
      typeof body.majorId === "string" ? body.majorId : null;
    const scoped = scopedMajorId(actor, requestedMajorId);
    const paymentType = await prisma.paymentType.findUnique({
      where: { id: paymentTypeId },
      select: { majorId: true },
    });
    if (!paymentType)
      throw new IncomeAuthError("Jenis pembayaran tidak ditemukan", 404);
    assertMajorAccess(actor, paymentType.majorId);
    const majorId = scoped ?? paymentType.majorId;
    if (majorId !== paymentType.majorId)
      throw new IncomeAuthError("Jenis pembayaran tidak sesuai branch", 400);
    const bank = await prisma.accountBank.findUnique({
      where: { id: accountBankId },
      select: { majorId: true },
    });
    if (!bank) throw new IncomeAuthError("Rekening bank tidak ditemukan", 404);
    if (bank.majorId !== majorId)
      throw new IncomeAuthError("Rekening bank tidak sesuai branch", 400);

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

    const newPaymentBulk = await prisma.payment.createMany({
      data: students.map((student) => ({
        majorId,
        studentId: student.id,
        bendaharaId: actor.id,
        accountBankId,
        month,
        amount,
        dueDate: body.dueDate ? new Date(String(body.dueDate)) : null,
        status,
        notes:
          typeof body.notes === "string" ? body.notes.trim() || null : null,
        paymentDate,
        receiptNumber: `KWT-${crypto.randomUUID().substring(0, 12)}`,
      })),
    });

    return NextResponse.json(newPaymentBulk);
  } catch (error) {
    return incomeError(error);
  }
}
