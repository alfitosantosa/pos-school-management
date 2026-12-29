import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { getSummary } from "@/lib/expense/service";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    const data = await getSummary(actor);
    return NextResponse.json(data);
  } catch (error) {
    return expenseError(error);
  }
}
