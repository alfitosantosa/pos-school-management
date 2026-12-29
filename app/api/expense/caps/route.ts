import { getExpenseActor } from "@/lib/expense/access";
import { listUnitCaps, setUnitCap } from "@/lib/expense/budgets";
import { expenseError } from "@/lib/expense/http";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    await getExpenseActor(request);
    const academicYear =
      new URL(request.url).searchParams.get("academicYear") ?? undefined;
    return NextResponse.json({ data: await listUnitCaps(academicYear) });
  } catch (error) {
    return expenseError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    return NextResponse.json({
      success: true,
      data: await setUnitCap(actor, await request.json()),
    });
  } catch (error) {
    return expenseError(error);
  }
}
