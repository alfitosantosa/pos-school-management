import { ExpenseAuthError, getExpenseActor } from "@/lib/expense/access";
import { expenseError } from "@/lib/expense/http";
import { storeUpload } from "@/lib/expense/storage";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    if (!actor.id) throw new ExpenseAuthError("Unauthorized", 401);

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: "File tidak ditemukan" }, { status: 400 });
    }
    const stored = await storeUpload(file);
    return NextResponse.json({ success: true, data: stored }, { status: 201 });
  } catch (error) {
    return expenseError(error);
  }
}
