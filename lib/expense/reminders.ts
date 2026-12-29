import { prisma } from "@/lib/db/prisma";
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
  if (!overdue.length) return { overdue: 0, notified: 0 };

  const treasurerIds = [
    ...new Set(overdue.map((request) => request.treasurerId)),
  ];
  const links = overdue.map(
    (request) => `/dashboard/expense/lpj/${request.id}`,
  );
  const [treasurers, existing] = await Promise.all([
    prisma.userData.findMany({
      where: { id: { in: treasurerIds } },
      select: { id: true, userId: true },
    }),
    prisma.expenseNotification.findMany({
      where: { link: { in: links }, createdAt: { gte: startOfDay } },
      select: { link: true },
    }),
  ]);
  const userIdByTreasurer = new Map(
    treasurers.map((row) => [row.id, row.userId]),
  );
  const alreadyLinked = new Set(existing.map((row) => row.link));
  const notifications = overdue.flatMap((request) => {
    const link = `/dashboard/expense/lpj/${request.id}`;
    const userId = userIdByTreasurer.get(request.treasurerId);
    if (!userId || alreadyLinked.has(link)) return [];
    return [
      {
        userId,
        link,
        message: `LPJ ${request.number} sudah terlambat. Segera kirim laporan pertanggungjawaban.`,
      },
    ];
  });
  if (notifications.length)
    await prisma.expenseNotification.createMany({ data: notifications });

  return { overdue: overdue.length, notified: notifications.length };
}

/** Business rule 5: block new requests while the treasurer has an overdue LPJ, when enabled. */
export async function hasOverdueLpj(treasurerId: string) {
  const settings = await getExpenseSettings();
  if (!settings.blockOnOverdueLpj) return false;
  const count = await prisma.expenseRequest.count({
    where: {
      treasurerId,
      lpjDueDate: { lt: new Date() },
      status: { in: ["DISBURSED", "IN_USE", "LPJ_REVISION"] },
    },
  });
  return count > 0;
}
