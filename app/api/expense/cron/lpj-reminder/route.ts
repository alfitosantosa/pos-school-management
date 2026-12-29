import { canApprove, getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { sendLpjReminders } from "@/lib/expense/reminders";
import { NextRequest, NextResponse } from "next/server";

/** Daily reminder job. Call with `x-cron-secret: $CRON_SECRET` or as an admin session. */
export async function GET(request: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;
    const provided =
      request.headers.get("x-cron-secret") ??
      request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    const secretOk = Boolean(secret && provided === secret);

    if (!secretOk) {
      const actor = await getExpenseActor(request).catch(() => null);
      if (!actor || !canApprove(actor))
        return NextResponse.json(
          { success: false, message: "Unauthorized" },
          { status: 401 },
        );
    }

    const result = await sendLpjReminders();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return expenseError(error);
  }
}
