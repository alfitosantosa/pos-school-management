import { getExpenseActor } from "@/lib/expense/access";
import {
  EXPENSE_APPROVER_ROLES,
  EXPENSE_PAGE_ROLES,
  hasExpenseRole,
} from "@/lib/expense/constants";
import { expenseError } from "@/lib/expense/http";
import { ExpenseFileError, storeUpload } from "@/lib/expense/storage";
import { NextRequest, NextResponse } from "next/server";

const UPLOAD_ROLES = [
  ...EXPENSE_PAGE_ROLES.pengajuan,
  ...EXPENSE_APPROVER_ROLES,
];

export async function POST(request: NextRequest) {
  try {
    const actor = await getExpenseActor(request);
    if (!hasExpenseRole(actor.role, UPLOAD_ROLES)) {
      return NextResponse.json(
        {
          success: false,
          message: "Anda tidak berwenang mengunggah lampiran pengeluaran",
        },
        { status: 403 },
      );
    }

    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "File wajib dikirim" },
        { status: 400 },
      );
    }

    const stored = await storeUpload(file);
    return NextResponse.json(stored, { status: 201 });
  } catch (error) {
    if (error instanceof ExpenseFileError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 },
      );
    }
    return expenseError(error);
  }
}
