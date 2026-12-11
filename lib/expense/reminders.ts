import { prisma } from "@/lib/prisma";
import { getExpenseSettings } from "./settings";

/** FR-28: notify treasurers about overdue LPJ once per day and report the overdue count. */
export async function sendLpjReminders(now = new Date()) {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const overdue = await prisma.expenseRequest.findMany({
    where: {
      status: { in: ["DISBURSED", "IN_USE", "LPJ_REVISION", "LPJ_SUBMITTED"] },
      lpjDueDate: { lt: now },
    },
    select: { id: true, number: true, treasurerId: true, lpjDueDate: true },
  });

  let notified = 0;
  for (const request of overdue) {
    const link = `/dashboard/expense/lpj/${request.id}`;
    const already = await prisma.expenseNotification.findFirst({ where: { link, createdAt: { gte: startOfDay } } });
    if (already) continue;

    const treasurer = await prisma.userData.findUnique({ where: { id: request.treasurerId }, select: { userId: true } });
    if (treasurer?.userId) {
      await prisma.expenseNotification.create({
        data: { userId: treasurer.userId, link, message: `LPJ ${request.number} sudah terlambat. Segera kirim laporan pertanggungjawaban.` },
      });
      notified += 1;
    }
  }

  return { overdue: overdue.length, notified };
}

/** Business rule 5: block new requests while the treasurer has an overdue LPJ, when enabled. */
export async function hasOverdueLpj(treasurerId: string) {
  const settings = await getExpenseSettings();
  if (!settings.blockOnOverdueLpj) return false;
  const count = await prisma.expenseRequest.count({
    where: { treasurerId, lpjDueDate: { lt: new Date() }, status: { in: ["DISBURSED", "IN_USE", "LPJ_REVISION"] } },
  });
  return count > 0;
}
