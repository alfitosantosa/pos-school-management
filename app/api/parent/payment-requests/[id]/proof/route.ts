import { prisma } from "@/lib/db/prisma";
import { ExpenseFileError, storeUpload } from "@/lib/expense/storage";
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
    if (existing.status === "expired")
      throw new IncomeAuthError(
        "Batas pembayaran sudah lewat. Silakan buat pembayaran baru.",
        400,
      );
    if (existing.status !== "awaiting_payment")
      throw new IncomeAuthError(
        "Bukti hanya bisa diunggah saat menunggu pembayaran",
        400,
      );

    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");
    if (!(file instanceof File))
      throw new IncomeAuthError("Bukti transfer wajib dikirim", 400);
    let stored;
    try {
      stored = await storeUpload(file);
    } catch (error) {
      if (error instanceof ExpenseFileError)
        throw new IncomeAuthError(error.message, 400);
      throw error;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const moved = await tx.parentPaymentRequest.updateMany({
        where: { id, parentId: actor.parentId, status: "awaiting_payment" },
        data: { status: "awaiting_verification", submittedAt: new Date() },
      });
      if (moved.count === 0)
        throw new IncomeAuthError(
          "Status permintaan berubah, muat ulang lalu coba lagi",
          409,
        );
      return tx.parentPaymentRequest.update({
        where: { id },
        data: {
          proofs: {
            create: {
              fileUrl: stored.url,
              fileName: stored.fileName,
              mimeType: stored.mimeType,
              size: stored.size,
            },
          },
        },
        include: {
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
          payment: {
            select: { id: true, receiptNumber: true, status: true },
          },
        },
      });
    });
    return NextResponse.json(updated);
  } catch (error) {
    return incomeError(error);
  }
}
