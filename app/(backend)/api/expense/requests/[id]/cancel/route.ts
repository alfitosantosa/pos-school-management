import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { cancelRequest } from "@/lib/expense/service";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as {
      reason?: string;
    };
    return NextResponse.json({
      success: true,
      data: await cancelRequest(actor, id, body.reason ?? ""),
    });
  } catch (error) {
    return expenseError(error);
  }
}
