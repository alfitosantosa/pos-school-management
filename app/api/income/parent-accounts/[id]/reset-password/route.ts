import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireIncomeTreasurerActor(await requireIncomeActor(request));
    const { id } = await params;
    const body = (await request.json().catch(() => null)) as {
      password?: unknown;
    } | null;
    const password =
      typeof body?.password === "string" ? body.password.trim() : "";
    if (password.length < 8)
      throw new IncomeAuthError("Password minimal 8 karakter", 400);

    const target = await prisma.userData.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!target || !target.role?.name?.toLowerCase().includes("parent"))
      throw new IncomeAuthError("Akun orang tua tidak ditemukan", 404);
    if (!target.userId)
      throw new IncomeAuthError("Akun belum tertaut ke login", 400);

    const hashed = await hashPassword(password);
    const account = await prisma.account.findFirst({
      where: { userId: target.userId, providerId: "credential" },
    });
    if (account) {
      await prisma.account.update({
        where: { id: account.id },
        data: { password: hashed },
      });
    } else {
      await prisma.account.create({
        data: {
          id: crypto.randomUUID(),
          accountId: target.userId,
          providerId: "credential",
          userId: target.userId,
          password: hashed,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return incomeError(error);
  }
}
