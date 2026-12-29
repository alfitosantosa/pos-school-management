import { getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { createRequest, listRequests } from "@/lib/expense/service";
import { auth } from "@/lib/auth/auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    // Public shape for client filters: `page` opts into pagination, matching /api/payment/filterdate.
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user)
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    const actor = await getExpenseActor(request);
    const data = await listRequests(actor, new URL(request.url).searchParams);
    return NextResponse.json(data);
  } catch (error) {
    return expenseError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    const input = await request.json();
    const result = await createRequest(actor, input);
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    return expenseError(error);
  }
}
