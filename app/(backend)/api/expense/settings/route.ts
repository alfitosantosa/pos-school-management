import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import {
  getExpenseSettings,
  updateExpenseSettings,
} from "@/lib/expense/settings";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    await getExpenseActor(request);
    return NextResponse.json(await getExpenseSettings());
  } catch (error) {
    return expenseError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    const input = await request.json();
    return NextResponse.json(await updateExpenseSettings(actor, input));
  } catch (error) {
    return expenseError(error);
  }
}
