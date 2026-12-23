import { prisma } from "@/lib/prisma";
import { PARENT_PAYMENT_EXPIRY_MS } from "@/lib/parentPaymentStatus";

/**
 * Lazy expiry: requests left unpaid past the 24h window stop locking bills.
 * Called on read/create rather than a cron so the portal stays consistent.
 */
export async function expireStaleParentPaymentRequests(scope: {
  parentId?: string;
  majorId?: string;
  studentId?: string;
} = {}) {
  const cutoff = new Date(Date.now() - PARENT_PAYMENT_EXPIRY_MS);
  await prisma.parentPaymentRequest.updateMany({
    where: {
      status: "awaiting_payment",
      createdAt: { lt: cutoff },
      ...(scope.parentId ? { parentId: scope.parentId } : {}),
      ...(scope.majorId ? { majorId: scope.majorId } : {}),
      ...(scope.studentId ? { studentId: scope.studentId } : {}),
    },
    data: { status: "expired" },
  });
}
