/**
 * UAT otomatis PRD-Expense v1.2 — dijalankan terhadap DATABASE_URL aktif.
 * Membuat data uji bertanda UAT lalu menghapusnya kembali di akhir.
 *
 *   bun run scripts/expense-uat.ts
 */
import { prisma } from "../lib/db/prisma";
import type { ExpenseActor } from "../lib/expense/access";
import {
  createBudgetAccount,
  endorseBudgetAccount,
  submitBudgetAccount,
} from "../lib/expense/budgets";
import {
  cancelRequest,
  createRequest,
  decideRequest,
  submitRequest,
} from "../lib/expense/service";

const UNIT = "UAT Unit";
const YEAR = "2099/2100";

const actor = (role: string): ExpenseActor => ({
  id: `uat-${role.toLowerCase().replace(/\s+/g, "-")}`,
  userId: `uat-${role.toLowerCase().replace(/\s+/g, "-")}`,
  name: `UAT ${role}`,
  role,
  rawRole: role,
  unit: UNIT,
});

const bendahara = actor("Bendahara Pengeluaran");
const kepsek = actor("Kepala Sekolah");
const direktur = actor("Direktur");

let failures = 0;
function check(name: string, condition: boolean) {
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}`);
  if (!condition) failures += 1;
}

async function rejects(name: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    check(name, false);
  } catch {
    check(name, true);
  }
}

async function main() {
  const account = await createBudgetAccount(bendahara, {
    name: "UAT akun anggaran",
    category: "Operations",
    unit: UNIT,
    academicYear: YEAR,
    amount: 1_000_000,
  });
  check("A1 akun baru berstatus Disusun", account.status === "DISUSUN");

  const submitted = await submitBudgetAccount(kepsek, account.id);
  check(
    "A2 Kepala Sekolah meneruskan anggaran",
    Boolean(submitted.submittedAt),
  );

  const endorsed = await endorseBudgetAccount(direktur, account.id);
  check(
    "A3 Direktur mengesahkan menjadi Dianggarkan",
    endorsed.status === "DIANGGARKAN",
  );

  const draft = await createRequest(bendahara, {
    budgetAccountId: account.id,
    neededDate: `${YEAR.slice(0, 4)}-09-01`,
    items: [{ name: "UAT item", qty: 1, unitPrice: 200_000 }],
    attachments: [
      {
        kind: "QUOTATION",
        key: `uat-quotation-${crypto.randomUUID()}.pdf`,
        fileName: "quotation.pdf",
        mimeType: "application/pdf",
        size: 1024,
      },
    ],
  });
  check("P1 pengajuan tersimpan sebagai Draf", Boolean(draft.id));

  await rejects("P2 Bendahara tidak bisa submit (hanya Kepala Sekolah)", () =>
    submitRequest(bendahara, draft.id),
  );
  await submitRequest(kepsek, draft.id);
  const submittedRequest = await prisma.expenseRequest.findUniqueOrThrow({
    where: { id: draft.id },
  });
  check(
    "P3 Kepala Sekolah meneruskan ke Direktur",
    submittedRequest.status === "SUBMITTED",
  );

  await rejects("P4 Kepala Sekolah tidak bisa memutuskan", () =>
    decideRequest(kepsek, draft.id, { decision: "APPROVED" }),
  );
  await decideRequest(direktur, draft.id, { decision: "APPROVED" });
  const approved = await prisma.expenseRequest.findUniqueOrThrow({
    where: { id: draft.id },
  });
  check("P5 Direktur menyetujui", approved.status === "APPROVED");

  await rejects("R08 pengajuan melebihi sisa anggaran ditolak", async () => {
    await createRequest(bendahara, {
      budgetAccountId: account.id,
      neededDate: `${YEAR.slice(0, 4)}-09-02`,
      items: [{ name: "Over", qty: 1, unitPrice: 900_000 }],
    });
  });

  await rejects("R07 tanggal di luar tahun ajaran ditolak", async () => {
    await createRequest(bendahara, {
      budgetAccountId: account.id,
      neededDate: `${Number(YEAR.slice(0, 4)) + 3}-01-05`,
      items: [{ name: "Luar tahun", qty: 1, unitPrice: 10_000 }],
    });
  });

  const cancellable = await createRequest(bendahara, {
    budgetAccountId: account.id,
    neededDate: `${YEAR.slice(0, 4)}-10-01`,
    items: [{ name: "UAT batal", qty: 1, unitPrice: 5_000 }],
  });
  await cancelRequest(kepsek, cancellable.id, "UAT pembatalan");
  const cancelled = await prisma.expenseRequest.findUniqueOrThrow({
    where: { id: cancellable.id },
  });
  check(
    "R06 pembatalan berstatus dengan alasan",
    cancelled.status === "CANCELLED",
  );

  // Bersihkan semua sisa data uji (termasuk dari jalankan sebelumnya).
  await prisma.expenseItem.deleteMany({
    where: { request: { budgetAccount: { unit: UNIT } } },
  });
  await prisma.expenseRequest.deleteMany({
    where: { budgetAccount: { unit: UNIT } },
  });
  await prisma.expenseBudgetAccount.deleteMany({ where: { unit: UNIT } });
  const leftovers = await prisma.expenseBudgetAccount.count({
    where: { unit: UNIT },
  });
  check("UAT membersihkan data uji", leftovers === 0);

  console.log(
    failures
      ? `\n${failures} pemeriksaan gagal`
      : "\nSemua pemeriksaan UAT lulus",
  );
  process.exitCode = failures ? 1 : 0;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
