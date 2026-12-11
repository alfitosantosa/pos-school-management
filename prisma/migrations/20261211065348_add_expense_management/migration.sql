-- CreateTable
CREATE TABLE "expense_requests" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "purpose" TEXT,
    "category" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "neededDate" TIMESTAMP(3) NOT NULL,
    "totalRequested" DECIMAL(15,2) NOT NULL,
    "totalApproved" DECIMAL(15,2),
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "lpjDueDate" TIMESTAMP(3),
    "treasurerId" TEXT NOT NULL,
    "treasurerName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expense_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_items" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "unitPrice" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "expense_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_approvals" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "approverId" TEXT NOT NULL,
    "approverName" TEXT NOT NULL,
    "approverRole" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_disbursements" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "transferDate" TIMESTAMP(3) NOT NULL,
    "bank" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "recordedById" TEXT NOT NULL,
    "recordedByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_disbursements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_receipts" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "vendor" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_settlements" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "method" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_lpj" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalDisbursed" DECIMAL(15,2) NOT NULL,
    "totalReceipts" DECIMAL(15,2) NOT NULL,
    "totalChange" DECIMAL(15,2) NOT NULL,
    "difference" DECIMAL(15,2) NOT NULL,
    "checklist" TEXT[],
    "note" TEXT,
    "submittedAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "verifiedByName" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expense_lpj_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_attachments" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "receiptId" TEXT,
    "disbursementId" TEXT,
    "settlementId" TEXT,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expenseSettlementId" TEXT,

    CONSTRAINT "expense_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_audit_logs" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "link" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "expense_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "expense_counters" (
    "period" TEXT NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "expense_counters_pkey" PRIMARY KEY ("period")
);

-- CreateIndex
CREATE UNIQUE INDEX "expense_requests_number_key" ON "expense_requests"("number");

-- CreateIndex
CREATE INDEX "expense_requests_status_idx" ON "expense_requests"("status");

-- CreateIndex
CREATE INDEX "expense_requests_treasurerId_idx" ON "expense_requests"("treasurerId");

-- CreateIndex
CREATE INDEX "expense_requests_createdAt_idx" ON "expense_requests"("createdAt");

-- CreateIndex
CREATE INDEX "expense_items_requestId_idx" ON "expense_items"("requestId");

-- CreateIndex
CREATE INDEX "expense_approvals_requestId_idx" ON "expense_approvals"("requestId");

-- CreateIndex
CREATE INDEX "expense_disbursements_requestId_idx" ON "expense_disbursements"("requestId");

-- CreateIndex
CREATE INDEX "expense_receipts_requestId_idx" ON "expense_receipts"("requestId");

-- CreateIndex
CREATE INDEX "expense_settlements_requestId_idx" ON "expense_settlements"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "expense_lpj_requestId_key" ON "expense_lpj"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "expense_attachments_key_key" ON "expense_attachments"("key");

-- CreateIndex
CREATE INDEX "expense_attachments_requestId_idx" ON "expense_attachments"("requestId");

-- CreateIndex
CREATE INDEX "expense_attachments_receiptId_idx" ON "expense_attachments"("receiptId");

-- CreateIndex
CREATE INDEX "expense_audit_logs_requestId_idx" ON "expense_audit_logs"("requestId");

-- CreateIndex
CREATE INDEX "expense_notifications_userId_idx" ON "expense_notifications"("userId");

-- AddForeignKey
ALTER TABLE "expense_items" ADD CONSTRAINT "expense_items_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_approvals" ADD CONSTRAINT "expense_approvals_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_disbursements" ADD CONSTRAINT "expense_disbursements_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_receipts" ADD CONSTRAINT "expense_receipts_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_settlements" ADD CONSTRAINT "expense_settlements_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_lpj" ADD CONSTRAINT "expense_lpj_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_attachments" ADD CONSTRAINT "expense_attachments_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_attachments" ADD CONSTRAINT "expense_attachments_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "expense_receipts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_attachments" ADD CONSTRAINT "expense_attachments_expenseSettlementId_fkey" FOREIGN KEY ("expenseSettlementId") REFERENCES "expense_settlements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_audit_logs" ADD CONSTRAINT "expense_audit_logs_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "expense_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
