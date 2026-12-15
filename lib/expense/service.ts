import {
  AttachmentKind,
  ExpenseDecisionInput,
  ExpenseDisbursementInput,
  ExpenseLpjInput,
  ExpenseReceiptInput,
  ExpenseRequestDetail,
  ExpenseRequestInput,
  ExpenseSettlementInput,
  ExpenseSummary,
  LpjStatus,
} from "@/app/(types)/types/expense-types";
import { Prisma } from "@/prisma/generated/client";
import { prisma } from "@/lib/prisma";
import { createPaginationResponse, extractPaginationParams } from "@/lib/pagination";
import { canApprove, ExpenseActor, ExpenseAuthError, isDirector, isKepalaSekolah, isTreasurer, requireApprover, requireDirector, requireFinanceAdmin, requireSubmitter, requireTreasurerOrSupport, visibilityFilter } from "./access";
import { lpjDueDays } from "./access";
import { hasOverdueLpj } from "./reminders";
import { ACTIVE_REQUEST_STATUSES } from "./budgets";
import { money } from "./money";
import { getExpenseSettings } from "./settings";

const decimal = (value: number) => new Prisma.Decimal(money(value));
const num = (value: Prisma.Decimal | null | undefined) => Number(value ?? 0);

const DETAIL_INCLUDE = {
  items: { orderBy: { id: "asc" } },
  approvals: { orderBy: { createdAt: "asc" } },
  disbursements: { orderBy: { createdAt: "asc" } },
  receipts: { orderBy: { date: "asc" } },
  settlements: { orderBy: { createdAt: "asc" } },
  attachments: { orderBy: { createdAt: "asc" } },
  lpj: true,
} satisfies Prisma.ExpenseRequestInclude;

type RequestWithDetail = Prisma.ExpenseRequestGetPayload<{ include: typeof DETAIL_INCLUDE }>;
type Tx = Prisma.TransactionClient;

const TERMINAL = ["COMPLETED", "CANCELLED"];
const EDITABLE = ["DRAFT", "NEED_REVISION", "REJECTED"];

function assertMutable(status: string) {
  if (TERMINAL.includes(status)) throw new ExpenseAuthError("Pengajuan sudah ditutup dan tidak bisa diubah", 400);
}

function toAttachmentDto(a: {
  id: string;
  kind: string;
  key: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: Date;
}) {
  return {
    id: a.id,
    kind: a.kind as AttachmentKind,
    key: a.key,
    fileName: a.fileName,
    mimeType: a.mimeType,
    size: a.size,
    url: a.key,
    createdAt: a.createdAt.toISOString(),
  };
}

function computeTotals(request: RequestWithDetail) {
  const disbursed = request.disbursements.reduce((sum, d) => sum + num(d.amount), 0);
  const receipts = request.receipts.reduce((sum, r) => sum + num(r.amount), 0);
  const change = request.settlements.filter((s) => s.type === "RETURN_CHANGE").reduce((sum, s) => sum + num(s.amount), 0);
  const shortfall = request.settlements.filter((s) => s.type === "SHORTFALL").reduce((sum, s) => sum + num(s.amount), 0);
  return {
    requested: num(request.totalRequested),
    approved: num(request.totalApproved),
    disbursed,
    receipts,
    change,
    shortfall,
    remaining: money(disbursed - receipts - change),
  };
}

function timeline(request: RequestWithDetail) {
  const entries: ExpenseRequestDetail["timeline"] = [];
  entries.push({
    label: request.status === "DRAFT" ? "Dibuat" : "Diajukan",
    at: request.createdAt.toISOString(),
    by: request.treasurerName,
  });
  for (const a of request.approvals) {
    entries.push({
      label: a.decision === "APPROVED" ? "Disetujui" : a.decision === "REJECTED" ? "Ditolak" : "Diminta revisi",
      at: a.createdAt.toISOString(),
      by: `${a.approverName} · ${a.approverRole}`,
      note: a.note,
    });
  }
  for (const d of request.disbursements) {
    entries.push({ label: "Dana dicairkan", at: d.createdAt.toISOString(), by: d.recordedByName });
  }
  if (request.receipts.length) {
    entries.push({ label: "Pemakaian dicatat", at: request.receipts[0].createdAt.toISOString(), by: request.treasurerName });
  }
  for (const s of request.settlements) {
    entries.push({
      label: s.type === "RETURN_CHANGE" ? "Kembalian disetor" : "Kekurangan dicatat",
      at: s.createdAt.toISOString(),
      by: request.treasurerName,
    });
  }
  if (request.lpj?.submittedAt) {
    entries.push({ label: "LPJ diajukan", at: request.lpj.submittedAt.toISOString(), by: request.treasurerName });
  }
  if (request.lpj?.verifiedAt) {
    entries.push({
      label: request.lpj.status === "APPROVED" ? "LPJ disetujui" : "LPJ dikembalikan",
      at: request.lpj.verifiedAt.toISOString(),
      by: request.lpj.verifiedByName ?? "Bendahara Admin",
      note: request.lpj.note,
    });
  }
  if (request.status === "COMPLETED") {
    entries.push({ label: "Selesai", at: request.updatedAt.toISOString(), by: "Sistem" });
  }
  return entries.sort((a, b) => a.at.localeCompare(b.at));
}

