import { getExpenseActor } from "@/lib/expense/access";
import { listSelectableAccounts } from "@/lib/expense/budgets";
import { expenseError } from "@/lib/expense/http";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    return NextResponse.json({ data: await listSelectableAccounts(actor) });
  } catch (error) {
    return expenseError(error);
  }
}
