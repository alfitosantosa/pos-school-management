import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { reportExpenseRequests } from "@/lib/expense/reports";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    const data = await reportExpenseRequests(
      actor,
      new URL(request.url).searchParams,
    );
    return NextResponse.json(data);
  } catch (error) {
    return expenseError(error);
  }
}