function toDetailDto(request: RequestWithDetail): ExpenseRequestDetail {
  return {
    id: request.id,
    number: request.number,
    name: request.name,
    purpose: request.purpose,
    category: request.category,
    unit: request.unit,
    neededDate: request.neededDate.toISOString(),
    totalRequested: request.totalRequested.toString(),
    totalApproved: request.totalApproved?.toString() ?? null,
    status: request.status as ExpenseRequestDetail["status"],
    lpjDueDate: request.lpjDueDate?.toISOString() ?? null,
    treasurerId: request.treasurerId,
    treasurerName: request.treasurerName,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    items: request.items.map((i) => ({
      id: i.id,
      budgetItemId: i.budgetItemId,
      name: i.name,
      qty: i.qty,
      unitPrice: i.unitPrice.toString(),
      subtotal: i.unitPrice.mul(i.qty).toString(),
    })),
    approvals: request.approvals.map((a) => ({
      id: a.id,
      approverId: a.approverId,
      approverName: a.approverName,
      approverRole: a.approverRole,
      decision: a.decision as ExpenseRequestDetail["approvals"][number]["decision"],
      note: a.note,
      createdAt: a.createdAt.toISOString(),
    })),
    disbursements: request.disbursements.map((d) => ({
      id: d.id,
      amount: d.amount.toString(),
      transferDate: d.transferDate.toISOString(),
      bank: d.bank,
      accountName: d.accountName,
      accountNumber: d.accountNumber,
      recordedById: d.recordedById,
      recordedByName: d.recordedByName,
      createdAt: d.createdAt.toISOString(),
      attachments: request.attachments.filter((a) => a.disbursementId === d.id).map(toAttachmentDto),
    })),
    receipts: request.receipts.map((r) => ({
      id: r.id,
      date: r.date.toISOString(),
      description: r.description,
      category: r.category,
      amount: r.amount.toString(),
      vendor: r.vendor,
      status: r.status as ExpenseRequestDetail["receipts"][number]["status"],
      note: r.note,
      createdAt: r.createdAt.toISOString(),
      attachments: request.attachments.filter((a) => a.receiptId === r.id).map(toAttachmentDto),
    })),
    settlements: request.settlements.map((s) => ({
      id: s.id,
      type: s.type as ExpenseRequestDetail["settlements"][number]["type"],
      amount: s.amount.toString(),
      date: s.date.toISOString(),
      method: s.method,
      createdAt: s.createdAt.toISOString(),
      attachments: request.attachments.filter((a) => a.settlementId === s.id).map(toAttachmentDto),
    })),
    lpj: request.lpj
      ? {
          id: request.lpj.id,
          status: request.lpj.status as LpjStatus,
          totalDisbursed: request.lpj.totalDisbursed.toString(),
          totalReceipts: request.lpj.totalReceipts.toString(),
          totalChange: request.lpj.totalChange.toString(),
          difference: request.lpj.difference.toString(),
          checklist: request.lpj.checklist,
          note: request.lpj.note,
          submittedAt: request.lpj.submittedAt?.toISOString() ?? null,
          verifiedById: request.lpj.verifiedById,
          verifiedByName: request.lpj.verifiedByName,
          verifiedAt: request.lpj.verifiedAt?.toISOString() ?? null,
        }
      : null,
    attachments: request.attachments.map(toAttachmentDto),
    totals: (() => {
      const t = computeTotals(request);
      return {
        requested: String(t.requested),
        approved: String(t.approved),
        disbursed: String(t.disbursed),
        receipts: String(t.receipts),
        change: String(t.change),
        shortfall: String(t.shortfall),
        remaining: String(t.remaining),
      };
    })(),
    timeline: timeline(request),
  };
}

type AttachmentInput = { kind?: AttachmentKind; key: string; fileName: string; mimeType: string; size: number };

async function addAttachments(tx: Tx, requestId: string, kind: AttachmentKind, files: AttachmentInput[] | undefined, link: { receiptId?: string; disbursementId?: string; settlementId?: string } = {}) {
  for (const file of files ?? []) {
    await tx.expenseAttachment.create({
      data: { requestId, kind: file.kind ?? kind, key: file.key, fileName: file.fileName, mimeType: file.mimeType, size: file.size, ...link },
    });
  }
}

async function writeAudit(tx: Tx, requestId: string, actor: ExpenseActor, action: string, detail?: string, before?: unknown, after?: unknown) {
  await tx.expenseAuditLog.create({
    data: {
      requestId,
      userId: actor.id,
      userName: actor.name,
      action,
      detail,
      before: before === undefined ? undefined : (JSON.parse(JSON.stringify(before)) as Prisma.InputJsonValue),
      after: after === undefined ? undefined : (JSON.parse(JSON.stringify(after)) as Prisma.InputJsonValue),
    },
  });
}

