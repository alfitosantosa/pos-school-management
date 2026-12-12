-- Hubungkan unit pengeluaran ke tabel majors (relasi opsional; nama unit tetap disimpan untuk tampilan/laporan).
ALTER TABLE "expense_requests" ADD COLUMN "majorId" TEXT;
ALTER TABLE "expense_budget_accounts" ADD COLUMN "majorId" TEXT;
ALTER TABLE "expense_unit_caps" ADD COLUMN "majorId" TEXT;

-- Backfill: cocokkan nama unit lama dengan nama sekolah.
UPDATE "expense_requests" r SET "majorId" = m."id" FROM "majors" m WHERE m."name" = r."unit";
UPDATE "expense_budget_accounts" a SET "majorId" = m."id" FROM "majors" m WHERE m."name" = a."unit";
UPDATE "expense_unit_caps" c SET "majorId" = m."id" FROM "majors" m WHERE m."name" = c."unit";

CREATE INDEX "expense_requests_majorId_idx" ON "expense_requests"("majorId");
CREATE INDEX "expense_budget_accounts_majorId_idx" ON "expense_budget_accounts"("majorId");
CREATE INDEX "expense_unit_caps_majorId_idx" ON "expense_unit_caps"("majorId");

ALTER TABLE "expense_requests" ADD CONSTRAINT "expense_requests_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "majors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "expense_budget_accounts" ADD CONSTRAINT "expense_budget_accounts_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "majors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "expense_unit_caps" ADD CONSTRAINT "expense_unit_caps_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "majors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
