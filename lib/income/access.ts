import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { handlePrismaError } from "@/lib/api/errorHandlerBackend";
import {
  canAccessIncomePage,
  isIncomeTreasurerRole,
  isParentRole,
  isSystemAdminRole,
} from "@/lib/auth/roleAccess";
import { NextRequest, NextResponse } from "next/server";

export interface IncomeActor {
  id: string;
  userId: string;
  name: string;
  role: string;
  majorId: string | null;
}

export class IncomeAuthError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

export async function getIncomeActor(
  request: NextRequest,
): Promise<IncomeActor> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) throw new IncomeAuthError("Sesi tidak ditemukan", 401);

  const userData = await prisma.userData.findFirst({
    where: { userId: session.user.id },
    include: { role: true, major: true },
  });

  return {
    id: userData?.id || session.user.id,
    userId: session.user.id,
    name: userData?.name || session.user.name || session.user.email || "User",
    role: userData?.role?.name || session.user.role || "user",
    majorId: userData?.majorId ?? userData?.major?.id ?? null,
  };
}

/** Admin sistem atau Bendahara Pemasukan. */
export async function requireIncomeActor(
  request: NextRequest,
): Promise<IncomeActor> {
  const actor = await getIncomeActor(request);
  if (!canAccessIncomePage(actor.role))
    throw new IncomeAuthError(
      "Anda tidak berwenang mengakses modul pemasukan",
      403,
    );
  return actor;
}

export async function requireIncomeAdmin(
  request: NextRequest,
): Promise<IncomeActor> {
  const actor = await getIncomeActor(request);
  if (!isSystemAdminRole(actor.role))
    throw new IncomeAuthError(
      "Hanya Admin yang bisa melakukan tindakan ini",
      403,
    );
  return actor;
}

/** Admin boleh memilih branch; Bendahara selalu dipatok ke branch miliknya. */
export function scopedMajorId(
  actor: IncomeActor,
  requested?: string | null,
): string | undefined {
  if (isSystemAdminRole(actor.role)) return requested || undefined;
  if (!actor.majorId)
    throw new IncomeAuthError("Akun bendahara belum terhubung ke branch", 403);
  if (requested && requested !== actor.majorId)
    throw new IncomeAuthError(
      "Anda hanya bisa mengakses data branch sendiri",
      403,
    );
  return actor.majorId;
}

export function assertMajorAccess(
  actor: IncomeActor,
  majorId: string | null | undefined,
) {
  if (isSystemAdminRole(actor.role)) return;
  if (!actor.majorId || !majorId || actor.majorId !== majorId)
    throw new IncomeAuthError(
      "Anda hanya bisa mengakses data branch sendiri",
      403,
    );
}

export function requireIncomeRoleActor(actor: IncomeActor) {
  if (!canAccessIncomePage(actor.role))
    throw new IncomeAuthError(
      "Anda tidak berwenang mengakses modul pemasukan",
      403,
    );
}

/** Hanya Bendahara Pemasukan yang boleh menambah data pemasukan; Admin hanya melihat. */
export function requireIncomeTreasurerActor(actor: IncomeActor) {
  if (!isIncomeTreasurerRole(actor.role))
    throw new IncomeAuthError(
      "Hanya Bendahara Pemasukan yang bisa menambah data pemasukan",
      403,
    );
}

/** Siswa/orang tua hanya boleh membaca data miliknya sendiri; staf pemasukan dibatasi branch. */
export async function assertStudentReadable(
  actor: IncomeActor,
  studentId: string,
) {
  if (isSystemAdminRole(actor.role)) return;
  if (isIncomeTreasurerRole(actor.role)) {
    if (!actor.majorId)
      throw new IncomeAuthError(
        "Akun bendahara belum terhubung ke branch",
        403,
      );
    const student = await prisma.userData.findUnique({
      where: { id: studentId },
      select: { majorId: true },
    });
    if (!student || student.majorId !== actor.majorId)
      throw new IncomeAuthError(
        "Anda hanya bisa mengakses data siswa branch sendiri",
        403,
      );
    return;
  }
  const allowed = await prisma.userData.findFirst({
    where: {
      OR: [
        { id: studentId, userId: actor.userId },
        { studentIds: { has: studentId } },
      ],
    },
    select: { id: true },
  });
  if (!allowed)
    throw new IncomeAuthError("Anda tidak punya akses ke data siswa ini", 403);
}

export interface ParentActor extends IncomeActor {
  parentId: string;
  studentIds: string[];
}

/** Hanya akun Parent aktif yang boleh memakai portal orang tua. */
export async function requireParentActor(
  request: NextRequest,
): Promise<ParentActor> {
  const actor = await getIncomeActor(request);
  if (!isParentRole(actor.role))
    throw new IncomeAuthError(
      "Hanya akun orang tua yang bisa mengakses portal ini",
      403,
    );
  const parent = await prisma.userData.findFirst({
    where: { userId: actor.userId, isActive: true },
    select: { id: true, studentIds: true },
  });
  if (!parent)
    throw new IncomeAuthError("Akun orang tua tidak ditemukan", 403);
  return {
    ...actor,
    id: parent.id,
    parentId: parent.id,
    studentIds: parent.studentIds ?? [],
  };
}

export function assertParentStudent(actor: ParentActor, studentId: string) {
  if (!actor.studentIds.includes(studentId))
    throw new IncomeAuthError("Anda tidak punya akses ke data siswa ini", 403);
}

export function incomeError(error: unknown) {
  if (error instanceof IncomeAuthError) {
    return NextResponse.json(
      { success: false, error: error.message, message: error.message },
      { status: error.status },
    );
  }
  if (error instanceof Error && error.name === "APIError") {
    let status = 400;
    if ("statusCode" in error && typeof error.statusCode === "number")
      status = error.statusCode;
    else if ("status" in error && typeof error.status === "number")
      status = error.status;
    return NextResponse.json(
      { success: false, error: error.message, message: error.message },
      { status },
    );
  }
  return handlePrismaError(error);
}