async function notifyUser(tx: Tx, userDataId: string, message: string, link: string) {
  const target = await tx.userData.findUnique({ where: { id: userDataId }, select: { userId: true } });
  if (!target?.userId) return;
  await tx.expenseNotification.create({ data: { userId: target.userId, message, link } });
}

async function notifyApprovers(tx: Tx, message: string, link: string, roles = ["Admin", "Super Admin", "Kepala Sekolah", "Admin Keuangan", "Direktur"]) {
  const approvers = await tx.userData.findMany({
    where: { role: { name: { in: roles, mode: "insensitive" } } },
    select: { userId: true },
  });
  const ids = approvers.map((a) => a.userId).filter((id): id is string => Boolean(id));
  if (!ids.length) return;
  await tx.expenseNotification.createMany({ data: ids.map((userId) => ({ userId, message, link })) });
}

async function nextNumber(tx: Tx) {
  const period = String(new Date().getFullYear());
  const counter = await tx.expenseCounter.upsert({
    where: { period },
    create: { period, last: 1 },
    update: { last: { increment: 1 } },
  });
  return `PGE-${period}/${String(counter.last).padStart(5, "0")}`;
}

async function loadRequest(id: string) {
  const request = await prisma.expenseRequest.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  if (!request) throw new ExpenseAuthError("Pengajuan tidak ditemukan", 404);
  return request;
}

function assertVisible(actor: ExpenseActor, request: { treasurerId: string; unit: string }) {
  if (canApprove(actor)) return;
  const sameUnit = !!actor.unit && request.unit === actor.unit;
  if (!sameUnit && request.treasurerId !== actor.id) {
    throw new ExpenseAuthError("Anda tidak punya akses ke pengajuan ini", 403);
  }
}

export async function getRequest(actor: ExpenseActor, id: string) {
  const request = await loadRequest(id);
  assertVisible(actor, request);
  return toDetailDto(request);
}

export async function listRequests(actor: ExpenseActor, searchParams: URLSearchParams) {
  const where: Prisma.ExpenseRequestWhereInput = { ...visibilityFilter(actor) };
  const search = searchParams.get("search")?.trim();
  if (search) {
    where.OR = [{ name: { contains: search, mode: "insensitive" } }, { number: { contains: search, mode: "insensitive" } }, { purpose: { contains: search, mode: "insensitive" } }, { treasurerName: { contains: search, mode: "insensitive" } }];
  }
  const status = searchParams.get("status");
  if (status) where.status = status.includes(",") ? { in: status.split(",") } : status;
  const category = searchParams.get("category");
  if (category) where.category = category;
  const unit = searchParams.get("unit");
  if (unit && canApprove(actor)) where.unit = unit;

  const sortBy = searchParams.get("sortBy") ?? "createdAt";
  const sortDir: Prisma.SortOrder = searchParams.get("sortDir") === "asc" ? "asc" : "desc";
  const orderBy: Prisma.ExpenseRequestOrderByWithRelationInput =
    sortBy === "totalRequested" ? { totalRequested: sortDir } : sortBy === "neededDate" ? { neededDate: sortDir } : sortBy === "number" ? { number: sortDir } : { createdAt: sortDir };

  const { page, limit, skip } = extractPaginationParams(searchParams);
  const [rows, total] = await prisma.$transaction([
    prisma.expenseRequest.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        disbursements: { select: { amount: true } },
        receipts: { select: { amount: true } },
        settlements: { select: { amount: true, type: true } },
        lpj: { select: { status: true } },
      },
    }),
    prisma.expenseRequest.count({ where }),
  ]);

  const data = rows.map((r) => {
    const disbursed = r.disbursements.reduce((sum, d) => sum + num(d.amount), 0);
    const receipts = r.receipts.reduce((sum, x) => sum + num(x.amount), 0);
    const change = r.settlements.filter((s) => s.type === "RETURN_CHANGE").reduce((sum, s) => sum + num(s.amount), 0);
    return {
      id: r.id,
      number: r.number,
      name: r.name,
      purpose: r.purpose,
      category: r.category,
      unit: r.unit,
      treasurerName: r.treasurerName,
      neededDate: r.neededDate.toISOString(),
      totalRequested: r.totalRequested.toString(),
      totalApproved: r.totalApproved?.toString() ?? null,
      disbursed: String(money(disbursed)),
      receipts: String(money(receipts)),
      change: String(money(change)),
      lpjStatus: (r.lpj?.status as LpjStatus | undefined) ?? null,
      status: r.status as ExpenseRequestDetail["status"],
      lpjDueDate: r.lpjDueDate?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    };
  });

  return createPaginationResponse(data, total, page, limit);
}

