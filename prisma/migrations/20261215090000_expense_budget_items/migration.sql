-- Phase 2: rincian item anggaran, PJ, periode kegiatan, dan relasi item pengajuan.

ALTER TABLE "expense_budget_accounts"
  ADD COLUMN "academicYearId" TEXT,
  ADD COLUMN "pjUserId" TEXT,
  ADD COLUMN "pjUserName" TEXT,
  ADD COLUMN "startDate" TIMESTAMP(3),
  ADD COLUMN "endDate" TIMESTAMP(3);

ALTER TABLE "expense_budget_accounts"
  ADD CONSTRAINT "expense_budget_accounts_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "expense_budget_items" (
  "id" TEXT NOT NULL,
  "budgetAccountId" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "name" TEXT NOT NULL,
  "unitPrice" DECIMAL(15,2) NOT NULL,
  "qty" INTEGER NOT NULL,
  "subtotal" DECIMAL(15,2) NOT NULL,
  CONSTRAINT "expense_budget_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "expense_budget_items_budgetAccountId_idx" ON "expense_budget_items"("budgetAccountId");

ALTER TABLE "expense_budget_items"
  ADD CONSTRAINT "expense_budget_items_budgetAccountId_fkey"
  FOREIGN KEY ("budgetAccountId") REFERENCES "expense_budget_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "expense_items" ADD COLUMN "budgetItemId" TEXT;
CREATE INDEX "expense_items_budgetItemId_idx" ON "expense_items"("budgetItemId");

ALTER TABLE "expense_items"
  ADD CONSTRAINT "expense_items_budgetItemId_fkey"
  FOREIGN KEY ("budgetItemId") REFERENCES "expense_budget_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
