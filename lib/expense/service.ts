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
import { approvalThreshold, canApprove, ExpenseActor, ExpenseAuthError, isDirector, isTreasurer, requireAdmin, requireApprover, requireTreasurer, visibilityFilter } from "./access";
import { lpjDueDays } from "./access";
import { hasOverdueLpj } from "./reminders";
import { money } from "./money";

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
  if (TERMINAL.includes(status)) throw new ExpenseAuthError("The request is closed and cannot be changed", 400);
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
    url: `/api/expense/files/${a.key}`,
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
    label: request.status === "DRAFT" ? "Created" : "Submitted",
    at: request.createdAt.toISOString(),
    by: request.treasurerName,
  });
  for (const a of request.approvals) {
    entries.push({
      label: a.decision === "APPROVED" ? "Approved" : a.decision === "REJECTED" ? "Rejected" : "Revision requested",
      at: a.createdAt.toISOString(),
      by: `${a.approverName} · ${a.approverRole}`,
      note: a.note,
    });
  }
  for (const d of request.disbursements) {
    entries.push({ label: "Funds disbursed", at: d.createdAt.toISOString(), by: d.recordedByName });
  }
  if (request.receipts.length) {
    entries.push({ label: "Usage recorded", at: request.receipts[0].createdAt.toISOString(), by: request.treasurerName });
  }
  for (const s of request.settlements) {
    entries.push({
      label: s.type === "RETURN_CHANGE" ? "Change deposited" : "Shortfall recorded",
      at: s.createdAt.toISOString(),
      by: request.treasurerName,
    });
  }
  if (request.lpj?.submittedAt) {
    entries.push({ label: "LPJ submitted", at: request.lpj.submittedAt.toISOString(), by: request.treasurerName });
  }
  if (request.lpj?.verifiedAt) {
    entries.push({
      label: request.lpj.status === "APPROVED" ? "LPJ approved" : "LPJ returned",
      at: request.lpj.verifiedAt.toISOString(),
      by: request.lpj.verifiedByName ?? "Admin Treasurer",
      note: request.lpj.note,
    });
  }
  if (request.status === "COMPLETED") {
    entries.push({ label: "Completed", at: request.updatedAt.toISOString(), by: "System" });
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

type AttachmentInput = { key: string; fileName: string; mimeType: string; size: number };

async function addAttachments(tx: Tx, requestId: string, kind: AttachmentKind, files: AttachmentInput[] | undefined, link: { receiptId?: string; disbursementId?: string; settlementId?: string } = {}) {
  for (const file of files ?? []) {
    await tx.expenseAttachment.create({
      data: { requestId, kind, key: file.key, fileName: file.fileName, mimeType: file.mimeType, size: file.size, ...link },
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

async function notifyApprovers(tx: Tx, message: string, link: string) {
  const approvers = await tx.userData.findMany({
    where: { role: { name: { in: ["Admin", "Super Admin", "Head Of School", "Direktur"] } } },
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
  if (!request) throw new ExpenseAuthError("Request not found", 404);
  return request;
}

function assertVisible(actor: ExpenseActor, request: { treasurerId: string; unit: string }) {
  if (canApprove(actor)) return;
  const sameUnit = !!actor.unit && request.unit === actor.unit;
  if (!sameUnit && request.treasurerId !== actor.id) {
    throw new ExpenseAuthError("You are not allowed to access this request", 403);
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
  requireTreasurer(actor);
  if (await hasOverdueLpj(actor.id)) throw new ExpenseAuthError("Cannot create a new request: an LPJ is overdue", 403);
  if (!input.name?.trim()) throw new ExpenseAuthError("Activity name is required", 400);
  if (!input.items?.length) throw new ExpenseAuthError("At least one request item is required", 400);
  if (!input.neededDate) throw new ExpenseAuthError("Needed date is required", 400);

  const total = input.items.reduce((sum, item) => sum + money(item.qty * item.unitPrice), 0);
  if (total <= 0) throw new ExpenseAuthError("Request total must be greater than 0", 400);

  // Each major only submits for itself; admins keep all units visible.
  const unit = actor.unit || input.unit;
  if (!unit) throw new ExpenseAuthError("Unit/school is required", 400);

  const created = await prisma.$transaction(async (tx) => {
    const number = await nextNumber(tx);
    const request = await tx.expenseRequest.create({
      data: {
        number,
        name: input.name.trim(),
        purpose: input.purpose?.trim() || null,
        category: input.category,
        unit,
        neededDate: new Date(input.neededDate),
        totalRequested: decimal(total),
        status: input.submit ? "SUBMITTED" : "DRAFT",
        treasurerId: actor.id,
        treasurerName: actor.name,
        items: { create: input.items.map((item) => ({ name: item.name, qty: item.qty, unitPrice: decimal(item.unitPrice) })) },
      },
    });
    await addAttachments(tx, request.id, "SUPPORT", input.attachments);
    await writeAudit(tx, request.id, actor, input.submit ? "SUBMIT" : "CREATE", `${request.number} · ${request.name}`, undefined, { status: request.status, total });
    if (input.submit) await notifyApprovers(tx, `New request ${request.number} is pending approval`, `/dashboard/expense/approvals/${request.id}`);
    return request;
  });

  return { id: created.id, number: created.number };
}

export async function updateRequest(actor: ExpenseActor, id: string, input: ExpenseRequestInput) {
  requireTreasurer(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!EDITABLE.includes(existing.status)) throw new ExpenseAuthError("This request cannot be edited in its current status", 400);

  const total = input.items.reduce((sum, item) => sum + money(item.qty * item.unitPrice), 0);
  if (!input.items.length || total <= 0) throw new ExpenseAuthError("Line items are invalid", 400);

  const unit = actor.unit || input.unit;

  await prisma.$transaction(async (tx) => {
    await tx.expenseItem.deleteMany({ where: { requestId: id } });
    await tx.expenseRequest.update({
      where: { id },
      data: {
        name: input.name.trim(),
        purpose: input.purpose?.trim() || null,
        category: input.category,
        unit,
        neededDate: new Date(input.neededDate),
        totalRequested: decimal(total),
        status: input.submit ? "SUBMITTED" : existing.status,
        items: { create: input.items.map((item) => ({ name: item.name, qty: item.qty, unitPrice: decimal(item.unitPrice) })) },
      },
    });
    await addAttachments(tx, id, "SUPPORT", input.attachments);
    await writeAudit(tx, id, actor, input.submit ? "SUBMIT" : "UPDATE", `${existing.number} · ${input.name}`, { status: existing.status, total: num(existing.totalRequested) }, { status: input.submit ? "SUBMITTED" : existing.status, total });
    if (input.submit) await notifyApprovers(tx, `Request ${existing.number} resubmitted`, `/dashboard/expense/approvals/${id}`);
  });

  return { id };
}

export async function submitRequest(actor: ExpenseActor, id: string) {
  requireTreasurer(actor);
  if (await hasOverdueLpj(actor.id)) throw new ExpenseAuthError("Cannot submit: an LPJ is overdue", 403);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (existing.status !== "DRAFT" && existing.status !== "NEED_REVISION" && existing.status !== "REJECTED") {
    throw new ExpenseAuthError("Only drafts or revision requests can be submitted", 400);
  }
  if (!existing.items.length) throw new ExpenseAuthError("Line items are still empty", 400);

  await prisma.$transaction(async (tx) => {
    await tx.expenseRequest.update({ where: { id }, data: { status: "SUBMITTED" } });
    await writeAudit(tx, id, actor, "SUBMIT", existing.number, { status: existing.status }, { status: "SUBMITTED" });
    await notifyApprovers(tx, `Request ${existing.number} is pending approval`, `/dashboard/expense/approvals/${id}`);
  });
  return { id };
}

export async function decideRequest(actor: ExpenseActor, id: string, input: ExpenseDecisionInput) {
  requireApprover(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (existing.status !== "SUBMITTED") throw new ExpenseAuthError("The request is not pending approval", 400);
  if (existing.treasurerId === actor.id) throw new ExpenseAuthError("You cannot approve your own request", 403);

  const threshold = await approvalThreshold();
  if (num(existing.totalRequested) > threshold && !isDirector(actor)) {
    throw new ExpenseAuthError("Amounts above the threshold can only be decided by the Director", 403);
  }
  if (input.decision === "REJECTED" && !input.note?.trim()) throw new ExpenseAuthError("Rejection reason is required", 400);
  if (input.decision === "REVISION" && !input.note?.trim()) throw new ExpenseAuthError("Revision note is required", 400);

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
    await notifyUser(tx, existing.treasurerId, `Request ${existing.number}: ${status === "APPROVED" ? "approved" : status === "REJECTED" ? "rejected" : "needs revision"}`, `/dashboard/expense/requests/${id}`);
  });
  return { id, status };
}

export async function recordDisbursement(actor: ExpenseActor, id: string, input: ExpenseDisbursementInput) {
  requireAdmin(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (existing.status !== "APPROVED") throw new ExpenseAuthError("Funds can only be disbursed for approved requests", 400);
  if (input.amount <= 0) throw new ExpenseAuthError("Disbursement amount must be greater than 0", 400);

  const approved = num(existing.totalApproved ?? existing.totalRequested);
  const already = existing.disbursements.reduce((sum, d) => sum + num(d.amount), 0);
  if (money(already + input.amount) > approved) throw new ExpenseAuthError("Disbursement exceeds the approved amount", 400);
  if (!input.attachment) throw new ExpenseAuthError("Transfer proof is required", 400);

  const dueDays = await lpjDueDays();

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
    const due = new Date(input.transferDate);
    due.setDate(due.getDate() + dueDays);
    await tx.expenseRequest.update({ where: { id }, data: { status: "DISBURSED", lpjDueDate: due } });
    await writeAudit(tx, id, actor, "DISBURSE", `Rp ${input.amount}`, { status: existing.status }, { status: "DISBURSED" });
    await notifyUser(tx, existing.treasurerId, `Funds for request ${existing.number} have been disbursed`, `/dashboard/expense/receipts/${id}`);
  });
  return { id, status: "DISBURSED" };
}

export async function addReceipt(actor: ExpenseActor, id: string, input: ExpenseReceiptInput) {
  requireTreasurer(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(existing.status)) {
    throw new ExpenseAuthError("Receipts can only be recorded after funds are disbursed", 400);
  }
  if (input.amount <= 0) throw new ExpenseAuthError("Receipt amount must be greater than 0", 400);
  if (!input.attachment) throw new ExpenseAuthError("A receipt note is required for every receipt", 400);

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
  requireApprover(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (!existing.receipts.some((r) => r.id === receiptId)) throw new ExpenseAuthError("Receipt not found", 404);
  if (body.status === "NEED_FIX" && !body.note?.trim()) throw new ExpenseAuthError("A note is required when a receipt needs fixing", 400);

  await prisma.$transaction(async (tx) => {
    await tx.expenseReceipt.update({ where: { id: receiptId }, data: { status: body.status, note: body.note?.trim() || null } });
    await writeAudit(tx, id, actor, "VERIFY_RECEIPT", `${receiptId} → ${body.status}`, undefined, { status: body.status });
    await notifyUser(tx, existing.treasurerId, body.status === "VALID" ? `Receipt for request ${existing.number} validated` : `Receipt for request ${existing.number} needs fixing`, `/dashboard/expense/receipts/${id}`);
  });
  return { id: receiptId, status: body.status };
}

export async function addSettlement(actor: ExpenseActor, id: string, input: ExpenseSettlementInput) {
  requireTreasurer(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(existing.status)) throw new ExpenseAuthError("Change can only be recorded after funds are disbursed", 400);
  if (input.amount < 0) throw new ExpenseAuthError("Invalid amount", 400);
  if (input.type === "RETURN_CHANGE" && !input.attachment) throw new ExpenseAuthError("Proof of change deposit is required", 400);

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
  requireTreasurer(actor);
  const existing = await loadRequest(id);
  assertVisible(actor, existing);
  assertMutable(existing.status);
  if (!["IN_USE", "LPJ_REVISION", "DISBURSED", "LPJ_SUBMITTED"].includes(existing.status)) {
    throw new ExpenseAuthError("LPJ can only be prepared after funds are disbursed", 400);
  }

  const totals = computeTotals(existing);
  const change = money(input.totalChange);
  const difference = money(totals.disbursed - totals.receipts - change);
  const pendingReceipt = existing.receipts.filter((r) => r.status === "NEED_FIX").length;

  if (input.submit) {
    if (existing.receipts.some((r) => !existing.attachments.some((a) => a.receiptId === r.id))) {
      throw new ExpenseAuthError("Every receipt must have a note", 400);
    }
    if (pendingReceipt) throw new ExpenseAuthError("Some receipts still need fixing", 400);
    if (difference > 0) throw new ExpenseAuthError("Change has not been recorded; the difference must be Rp 0", 400);
    if (difference < 0 && !input.note?.trim()) throw new ExpenseAuthError("Explain the shortfall in the note", 400);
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
      await notifyApprovers(tx, `LPJ for request ${existing.number} is awaiting verification`, `/dashboard/expense/verifications/${id}`);
    }
    await writeAudit(tx, id, actor, input.submit ? "SUBMIT_LPJ" : "SAVE_LPJ", `difference Rp ${difference}`);
  });
  return { id, status };
}

export async function decideLpj(actor: ExpenseActor, id: string, input: { decision: "APPROVED" | "REVISION"; note?: string }) {
  requireApprover(actor);
  const existing = await loadRequest(id);
  assertMutable(existing.status);
  if (existing.status !== "LPJ_SUBMITTED") throw new ExpenseAuthError("LPJ has not been submitted", 400);
  if (!existing.lpj) throw new ExpenseAuthError("LPJ not found", 404);
  if (input.decision === "REVISION" && !input.note?.trim()) throw new ExpenseAuthError("A note is required to return the LPJ", 400);

  const finalStatus = input.decision === "APPROVED" ? "COMPLETED" : "LPJ_REVISION";
  await prisma.$transaction(async (tx) => {
    await tx.expenseLpj.update({
      where: { requestId: id },
      data: { status: input.decision, verifiedById: actor.id, verifiedByName: actor.name, verifiedAt: new Date(), note: input.note?.trim() || existing.lpj?.note || null },
    });
    await tx.expenseRequest.update({ where: { id }, data: { status: finalStatus } });
    await writeAudit(tx, id, actor, `LPJ_${input.decision}`, input.note, { status: existing.status }, { status: finalStatus });
    await notifyUser(tx, existing.treasurerId, input.decision === "APPROVED" ? `LPJ for request ${existing.number} approved, request completed` : `LPJ for request ${existing.number} returned for revision`, `/dashboard/expense/lpj/${id}`);
  });
  return { id, status: finalStatus };
}

export { toDetailDto, num, decimal };