export async function getSummary(actor: ExpenseActor): Promise<ExpenseSummary> {
  const where: Prisma.ExpenseRequestWhereInput = { ...visibilityFilter(actor) };
  const requests = await prisma.expenseRequest.findMany({
    where,
    select: {
      status: true,
      totalRequested: true,
      totalApproved: true,
      lpjDueDate: true,
      disbursements: { select: { amount: true } },
      receipts: { select: { amount: true } },
      settlements: { select: { amount: true, type: true } },
    },
  });

  let totalRequested = 0;
  let totalDisbursed = 0;
  let totalReceipts = 0;
  let totalUnaccounted = 0;
  let overdueLpj = 0;
  const counts: Record<string, number> = {};

  for (const r of requests) {
    counts[r.status] = (counts[r.status] ?? 0) + 1;
    totalRequested += num(r.totalRequested);
    const disbursed = r.disbursements.reduce((sum, d) => sum + num(d.amount), 0);
    const receipts = r.receipts.reduce((sum, x) => sum + num(x.amount), 0);
    const change = r.settlements.filter((s) => s.type === "RETURN_CHANGE").reduce((sum, s) => sum + num(s.amount), 0);
    totalDisbursed += disbursed;
    totalReceipts += receipts;
    totalUnaccounted += money(disbursed - receipts - change);
    if (r.lpjDueDate && r.lpjDueDate < new Date() && !["COMPLETED", "CANCELLED"].includes(r.status)) overdueLpj += 1;
  }

  return {
    totalRequested: String(money(totalRequested)),
    totalDisbursed: String(money(totalDisbursed)),
    totalReceipts: String(money(totalReceipts)),
    totalUnaccounted: String(money(totalUnaccounted)),
    overdueLpj,
    pendingApprovals: counts.SUBMITTED ?? 0,
    needsVerification: counts.LPJ_SUBMITTED ?? 0,
    counts,
  };
}

export async function createRequest(actor: ExpenseActor, input: ExpenseRequestInput) {
  requireTreasurerOrSupport(actor);
  if (await hasOverdueLpj(actor.id)) throw new ExpenseAuthError("Tidak bisa membuat pengajuan baru: ada LPJ yang terlambat", 403);
  if (!input.budgetAccountId) throw new ExpenseAuthError("Akun anggaran wajib dipilih", 400);
  if (!input.items?.length) throw new ExpenseAuthError("Minimal satu item pengajuan diperlukan", 400);
  if (!input.neededDate) throw new ExpenseAuthError("Tanggal dibutuhkan wajib diisi", 400);
  await assertOpened(input.neededDate);

  const total = input.items.reduce((sum, item) => sum + money(item.qty * item.unitPrice), 0);
  if (total <= 0) throw new ExpenseAuthError("Total pengajuan harus lebih dari 0", 400);

  // Each unit only submits for itself; admins keep all units visible.
  const account = await prisma.expenseBudgetAccount.findUnique({ where: { id: input.budgetAccountId } });
  if (!account) throw new ExpenseAuthError("Akun anggaran tidak ditemukan", 404);
  const unit = actor.unit || account.unit;
  if (unit !== account.unit) throw new ExpenseAuthError("Akun anggaran bukan milik unit Anda", 403);
  await assertWithinAccount(account, total, input.neededDate);
  await assertItemsFromBudget(account.id, input.items);
  await assertOpened(input.neededDate);

  const created = await prisma.$transaction(async (tx) => {
    const number = await nextNumber(tx);
    const request = await tx.expenseRequest.create({
      data: {
        number,
        name: account.name,
        purpose: input.purpose?.trim() || null,
        category: account.category,
        unit,
        majorId: account.majorId,
        neededDate: new Date(input.neededDate),
        totalRequested: decimal(total),
        status: "DRAFT",
        treasurerId: actor.id,
        treasurerName: actor.name,
        budgetAccountId: account.id,
        academicYear: account.academicYear,
        items: {
          create: input.items.map((item) => ({
            budgetItemId: item.budgetItemId ?? null,
            name: item.name,
            qty: item.qty,
            unitPrice: decimal(item.unitPrice),
          })),
        },
      },
    });
    await addAttachments(tx, request.id, "SUPPORT", input.attachments);
    await writeAudit(tx, request.id, actor, "CREATE", `${request.number} · ${request.name}`, undefined, { status: request.status, total });
    return request;
  });

  return { id: created.id, number: created.number };
}

/** R08: total pengajuan ≤ sisa akun; R07: tanggal dibutuhkan di dalam tahun ajaran akun. */
async function assertWithinAccount(
  account: { id: string; amount: Prisma.Decimal; academicYear: string; status: string },
  total: number,
  neededDate: string,
  excludeRequestId?: string
) {
  if (account.status !== "DIANGGARKAN") throw new ExpenseAuthError("Akun anggaran belum disahkan", 400);

  const active = await prisma.expenseRequest.aggregate({
    where: {
      budgetAccountId: account.id,
      status: { in: ACTIVE_REQUEST_STATUSES },
      ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
    },
    _sum: { totalRequested: true },
  });
  const committed = num(active._sum.totalRequested);
  if (money(committed + total) > num(account.amount)) {
    throw new ExpenseAuthError(`Total pengajuan melebihi sisa anggaran akun (sisa Rp ${money(num(account.amount) - committed).toLocaleString("id-ID")})`, 400);
  }

  // ponytail: label tahun ajaran "2025/2026" → rentang 1 Jul 2025–30 Jun 2026. Ganti bila akademik memakai semester.
  const startYear = Number(account.academicYear.slice(0, 4));
  if (Number.isFinite(startYear)) {
    const date = new Date(neededDate);
    const start = new Date(Date.UTC(startYear, 6, 1));
    const end = new Date(Date.UTC(startYear + 1, 5, 30, 23, 59, 59));
    if (date < start || date > end) throw new ExpenseAuthError(`Tanggal dibutuhkan di luar tahun ajaran ${account.academicYear}`, 400);
  }
}

