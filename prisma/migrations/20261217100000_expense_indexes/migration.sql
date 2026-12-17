-- Additive indexes for expense list, reminder, dashboard, and attachment queries.
-- No data changed; safe to apply on production.

CREATE INDEX IF NOT EXISTS "expense_requests_unit_idx" ON "expense_requests"("unit");
CREATE INDEX IF NOT EXISTS "expense_requests_lpjDueDate_idx" ON "expense_requests"("lpjDueDate");
CREATE INDEX IF NOT EXISTS "expense_requests_unit_status_idx" ON "expense_requests"("unit", "status");
CREATE INDEX IF NOT EXISTS "expense_budget_accounts_unit_status_idx" ON "expense_budget_accounts"("unit", "status");
CREATE INDEX IF NOT EXISTS "expense_attachments_disbursementId_idx" ON "expense_attachments"("disbursementId");
CREATE INDEX IF NOT EXISTS "expense_attachments_settlementId_idx" ON "expense_attachments"("settlementId");
CREATE INDEX IF NOT EXISTS "expense_attachments_expenseSettlementId_idx" ON "expense_attachments"("expenseSettlementId");
CREATE INDEX IF NOT EXISTS "expense_notifications_link_createdAt_idx" ON "expense_notifications"("link", "createdAt");
