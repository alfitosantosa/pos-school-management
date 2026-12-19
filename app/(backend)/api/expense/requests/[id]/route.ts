import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { getRequest, updateRequest } from "@/lib/expense/service";
import { NextRequest, NextResponse } from "next/server";

const getId = async (params: Promise<{ id: string }>) => (await params).id;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const data = await getRequest(actor, await getId(params));
    return NextResponse.json(data);
  } catch (error) {
    return expenseError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getExpenseActor(request);
    const input = await request.json();
    const data = await updateRequest(actor, await getId(params), input);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return expenseError(error);
  }
}
