import { prisma } from "@/lib/db/prisma";
import {
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ majorId: string }> },
) {
  const requested = await params;

  if (!requested.majorId) {
    return NextResponse.json({ error: "majorId required" }, { status: 400 });
  }

  try {
    const actor = await requireIncomeActor(request);
    const majorId = scopedMajorId(actor, requested.majorId);
    const payments = await prisma.paymentItems.findMany({
      where: {
        student: {
          majorId: majorId,
        },
      },
      include: {
        // student: true,
        PaymentType: true,
        payment: true,
        student: {
          include: {
            class: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    return NextResponse.json(payments);
  } catch (error) {
    return incomeError(error);
  }
}
