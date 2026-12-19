import { getExpenseActor } from "@/lib/expense/access";
import { expenseDashboard } from "@/lib/expense/dashboard";
import { expenseError } from "@/lib/expense/http";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    const data = await expenseDashboard(
      actor,
      new URL(request.url).searchParams,
    );
    return NextResponse.json(data);
  } catch (error) {
    return expenseError(error);
  }
}
