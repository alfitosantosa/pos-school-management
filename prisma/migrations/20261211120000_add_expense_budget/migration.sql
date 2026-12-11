-- PRD v1.2: fase anggaran (Disusun → Dianggarkan) + role baru

ALTER TABLE "expense_requests"
  ADD COLUMN IF NOT EXISTS "budgetAccountId" TEXT,
  ADD COLUMN IF NOT EXISTS "academicYear" TEXT,
  ADD COLUMN IF NOT EXISTS "submittedById" TEXT,
  ADD COLUMN IF NOT EXISTS "submittedByName" TEXT,
  ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "expense_budget_accounts" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "category" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "academicYear" TEXT NOT NULL,
  "amount" DECIMAL(15,2) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DISUSUN',
  "reviewNote" TEXT,
  "submittedById" TEXT,
  "submittedByName" TEXT,
  "submittedAt" TIMESTAMP(3),
  "endorsedById" TEXT,
  "endorsedByName" TEXT,
  "endorsedAt" TIMESTAMP(3),
  "createdById" TEXT NOT NULL,
  "createdByName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "expense_budget_accounts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "expense_budget_accounts_unit_academicYear_idx" ON "expense_budget_accounts"("unit", "academicYear");
CREATE INDEX IF NOT EXISTS "expense_budget_accounts_status_idx" ON "expense_budget_accounts"("status");
CREATE INDEX IF NOT EXISTS "expense_requests_budgetAccountId_idx" ON "expense_requests"("budgetAccountId");

CREATE TABLE IF NOT EXISTS "expense_unit_caps" (
  "id" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "academicYear" TEXT NOT NULL,
  "amount" DECIMAL(15,2) NOT NULL,
  "updatedById" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "expense_unit_caps_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "expense_unit_caps_unit_academicYear_key" ON "expense_unit_caps"("unit", "academicYear");

ALTER TABLE "expense_requests"
  ADD CONSTRAINT "expense_requests_budgetAccountId_fkey"
  FOREIGN KEY ("budgetAccountId") REFERENCES "expense_budget_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Role baru PRD §3 (nama lama tetap dipakai sebagai alias di kode)
INSERT INTO "roles" ("id", "name", "description", "permissions", "isActive") VALUES
  (gen_random_uuid()::text, 'Bendahara Pengeluaran', 'Menyusun anggaran, membuat pengajuan, mencatat bon, menyusun LPJ', '{}', true),
  (gen_random_uuid()::text, 'Kepala Sekolah', 'Memeriksa anggaran dan meneruskan pengajuan ke Direktur', '{}', true),
  (gen_random_uuid()::text, 'Admin Keuangan', 'Mencatat pencairan dan memverifikasi bon serta LPJ', '{}', true)
ON CONFLICT ("name") DO NOTHING;
