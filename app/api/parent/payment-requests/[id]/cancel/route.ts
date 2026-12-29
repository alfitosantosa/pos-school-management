import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  incomeError,
  requireParentActor,
} from "@/lib/income/access";
import { expireStaleParentPaymentRequests } from "@/lib/parent/parentPaymentExpiry";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireParentActor(request);
    const { id } = await params;
    await expireStaleParentPaymentRequests(
      { parentId: actor.parentId },
      { force: true },
    );
    const existing = await prisma.parentPaymentRequest.findFirst({
      where: { id, parentId: actor.parentId },
      select: { id: true, status: true },
    });
    if (!existing)
      throw new IncomeAuthError("Permintaan tidak ditemukan", 404);
    if (existing.status !== "awaiting_payment")
      throw new IncomeAuthError(
        "Hanya permintaan yang menunggu pembayaran bisa dibatalkan",
        400,
      );
    const updated = await prisma.parentPaymentRequest.update({
      where: { id },
      data: { status: "cancelled" },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return incomeError(error);
  }
}
