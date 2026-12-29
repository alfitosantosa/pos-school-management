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
    const body = (await request.json().catch(() => null)) as {
      reason?: unknown;
    } | null;
    const reason =
      typeof body?.reason === "string" ? body.reason.trim().slice(0, 1000) : "";
    if (!reason)
      throw new IncomeAuthError("Alasan penolakan wajib diisi", 400);

    const existing = await prisma.parentPaymentRequest.findUnique({
      where: { id },
      select: { id: true, status: true, majorId: true },
    });
    if (!existing)
      throw new IncomeAuthError("Permintaan tidak ditemukan", 404);
    assertMajorAccess(actor, existing.majorId);
    if (existing.status !== "awaiting_verification")
      throw new IncomeAuthError(
        "Hanya permintaan menunggu verifikasi yang bisa ditolak",
        400,
      );
    const updated = await prisma.parentPaymentRequest.update({
      where: { id },
      data: {
        status: "rejected",
        reviewNotes: reason,
        reviewedBy: actor.id,
        reviewedAt: new Date(),
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return incomeError(error);
  }
}
