import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { submitRequest } from "@/lib/expense/service";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const data = await submitRequest(actor, (await params).id);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return expenseError(error);
  }
}
