import { prisma } from "@/lib/db/prisma";
import { PARENT_PAYMENT_EXPIRY_MS } from "@/lib/parent/parentPaymentStatus";

// ponytail: throttle proses-lokal 30 detik; pakai cron kalau instance >1.
const EXPIRY_CHECK_INTERVAL_MS = 30_000;
let lastCheckAt = 0;

/**
 * Lazy expiry: requests left unpaid past the 24h window stop locking bills.
 * Called on read/create rather than a cron so the portal stays consistent.
 * Read paths are throttled; mutating paths pass `force` for exact status.
 */
export async function expireStaleParentPaymentRequests(
  scope: {
    parentId?: string;
    majorId?: string;
    studentId?: string;
  } = {},
  options?: { force?: boolean },
) {
  const now = Date.now();
  if (!options?.force && now - lastCheckAt < EXPIRY_CHECK_INTERVAL_MS) return;
  lastCheckAt = now;
  const cutoff = new Date(now - PARENT_PAYMENT_EXPIRY_MS);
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
