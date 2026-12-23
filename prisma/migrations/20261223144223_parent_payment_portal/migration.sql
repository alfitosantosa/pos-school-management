-- DropIndex
DROP INDEX "expense_budget_accounts_majorId_idx";

-- DropIndex
DROP INDEX "expense_requests_majorId_idx";

-- DropIndex
DROP INDEX "expense_unit_caps_majorId_idx";

-- CreateTable
CREATE TABLE "parent_payment_requests" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "majorId" TEXT NOT NULL,
    "accountBankId" TEXT NOT NULL,
    "simulatedOrderId" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'SIM_TRANSFER',
    "totalAmount" DECIMAL(65,30) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'awaiting_payment',
    "bankRef" TEXT,
    "notes" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "paymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parent_payment_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_payment_request_items" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "paymentItemId" TEXT NOT NULL,
    "amountSnapshot" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "parent_payment_request_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_payment_request_proofs" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_payment_request_proofs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "parent_payment_requests_simulatedOrderId_key" ON "parent_payment_requests"("simulatedOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "parent_payment_requests_paymentId_key" ON "parent_payment_requests"("paymentId");

-- CreateIndex
CREATE INDEX "parent_payment_requests_parentId_idx" ON "parent_payment_requests"("parentId");

-- CreateIndex
CREATE INDEX "parent_payment_requests_studentId_idx" ON "parent_payment_requests"("studentId");

-- CreateIndex
CREATE INDEX "parent_payment_requests_majorId_idx" ON "parent_payment_requests"("majorId");

-- CreateIndex
CREATE INDEX "parent_payment_requests_status_idx" ON "parent_payment_requests"("status");

-- CreateIndex
CREATE INDEX "parent_payment_requests_createdAt_idx" ON "parent_payment_requests"("createdAt");

-- CreateIndex
CREATE INDEX "parent_payment_request_items_paymentItemId_idx" ON "parent_payment_request_items"("paymentItemId");

-- CreateIndex
CREATE UNIQUE INDEX "parent_payment_request_items_requestId_paymentItemId_key" ON "parent_payment_request_items"("requestId", "paymentItemId");

-- CreateIndex
CREATE INDEX "parent_payment_request_proofs_requestId_idx" ON "parent_payment_request_proofs"("requestId");

-- AddForeignKey
ALTER TABLE "parent_payment_requests" ADD CONSTRAINT "parent_payment_requests_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "user_data"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_requests" ADD CONSTRAINT "parent_payment_requests_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "user_data"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_requests" ADD CONSTRAINT "parent_payment_requests_accountBankId_fkey" FOREIGN KEY ("accountBankId") REFERENCES "account_bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_requests" ADD CONSTRAINT "parent_payment_requests_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_requests" ADD CONSTRAINT "parent_payment_requests_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_requests" ADD CONSTRAINT "parent_payment_requests_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "user_data"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_request_items" ADD CONSTRAINT "parent_payment_request_items_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "parent_payment_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_request_items" ADD CONSTRAINT "parent_payment_request_items_paymentItemId_fkey" FOREIGN KEY ("paymentItemId") REFERENCES "payment_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_payment_request_proofs" ADD CONSTRAINT "parent_payment_request_proofs_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "parent_payment_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
