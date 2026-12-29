import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  incomeError,
  requireIncomeActor,
  requireIncomeTreasurerActor,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

function optionalText(value: unknown, label: string, max = 200) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string")
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  const result = value.trim();
  if (result.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return result || null;
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireIncomeActor(request);
    requireIncomeTreasurerActor(actor);
    const { id } = await params;
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);

    const target = await prisma.userData.findUnique({
      where: { id },
      include: { role: true, user: true },
    });
    if (!target || !target.role?.name?.toLowerCase().includes("parent"))
      throw new IncomeAuthError("Akun orang tua tidak ditemukan", 404);

    const name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim().slice(0, 150)
        : target.name;
    const email =
      typeof body.email === "string" && body.email.trim()
        ? body.email.trim().toLowerCase()
        : target.email;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new IncomeAuthError("Email tidak valid", 400);
    const parentPhone =
      body.parentPhone !== undefined
        ? optionalText(body.parentPhone, "No. HP", 50)
        : target.parentPhone;
    const relation =
      body.relation !== undefined
        ? optionalText(body.relation, "Relasi", 50)
        : target.relation;
    const isActive =
      typeof body.isActive === "boolean" ? body.isActive : target.isActive;

    let studentIds = target.studentIds ?? [];
    if (body.studentIds !== undefined) {
      if (!Array.isArray(body.studentIds))
        throw new IncomeAuthError("Daftar siswa tidak valid", 400);
      studentIds = [
        ...new Set(
          body.studentIds.filter(
            (sid): sid is string => typeof sid === "string" && !!sid.trim(),
          ),
        ),
      ];
      if (studentIds.length === 0)
        throw new IncomeAuthError("Pilih minimal satu anak", 400);

      const ownStudents = await prisma.userData.findMany({
        where: {
          majorId: actor.majorId ?? "__none__",
          role: { name: { equals: "Student", mode: "insensitive" } },
        },
        select: { id: true },
      });
      const ownIds = new Set(ownStudents.map((student) => student.id));
      const outsideExisting = (target.studentIds ?? []).filter(
        (sid) => !ownIds.has(sid),
      );
      for (const sid of outsideExisting) {
        if (!studentIds.includes(sid))
          throw new IncomeAuthError(
            "Tidak bisa melepas anak dari unit lain",
            403,
          );
      }
      const incoming = studentIds.filter((sid) => !outsideExisting.includes(sid));
      const found = await prisma.userData.findMany({
        where: { id: { in: incoming } },
        select: { id: true, majorId: true },
      });
      if (found.length !== incoming.length)
        throw new IncomeAuthError("Sebagian siswa tidak ditemukan", 400);
      for (const student of found) {
        if (student.majorId !== actor.majorId)
          throw new IncomeAuthError(
            "Anda hanya bisa menautkan siswa unit sendiri",
            403,
          );
      }
    }

    if (target.email !== email && email) {
      const [existingUser, existingData] = await Promise.all([
        prisma.user.findFirst({
          where: {
            email,
            ...(target.userId ? { NOT: { id: target.userId } } : {}),
          },
        }),
        prisma.userData.findFirst({
          where: { email, NOT: { id } },
        }),
      ]);
      if (existingUser || existingData)
        throw new IncomeAuthError("Email sudah terdaftar", 400);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const data = await tx.userData.update({
        where: { id },
        data: {
          name,
          email,
          parentPhone,
          relation,
          studentIds,
          isActive,
          status: isActive ? "active" : "inactive",
        },
        include: { user: { select: { id: true, email: true, banned: true } } },
      });
      if (target.userId) {
        await tx.user.update({
          where: { id: target.userId },
          data: {
            name,
            email: email ?? target.email ?? undefined,
            banned: isActive ? false : true,
            banReason: isActive ? null : "Akun dinonaktifkan bendahara",
          },
        });
        if (!isActive)
          await tx.session.deleteMany({ where: { userId: target.userId } });
      }
      return data;
    });
    return NextResponse.json(updated);
  } catch (error) {
    return incomeError(error);
  }
}