/**
 * Phase 2: item pengajuan mengacu ke rincian anggaran.
 * Per item: akumulasi nominal pengajuan aktif ≤ subtotal pagu item.
 */
async function assertItemsFromBudget(
  budgetAccountId: string,
  items: { budgetItemId?: string; name: string; qty: number; unitPrice: number }[],
  excludeRequestId?: string
) {
  const budgetItems = await prisma.expenseBudgetItem.findMany({ where: { budgetAccountId } });
  if (!budgetItems.length) return; // akun lama tanpa rincian item
  const budgetIds = new Set(budgetItems.map((row) => row.id));
  const perItem = new Map<string, number>();
  for (const item of items) {
    if (!item.budgetItemId || !budgetIds.has(item.budgetItemId)) {
      throw new ExpenseAuthError("Item pengajuan harus berasal dari rincian anggaran", 400);
    }
    perItem.set(item.budgetItemId, (perItem.get(item.budgetItemId) ?? 0) + money(item.qty * item.unitPrice));
  }
  const existing = await prisma.expenseItem.findMany({
    where: {
      budgetItemId: { in: [...perItem.keys()] },
      request: {
        status: { in: ACTIVE_REQUEST_STATUSES },
        ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
      },
    },
    select: { budgetItemId: true, qty: true, unitPrice: true },
  });
  for (const row of existing) {
    if (!row.budgetItemId) continue;
    perItem.set(row.budgetItemId, (perItem.get(row.budgetItemId) ?? 0) + money(row.qty * num(row.unitPrice)));
  }
  for (const budgetItem of budgetItems) {
    const used = perItem.get(budgetItem.id);
    if (!used) continue;
    if (money(used) > num(budgetItem.subtotal)) {
      throw new ExpenseAuthError(`Nominal pengajuan item "${budgetItem.name}" melebihi pagu item (Rp ${money(num(budgetItem.subtotal)).toLocaleString("id-ID")})`, 400);
    }
  }
}

/** R09: transaksi sebelum opening_date ditolak. */
async function assertOpened(date: string | Date) {
  const { openingDate } = await getExpenseSettings();
  if (!openingDate) return;
  if (new Date(date) < new Date(`${openingDate}T00:00:00`)) {
    throw new ExpenseAuthError(`Tanggal transaksi sebelum opening ${openingDate} ditolak`, 400);
  }
}

export async function updateRequest(actor: ExpenseActor, id: string, input: ExpenseRequestInput) {
  requireTreasurerOrSupport(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!EDITABLE.includes(existing.status)) throw new ExpenseAuthError("Pengajuan ini tidak bisa diedit pada status sekarang", 400);

  const total = input.items.reduce((sum, item) => sum + money(item.qty * item.unitPrice), 0);
  if (!input.items.length || total <= 0) throw new ExpenseAuthError("Rincian item tidak valid", 400);

  const account =
    (existing.budgetAccountId ? await prisma.expenseBudgetAccount.findUnique({ where: { id: existing.budgetAccountId } }) : null) ??
    (input.budgetAccountId ? await prisma.expenseBudgetAccount.findUnique({ where: { id: input.budgetAccountId } }) : null);
  if (!account) throw new ExpenseAuthError("Akun anggaran pengajuan tidak ditemukan", 400);
  if (actor.unit && actor.unit !== account.unit) throw new ExpenseAuthError("Akun anggaran bukan milik unit Anda", 403);
  await assertWithinAccount(account, total, input.neededDate, id);
  await assertItemsFromBudget(account.id, input.items, id);
  await assertOpened(input.neededDate);

  await prisma.$transaction(async (tx) => {
    await tx.expenseItem.deleteMany({ where: { requestId: id } });
    await tx.expenseRequest.update({
      where: { id },
      data: {
        budgetAccountId: account.id,
        academicYear: account.academicYear,
        name: account.name,
        purpose: input.purpose?.trim() || null,
        category: account.category,
        unit: account.unit,
        majorId: account.majorId,
        neededDate: new Date(input.neededDate),
        totalRequested: decimal(total),
        items: {
          create: input.items.map((item) => ({
            budgetItemId: item.budgetItemId ?? null,
            name: item.name,
            qty: item.qty,
            unitPrice: decimal(item.unitPrice),
          })),
        },
      },
    });
    await addAttachments(tx, id, "SUPPORT", input.attachments);
    await writeAudit(tx, id, actor, "UPDATE", `${existing.number} · ${account.name}`, { status: existing.status, total: num(existing.totalRequested) }, { status: existing.status, total });
  });

  return { id };
}

