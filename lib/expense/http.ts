import { handlePrismaError } from "@/lib/api/errorHandlerBackend";
import { NextResponse } from "next/server";
import { ExpenseAuthError } from "./access";
import { ExpenseFileError } from "./storage";

/** Map module errors to their HTTP status, everything else to the shared Prisma handler. */
export function expenseError(error: unknown) {
  if (error instanceof ExpenseAuthError) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: error.status },
    );
  }
  if (error instanceof ExpenseFileError) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 },
    );
  }
  return handlePrismaError(error);
}
