import { prisma } from "@/lib/db/prisma";
import {
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const { searchParams } = new URL(request.url);
    const requestedMajorId = searchParams.get("majorId");

    if (!requestedMajorId) {
      return NextResponse.json(
        { error: "majorId wajib diisi" },
        { status: 400 },
      );
    }
    const majorId = scopedMajorId(actor, requestedMajorId);

    const limit = Math.min(
      parseInt(searchParams.get("limit") ?? "50") || 50,
      200,
    );

    const data = await prisma.paymentSubmission.findMany({
      where: { majorId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json(data);
  } catch (error) {
    return incomeError(error);
  }
}
