import { prisma } from "@/lib/db/prisma";
import {
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const requested = await params;
  try {
    const actor = await requireIncomeActor(request);
    const id = scopedMajorId(actor, requested.id);
    const paymentTypes = await prisma.paymentType.findMany({
      where: {
        majorId: id,
      },
      include: {
        major: true,
      },
    });
    return NextResponse.json(paymentTypes);
  } catch (error) {
    return incomeError(error);
  }
}
