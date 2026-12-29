import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const { id } = await params;
    const existing = await prisma.parentPaymentRequest.findUnique({
      where: { id },
      select: { id: true, status: true, majorId: true },
    });
    if (!existing)
      throw new IncomeAuthError("Permintaan tidak ditemukan", 404);
    assertMajorAccess(actor, existing.majorId);
    if (existing.status !== "awaiting_payment")
      throw new IncomeAuthError(
        "Hanya permintaan yang menunggu pembayaran yang bisa dibatalkan",
        400,
      );

    const updated = await prisma.parentPaymentRequest.updateMany({
      where: { id, status: "awaiting_payment" },
      data: {
        status: "cancelled",
        reviewedBy: actor.id,
        reviewedAt: new Date(),
      },
    });
    if (updated.count === 0)
      throw new IncomeAuthError(
        "Status permintaan berubah, muat ulang lalu coba lagi",
        409,
      );

    const result = await prisma.parentPaymentRequest.findUnique({
      where: { id },
    });
    return NextResponse.json(result);
  } catch (error) {
    return incomeError(error);
  }
}