/** PRD §4.2: Bendahara menyusun draf; Kepala Sekolah yang meneruskan ke Direktur. */
export async function submitRequest(actor: ExpenseActor, id: string) {
  requireSubmitter(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (existing.status !== "DRAFT" && existing.status !== "NEED_REVISION" && existing.status !== "REJECTED") {
    throw new ExpenseAuthError("Hanya draf atau pengajuan revisi yang bisa diajukan", 400);
  }
  if (!existing.items.length) throw new ExpenseAuthError("Rincian item masih kosong", 400);
  if (!existing.attachments.some((file) => file.kind === "QUOTATION")) {
    throw new ExpenseAuthError("Lampirkan quotation sebelum pengajuan diajukan", 400);
  }
  const account = existing.budgetAccountId
    ? await prisma.expenseBudgetAccount.findUnique({ where: { id: existing.budgetAccountId } })
    : null;
  if (!account) throw new ExpenseAuthError("Pengajuan belum terikat akun anggaran", 400);
  await assertWithinAccount(account, num(existing.totalRequested), existing.neededDate.toISOString(), id);

  await prisma.$transaction(async (tx) => {
    await tx.expenseRequest.update({
      where: { id },
      data: { status: "SUBMITTED", submittedById: actor.id, submittedByName: actor.name, submittedAt: new Date() },
    });
    await writeAudit(tx, id, actor, "SUBMIT", existing.number, { status: existing.status }, { status: "SUBMITTED" });
    await notifyApprovers(tx, `Pengajuan ${existing.number} menunggu keputusan Direktur`, `/dashboard/expense/approvals/${id}`, ["Direktur", "Director"]);
  });
  return { id };
}

export async function decideRequest(actor: ExpenseActor, id: string, input: ExpenseDecisionInput) {
  requireDirector(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (existing.status !== "SUBMITTED") throw new ExpenseAuthError("Pengajuan tidak menunggu persetujuan", 400);

  if (input.decision === "REJECTED" && !input.note?.trim()) throw new ExpenseAuthError("Alasan penolakan wajib diisi", 400);
  if (input.decision === "REVISION" && !input.note?.trim()) throw new ExpenseAuthError("Catatan revisi wajib diisi", 400);

  const approved = input.decision === "APPROVED" ? money(input.totalApproved ?? num(existing.totalRequested)) : null;
  const status = input.decision === "APPROVED" ? "APPROVED" : input.decision === "REJECTED" ? "REJECTED" : "NEED_REVISION";

  await prisma.$transaction(async (tx) => {
    await tx.expenseRequest.update({
      where: { id },
      data: { status, totalApproved: input.decision === "APPROVED" ? decimal(approved ?? 0) : null },
    });
    await tx.expenseApproval.create({
      data: { requestId: id, approverId: actor.id, approverName: actor.name, approverRole: actor.role, decision: input.decision, note: input.note?.trim() || null },
    });
    await writeAudit(tx, id, actor, `APPROVAL_${input.decision}`, input.note, { status: existing.status }, { status });
    await notifyUser(tx, existing.treasurerId, `Pengajuan ${existing.number}: ${status === "APPROVED" ? "disetujui" : status === "REJECTED" ? "ditolak" : "perlu revisi"}`, `/dashboard/expense/requests/${id}`);
  });
  return { id, status };
}

export async function recordDisbursement(actor: ExpenseActor, id: string, input: ExpenseDisbursementInput) {
  requireFinanceAdmin(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (existing.status !== "APPROVED") throw new ExpenseAuthError("Dana hanya bisa dicairkan untuk pengajuan yang disetujui", 400);
  if (input.amount <= 0) throw new ExpenseAuthError("Nominal pencairan harus lebih dari 0", 400);

  const approved = num(existing.totalApproved ?? existing.totalRequested);
  const already = existing.disbursements.reduce((sum, d) => sum + num(d.amount), 0);
  if (already > 0) throw new ExpenseAuthError("Pengajuan ini sudah dicairkan", 400);
  if (money(input.amount) !== money(approved)) {
    throw new ExpenseAuthError(`Nominal pencairan harus sama dengan total pengajuan (Rp ${money(approved).toLocaleString("id-ID")})`, 400);
  }
  if (!input.attachment) throw new ExpenseAuthError("Bukti transfer wajib diunggah", 400);
  await assertOpened(input.transferDate);

  const dueDays = await lpjDueDays();
  const budget = existing.budgetAccountId
    ? await prisma.expenseBudgetAccount.findUnique({ where: { id: existing.budgetAccountId }, select: { endDate: true } })
    : null;

  await prisma.$transaction(async (tx) => {
    const disbursement = await tx.expenseDisbursement.create({
      data: {
        requestId: id,
        amount: decimal(input.amount),
        transferDate: new Date(input.transferDate),
        bank: input.bank,
        accountName: input.accountName,
        accountNumber: input.accountNumber,
        recordedById: actor.id,
        recordedByName: actor.name,
      },
    });
    await addAttachments(tx, id, "TRANSFER", input.attachment ? [input.attachment] : [], { disbursementId: disbursement.id });
    // Phase 2: tanggal selesai anggaran menjadi acuan deadline LPJ (+ tenggat hari dari pengaturan).
    const due = budget?.endDate ? new Date(budget.endDate) : new Date(input.transferDate);
    due.setDate(due.getDate() + dueDays);
    await tx.expenseRequest.update({ where: { id }, data: { status: "DISBURSED", lpjDueDate: due } });
    await writeAudit(tx, id, actor, "DISBURSE", `Rp ${input.amount}`, { status: existing.status }, { status: "DISBURSED" });
    await notifyUser(tx, existing.treasurerId, `Dana untuk pengajuan ${existing.number} sudah dicairkan`, `/dashboard/expense/receipts/${id}`);
  });
  return { id, status: "DISBURSED" };
}

export async function addReceipt(actor: ExpenseActor, id: string, input: ExpenseReceiptInput) {
  requireTreasurerOrSupport(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(existing.status)) {
    throw new ExpenseAuthError("Bon hanya bisa dicatat setelah dana dicairkan", 400);
  }
  if (input.amount <= 0) throw new ExpenseAuthError("Nominal bon harus lebih dari 0", 400);
  if (!input.attachment) throw new ExpenseAuthError("Setiap bon wajib punya nota", 400);
  await assertOpened(input.date);

  await prisma.$transaction(async (tx) => {
    const receipt = await tx.expenseReceipt.create({
      data: {
        requestId: id,
        date: new Date(input.date),
        description: input.description.trim(),
        category: input.category,
        amount: decimal(input.amount),
        vendor: input.vendor?.trim() || null,
      },
    });
    await addAttachments(tx, id, "RECEIPT", [input.attachment], { receiptId: receipt.id });
    if (existing.status === "DISBURSED" || existing.status === "LPJ_REVISION") {
      await tx.expenseRequest.update({ where: { id }, data: { status: "IN_USE" } });
    }
    await writeAudit(tx, id, actor, "ADD_RECEIPT", `${input.description} · Rp ${input.amount}`, { status: existing.status }, { status: "IN_USE" });
  });
  return { id };
}

export async function verifyReceipt(actor: ExpenseActor, id: string, receiptId: string, body: { status: "VALID" | "NEED_FIX"; note?: string }) {
  requireFinanceAdmin(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (!existing.receipts.some((r) => r.id === receiptId)) throw new ExpenseAuthError("Bon tidak ditemukan", 404);
  if (body.status === "NEED_FIX" && !body.note?.trim()) throw new ExpenseAuthError("Catatan wajib diisi saat bon perlu diperbaiki", 400);

  await prisma.$transaction(async (tx) => {
    await tx.expenseReceipt.update({ where: { id: receiptId }, data: { status: body.status, note: body.note?.trim() || null } });
    await writeAudit(tx, id, actor, "VERIFY_RECEIPT", `${receiptId} → ${body.status}`, undefined, { status: body.status });
    await notifyUser(tx, existing.treasurerId, body.status === "VALID" ? `Bon untuk pengajuan ${existing.number} divalidasi` : `Bon untuk pengajuan ${existing.number} perlu diperbaiki`, `/dashboard/expense/receipts/${id}`);
  });
  return { id: receiptId, status: body.status };
}

export async function addSettlement(actor: ExpenseActor, id: string, input: ExpenseSettlementInput) {
  requireTreasurerOrSupport(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(existing.status)) throw new ExpenseAuthError("Kembalian hanya bisa dicatat setelah dana dicairkan", 400);
  if (input.amount < 0) throw new ExpenseAuthError("Nominal tidak valid", 400);
  if (input.type === "RETURN_CHANGE" && !input.attachment) throw new ExpenseAuthError("Bukti setor kembalian wajib diunggah", 400);
  await assertOpened(input.date);

  await prisma.$transaction(async (tx) => {
    const settlement = await tx.expenseSettlement.create({
      data: { requestId: id, type: input.type, amount: decimal(input.amount), date: new Date(input.date), method: input.method?.trim() || null },
    });
    await addAttachments(tx, id, "RETURN", input.attachment ? [input.attachment] : [], { settlementId: settlement.id });
    await writeAudit(tx, id, actor, input.type === "RETURN_CHANGE" ? "RECORD_CHANGE" : "RECORD_SHORTFALL", `Rp ${input.amount}`);
  });
  return { id };
}

export async function saveLpj(actor: ExpenseActor, id: string, input: ExpenseLpjInput) {
  requireTreasurerOrSupport(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!["IN_USE", "LPJ_REVISION", "DISBURSED", "LPJ_SUBMITTED"].includes(existing.status)) {
    throw new ExpenseAuthError("LPJ hanya bisa disusun setelah dana dicairkan", 400);
  }

  const totals = computeTotals(existing);
  const change = money(input.totalChange);
  const difference = money(totals.disbursed - totals.receipts - change);
  const pendingReceipt = existing.receipts.filter((r) => r.status === "NEED_FIX").length;

  if (input.submit) {
    if (existing.receipts.some((r) => !existing.attachments.some((a) => a.receiptId === r.id))) {
      throw new ExpenseAuthError("Setiap bon harus punya nota", 400);
    }
    if (pendingReceipt) throw new ExpenseAuthError("Beberapa bon masih perlu diperbaiki", 400);
    if (difference > 0) throw new ExpenseAuthError("Kembalian belum dicatat; selisihnya harus Rp 0", 400);
    if (difference < 0 && !input.note?.trim()) throw new ExpenseAuthError("Jelaskan kekurangan dana di catatan", 400);
  }

  const status: LpjStatus = input.submit ? "SUBMITTED" : "DRAFT";
  await prisma.$transaction(async (tx) => {
    const snapshot = {
      status,
      totalDisbursed: decimal(totals.disbursed),
      totalReceipts: decimal(totals.receipts),
      totalChange: decimal(change),
      difference: decimal(difference),
      checklist: input.checklist,
      note: input.note?.trim() || null,
      submittedAt: input.submit ? new Date() : existing.lpj?.submittedAt ?? null,
    };
    await tx.expenseLpj.upsert({ where: { requestId: id }, create: { requestId: id, ...snapshot }, update: snapshot });
    if (input.submit) {
      await tx.expenseRequest.update({ where: { id }, data: { status: "LPJ_SUBMITTED" } });
      await notifyApprovers(tx, `LPJ untuk pengajuan ${existing.number} menunggu verifikasi`, `/dashboard/expense/verifications/${id}`);
    }
    await writeAudit(tx, id, actor, input.submit ? "SUBMIT_LPJ" : "SAVE_LPJ", `difference Rp ${difference}`);
  });
  return { id, status };
}

export async function decideLpj(actor: ExpenseActor, id: string, input: { decision: "APPROVED" | "REVISION"; note?: string }) {
  requireFinanceAdmin(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (existing.status !== "LPJ_SUBMITTED") throw new ExpenseAuthError("LPJ belum diajukan", 400);
  if (!existing.lpj) throw new ExpenseAuthError("LPJ tidak ditemukan", 404);
  if (input.decision === "REVISION" && !input.note?.trim()) throw new ExpenseAuthError("Catatan wajib diisi untuk mengembalikan LPJ", 400);

  const finalStatus = input.decision === "APPROVED" ? "COMPLETED" : "LPJ_REVISION";
  await prisma.$transaction(async (tx) => {
    await tx.expenseLpj.update({
      where: { requestId: id },
      data: { status: input.decision, verifiedById: actor.id, verifiedByName: actor.name, verifiedAt: new Date(), note: input.note?.trim() || existing.lpj?.note || null },
    });
    await tx.expenseRequest.update({ where: { id }, data: { status: finalStatus } });
    await writeAudit(tx, id, actor, `LPJ_${input.decision}`, input.note, { status: existing.status }, { status: finalStatus });
    await notifyUser(tx, existing.treasurerId, input.decision === "APPROVED" ? `LPJ untuk pengajuan ${existing.number} disetujui, pengajuan selesai` : `LPJ untuk pengajuan ${existing.number} dikembalikan untuk revisi`, `/dashboard/expense/lpj/${id}`);
  });
  return { id, status: finalStatus };
}

export { toDetailDto, num, decimal };

/** PRD §4.2: pembatalan berstatus dengan alasan (R06 — tidak pernah hapus). */
export async function cancelRequest(actor: ExpenseActor, id: string, reason: string) {
  if (!reason?.trim()) throw new ExpenseAuthError("Alasan pembatalan wajib diisi", 400);
  const existing = await loadRequest(id);
  const cancelledByOwner = isTreasurer(actor) || isKepalaSekolah(actor);
  const director = isDirector(actor);
  if (!cancelledByOwner && !director) throw new ExpenseAuthError("Anda tidak berwenang membatalkan pengajuan ini");

  const cancelableByOwner = ["DRAFT", "NEED_REVISION", "REJECTED"];
  const cancelableByDirector = ["SUBMITTED", "APPROVED"];
  const allowed = director ? cancelableByDirector : cancelableByOwner;
  if (!allowed.includes(existing.status)) throw new ExpenseAuthError("Pengajuan tidak bisa dibatalkan pada status sekarang", 400);
  if (existing.disbursements.length) throw new ExpenseAuthError("Pengajuan sudah dicairkan, tidak bisa dibatalkan", 400);
  assertVisible(actor, existing);

  await prisma.$transaction(async (tx) => {
    await tx.expenseRequest.update({ where: { id }, data: { status: "CANCELLED" } });
    await writeAudit(tx, id, actor, "CANCEL", reason.trim(), { status: existing.status }, { status: "CANCELLED" });
    await notifyUser(tx, existing.treasurerId, `Pengajuan ${existing.number} dibatalkan: ${reason.trim()}`, `/dashboard/expense/requests/${id}`);
  });
  return { id, status: "CANCELLED" };
}
