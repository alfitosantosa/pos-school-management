import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { verifyReceipt } from "@/lib/expense/service";
import { NextRequest, NextResponse } from "next/server";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; receiptId: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const { id, receiptId } = await params;
    const input = await request.json();
    const data = await verifyReceipt(actor, id, receiptId, input);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return expenseError(error);
  }
}
