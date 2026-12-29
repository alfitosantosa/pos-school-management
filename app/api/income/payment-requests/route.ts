import { prisma } from "@/lib/db/prisma";
import { incomeError, requireIncomeActor, scopedMajorId } from "@/lib/income/access";
import { expireStaleParentPaymentRequests } from "@/lib/parent/parentPaymentExpiry";
import { NextRequest, NextResponse } from "next/server";

const STATUSES = [
  "awaiting_payment",
  "awaiting_verification",
  "approved",
  "rejected",
  "cancelled",
  "expired",
];

export async function GET(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim();
    const majorId = scopedMajorId(actor, null);
    await expireStaleParentPaymentRequests(majorId ? { majorId } : {});
    const requests = await prisma.parentPaymentRequest.findMany({
      where: {
        ...(majorId ? { majorId } : {}),
        ...(status && STATUSES.includes(status) ? { status } : {}),
      },
      include: {
        parent: { select: { id: true, name: true, email: true, parentPhone: true } },
        student: { select: { id: true, name: true, nisn: true } },
        reviewer: { select: { id: true, name: true } },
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
        payment: { select: { id: true, receiptNumber: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(requests);
  } catch (error) {
    return incomeError(error);
  }
}
