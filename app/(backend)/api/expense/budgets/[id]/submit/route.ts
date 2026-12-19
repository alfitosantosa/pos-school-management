import { getExpenseActor } from "@/lib/expense/access";
import { submitBudgetAccount } from "@/lib/expense/budgets";
import { expenseError } from "@/lib/expense/http";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const { id } = await params;
    return NextResponse.json({
      success: true,
      data: await submitBudgetAccount(actor, id),
    });
  } catch (error) {
    return expenseError(error);
  }
}
