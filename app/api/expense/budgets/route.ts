import { getExpenseActor } from "@/lib/expense/access";
import { createBudgetAccount, listBudgetAccounts } from "@/lib/expense/budgets";
import { expenseError } from "@/lib/expense/http";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    return NextResponse.json(
      await listBudgetAccounts(actor, new URL(request.url).searchParams),
    );
  } catch (error) {
    return expenseError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    const data = await createBudgetAccount(actor, await request.json());
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return expenseError(error);
  }
}
