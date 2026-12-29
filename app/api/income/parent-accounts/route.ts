import { createLocalAccountIssuer } from "@better-auth/core/db";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
  scopedMajorId,
} from "@/lib/income/access";
import { isIncomeTreasurerRole } from "@/lib/auth/roleAccess";
import { NextRequest, NextResponse } from "next/server";

function text(value: unknown, label: string, max = 200) {
  if (typeof value !== "string" || !value.trim())
    throw new IncomeAuthError(`${label} wajib diisi`, 400);
  const result = value.trim();
  if (result.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return result;
}

function optionalText(value: unknown, label: string, max = 200) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string")
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  const result = value.trim();
  if (result.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return result || null;
}

async function getParentRole() {
  const role = await prisma.role.findFirst({
    where: { name: { equals: "Parent", mode: "insensitive" } },
  });
  if (!role) throw new IncomeAuthError("Role Parent belum tersedia", 404);
  return role;
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const role = await getParentRole();
    const majorId = scopedMajorId(actor, null);
    const studentWhere = {
      role: { name: { equals: "Student", mode: "insensitive" as const } },
      ...(majorId ? { majorId } : {}),
    };
    const [students, allAccounts] = await Promise.all([
      prisma.userData.findMany({
        where: studentWhere,
        select: {
          id: true,
          name: true,
          nisn: true,
          majorId: true,
          class: { select: { name: true } },
          major: { select: { id: true, name: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.userData.findMany({
        where: { roleId: role.id },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              banned: true,
              emailVerified: true,
            },
          },
        },
        orderBy: { name: "asc" },
      }),
    ]);
    const scopedStudentIds = new Set(students.map((student) => student.id));
    const accounts = isIncomeTreasurerRole(actor.role)
      ? allAccounts.filter((account) =>
          (account.studentIds ?? []).some((id) => scopedStudentIds.has(id)),
        )
      : allAccounts;
    const allChildIds = [
      ...new Set(accounts.flatMap((account) => account.studentIds ?? [])),
    ];
    const children = allChildIds.length
      ? await prisma.userData.findMany({
          where: { id: { in: allChildIds } },
          select: {
            id: true,
            name: true,
            nisn: true,
            majorId: true,
            class: { select: { name: true } },
            major: { select: { id: true, name: true } },
          },
        })
      : [];
    const childMap = new Map(children.map((child) => [child.id, child]));
    return NextResponse.json({
      accounts: accounts.map((account) => ({
        ...account,
        children: (account.studentIds ?? [])
          .map((id) => childMap.get(id))
          .filter(Boolean),
      })),
      students,
    });
  } catch (error) {
    return incomeError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const name = text(body.name, "Nama", 150);
    const email = text(body.email, "Email", 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new IncomeAuthError("Email tidak valid", 400);
    const password = text(body.password, "Password", 200);
    if (password.length < 8)
      throw new IncomeAuthError("Password minimal 8 karakter", 400);
    const parentPhone = optionalText(body.parentPhone, "No. HP", 50);
    const relation = optionalText(body.relation, "Relasi", 50);
    if (!Array.isArray(body.studentIds))
      throw new IncomeAuthError("Siswa wajib dipilih", 400);
    const studentIds = [
      ...new Set(
        body.studentIds.filter(
          (id): id is string => typeof id === "string" && !!id.trim(),
        ),
      ),
    ];
    if (studentIds.length === 0)
      throw new IncomeAuthError("Pilih minimal satu anak", 400);

    const students = await prisma.userData.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, majorId: true },
    });
    if (students.length !== studentIds.length)
      throw new IncomeAuthError("Sebagian siswa tidak ditemukan", 400);
    for (const student of students) assertMajorAccess(actor, student.majorId);

    const existingUser = await prisma.user.findUnique({ where: { email } });
    const existingData = await prisma.userData.findFirst({ where: { email } });
    if (existingUser || existingData)
      throw new IncomeAuthError("Email sudah terdaftar", 400);

    const role = await getParentRole();
    const hashedPassword = await hashPassword(password);
    const userId = crypto.randomUUID();

    const created = await prisma.$transaction(async (tx) => {
      await tx.user.create({
        data: {
          id: userId,
          name,
          email,
          emailVerified: false,
          role: "user",
        },
      });
      await tx.account.create({
        data: {
          id: crypto.randomUUID(),
          accountId: userId,
          providerId: "credential",
          issuer: createLocalAccountIssuer("credential"),
          userId,
          password: hashedPassword,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
      return tx.userData.create({
        data: {
          userId,
          roleId: role.id,
          name,
          email,
          parentPhone,
          relation,
          studentIds,
          isActive: true,
          status: "active",
        },
        include: {
          user: { select: { id: true, email: true, banned: true } },
        },
      });
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return incomeError(error);
  }
}
