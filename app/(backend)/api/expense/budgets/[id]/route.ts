import { getExpenseActor } from "@/lib/expense/access";
import {
  deleteBudgetAccount,
  updateBudgetAccount,
} from "@/lib/expense/budgets";
import { expenseError } from "@/lib/expense/http";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const { id } = await params;
    const data = await updateBudgetAccount(actor, id, await request.json());
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return expenseError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const { id } = await params;
    return NextResponse.json({
      success: true,
      data: await deleteBudgetAccount(actor, id),
    });
  } catch (error) {
    return expenseError(error);
  }
}
