import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { decideLpj, saveLpj } from "@/lib/expense/service";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const input = await request.json();
    const data = await saveLpj(actor, (await params).id, input);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return expenseError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const input = await request.json();
    const data = await decideLpj(actor, (await params).id, input);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return expenseError(error);
  }
}
