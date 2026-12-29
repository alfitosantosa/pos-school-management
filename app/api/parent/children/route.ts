import { prisma } from "@/lib/db/prisma";
import { incomeError, requireParentActor } from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireParentActor(request);
    const children = actor.studentIds.length
      ? await prisma.userData.findMany({
          where: { id: { in: actor.studentIds } },
          select: {
            id: true,
            name: true,
            nisn: true,
            majorId: true,
            class: { select: { name: true } },
            major: { select: { id: true, name: true } },
            paymentItems: {
              where: { isPaid: false },
              select: { subtotal: true },
            },
          },
          orderBy: { name: "asc" },
        })
      : [];
    return NextResponse.json(
      children.map(({ paymentItems, ...child }) => ({
        ...child,
        unpaidCount: paymentItems.length,
        unpaidTotal: paymentItems.reduce(
          (sum, item) => sum + Number(item.subtotal),
          0,
        ),
      })),
    );
  } catch (error) {
    return incomeError(error);
  }
}
