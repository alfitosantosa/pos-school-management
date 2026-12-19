import { getExpenseActor } from "@/lib/expense/access";
import {
  endorseBudgetAccount,
  returnBudgetAccount,
} from "@/lib/expense/budgets";
import { expenseError } from "@/lib/expense/http";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as {
      decision?: "ENDORSE" | "RETURN";
      note?: string;
    };
    const data =
      body.decision === "RETURN"
        ? await returnBudgetAccount(actor, id, body.note ?? "")
        : await endorseBudgetAccount(actor, id, body.note);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return expenseError(error);
  }
}
