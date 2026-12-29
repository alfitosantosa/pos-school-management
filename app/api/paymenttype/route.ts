import { prisma } from "@/lib/db/prisma";
import {
  IncomeAuthError,
  assertMajorAccess,
  incomeError,
  requireIncomeActor,
  scopedMajorId,
} from "@/lib/income/access";
import { NextRequest, NextResponse } from "next/server";

function requiredText(value: unknown, label: string, max = 200) {
  if (typeof value !== "string" || !value.trim())
    throw new IncomeAuthError(`${label} wajib diisi`, 400);
  const text = value.trim();
  if (text.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return text;
}

function optionalText(value: unknown, label: string, max = 500) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string")
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  if (value.length > max)
    throw new IncomeAuthError(`${label} terlalu panjang`, 400);
  return value.trim();
}

function nonNegative(value: unknown, label: string) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0)
    throw new IncomeAuthError(`${label} tidak valid`, 400);
  return n;
}

function parseFlags(body: Record<string, unknown>) {
  const bool = (value: unknown) =>
    typeof value === "boolean" ? value : value === "true";
  return {
    isMonthly: bool(body.isMonthly),
    isActive: body.isActive === undefined ? true : bool(body.isActive),
    isFixedAmount: bool(body.isFixedAmount),
    isFixedQuantity: bool(body.isFixedQuantity),
  };
}

function validate(body: Record<string, unknown>) {
  const name = requiredText(body.name, "Nama jenis pembayaran");
  const description = optionalText(body.description, "Deskripsi");
  const owner = requiredText(body.owner, "Owner");
  const majorId = requiredText(body.majorId, "Branch", 100);
  const skuType = requiredText(body.skuType, "SKU type", 100);
  const amount = nonNegative(body.amount, "Nominal");
  const quantity = nonNegative(body.quantity, "Quantity");
  const subtotal = Math.round(amount * quantity * 100) / 100;
  return {
    name,
    description,
    owner,
    majorId,
    skuType,
    amount,
    quantity,
    subtotal,
    ...parseFlags(body),
  };
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const majorId = scopedMajorId(
      actor,
      request.nextUrl.searchParams.get("majorId"),
    );
    const paymentTypes = await prisma.paymentType.findMany({
      where: majorId ? { majorId } : undefined,
      include: { major: true },
    });
    return NextResponse.json(paymentTypes);
  } catch (error) {
    return incomeError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const input = validate(body);
    assertMajorAccess(actor, input.majorId);
    const created = await prisma.paymentType.create({
      data: input,
      include: { major: true },
    });
    return NextResponse.json(created);
  } catch (error) {
    return incomeError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) throw new IncomeAuthError("Body permintaan tidak valid", 400);
    const id = requiredText(body.id, "ID jenis pembayaran", 100);
    const existing = await prisma.paymentType.findUnique({
      where: { id },
      select: { id: true, majorId: true },
    });
    if (!existing)
      throw new IncomeAuthError("Jenis pembayaran tidak ditemukan", 404);
    assertMajorAccess(actor, existing.majorId);
    const input = validate(body);
    assertMajorAccess(actor, input.majorId);
    const updated = await prisma.paymentType.update({
      where: { id },
      data: input,
      include: { major: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return incomeError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await requireIncomeActor(request);
    const body = (await request.json().catch(() => null)) as {
      id?: unknown;
    } | null;
    const id = requiredText(body?.id, "ID jenis pembayaran", 100);
    const existing = await prisma.paymentType.findUnique({
      where: { id },
      select: { id: true, majorId: true },
    });
    if (!existing)
      throw new IncomeAuthError("Jenis pembayaran tidak ditemukan", 404);
    assertMajorAccess(actor, existing.majorId);
    await prisma.paymentType.delete({ where: { id } });
    return NextResponse.json({ message: "Payment type deleted successfully" });
  } catch (error) {
    return incomeError(error);
  }
}
