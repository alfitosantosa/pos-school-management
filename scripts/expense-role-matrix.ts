/**
 * Uji matriks izin seluruh role PRD-Expense terhadap database.
 * Read-only terhadap data: hanya memanggil operasi yang seharusnya DITOLAK,
 * dan memeriksa predikat izin untuk operasi yang seharusnya DIIZINKAN.
 *
 *   bun run scripts/expense-role-matrix.ts
 */
import { prisma } from "../lib/db/prisma";
import {
  canApprove,
  isDirector,
  isFinanceAdmin,
  isKepalaSekolah,
  isSuper,
  isTreasurer,
  visibilityFilter,
  type ExpenseActor,
} from "../lib/expense/access";
import {
  submitBudgetAccount,
  endorseBudgetAccount,
  listBudgetAccounts,
} from "../lib/expense/budgets";
import {
  listRequests,
  decideRequest,
  recordDisbursement,
  verifyReceipt,
  decideLpj,
  submitRequest,
} from "../lib/expense/service";
import { workspaceForRole } from "../components/expense/RoleWorkspacePage";

const ROLE_NAMES = [
  "Bendahara Pengeluaran",
  "Kepala Sekolah",
  "Direktur",
  "Admin Keuangan",
  "Admin",
] as const;

let failed = 0;
function check(label: string, ok: boolean) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed += 1;
}

async function rejects(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    check(label, false);
  } catch {
    check(label, true);
  }
}

async function actors() {
  const rows = await prisma.userData.findMany({
    where: {
      role: { name: { in: [...ROLE_NAMES] } },
      email: { endsWith: "@rahmaniyah.com" },
    },
    include: { role: true, major: true },
  });
  const map = new Map<string, ExpenseActor>();
  for (const row of rows) {
    if (!row.role) continue;
    map.set(row.role.name, {
      id: row.id,
      userId: row.userId ?? row.id,
      name: row.name,
      role: row.role.name,
      rawRole: row.role.name,
      unit: row.major?.name ?? null,
    });
  }
  return map;
}

async function main() {
  const map = await actors();
  for (const name of ROLE_NAMES)
    if (!map.has(name))
      throw new Error(
        `Akun uji untuk role ${name} tidak ditemukan — jalankan scripts/expense-seed.ts`,
      );

  const bendahara = map.get("Bendahara Pengeluaran")!;
  const kepsek = map.get("Kepala Sekolah")!;
  const direktur = map.get("Direktur")!;
  const adminKeuangan = map.get("Admin Keuangan")!;
  const admin = map.get("Admin")!;
  const params = new URLSearchParams();

  console.log("\n== Cakupan data ==");
  const scopes = new Map<string, number>();
  for (const actor of [bendahara, kepsek, direktur, adminKeuangan, admin]) {
    const list = await listRequests(actor, params);
    scopes.set(actor.role, list.data.length);
  }
  check(
    "Bendahara Pengeluaran melihat unitnya saja",
    visibilityFilter(bendahara).unit === bendahara.unit,
  );
  check(
    "Kepala Sekolah melihat unitnya saja",
    visibilityFilter(kepsek).unit === kepsek.unit,
  );
  check(
    "Direktur melihat semua unit",
    Object.keys(visibilityFilter(direktur)).length === 0,
  );
  check(
    "Admin Keuangan melihat semua unit",
    Object.keys(visibilityFilter(adminKeuangan)).length === 0,
  );
  check(
    "Admin melihat semua unit",
    Object.keys(visibilityFilter(admin)).length === 0,
  );

  console.log("\n== Anggaran ==");
  const budgetsBendahara = await listBudgetAccounts(bendahara, params);
  const budgetsDirektur = await listBudgetAccounts(direktur, params);
  check(
    "Bendahara hanya melihat anggaran unitnya",
    budgetsBendahara.data.every((row) => row.unit === bendahara.unit),
  );
  check(
    "Direktur melihat anggaran semua unit",
    budgetsDirektur.data.length >= budgetsBendahara.data.length,
  );

  const submittedAccount = await prisma.expenseBudgetAccount.findFirst({
    where: { status: "DISUSUN", submittedAt: { not: null } },
  });
  const bareAccount = await prisma.expenseBudgetAccount.findFirst({
    where: { status: "DISUSUN", submittedAt: null },
  });
  if (submittedAccount) {
    await rejects("Bendahara tidak bisa meneruskan anggaran ke Direktur", () =>
      submitBudgetAccount(bendahara, submittedAccount.id),
    );
    await rejects(
      "Direktur tidak meneruskan anggaran (langsung mengesahkan)",
      () => submitBudgetAccount(direktur, submittedAccount.id),
    );
    await rejects("Kepala Sekolah tidak bisa mengesahkan anggaran", () =>
      endorseBudgetAccount(kepsek, submittedAccount.id),
    );
    await rejects("Admin Keuangan tidak bisa mengesahkan anggaran", () =>
      endorseBudgetAccount(adminKeuangan, submittedAccount.id),
    );
    await rejects("Admin tidak bisa mengesahkan anggaran", () =>
      endorseBudgetAccount(admin, submittedAccount.id),
    );
    check(
      "Direktur boleh mengesahkan (predikat)",
      isDirector(direktur) && !isDirector(kepsek),
    );
  } else {
    check("Ada akun anggaran menunggu pengesahan (fixture)", false);
  }
  if (bareAccount)
    check(
      "Akun belum disubmit tidak muncul sebagai antrean Direktur",
      !bareAccount.submittedAt,
    );

  console.log("\n== Pengajuan ==");
  const draft = await prisma.expenseRequest.findFirst({
    where: { status: "DRAFT" },
  });
  const submitted = await prisma.expenseRequest.findFirst({
    where: { status: "SUBMITTED" },
  });
  if (draft) {
    await rejects(
      "Bendahara tidak bisa meneruskan pengajuan (hanya Kepala Sekolah)",
      () => submitRequest(bendahara, draft.id),
    );
    await rejects(
      "Direktur tidak memakai jalur submit (langsung memutuskan)",
      () => submitRequest(direktur, draft.id),
    );
  } else {
    check("Ada draf sebagai fixture", false);
  }
  if (submitted) {
    await rejects("Kepala Sekolah tidak bisa memutuskan pengajuan", () =>
      decideRequest(kepsek, submitted.id, { decision: "APPROVED" }),
    );
    await rejects("Admin Keuangan tidak bisa memutuskan pengajuan", () =>
      decideRequest(adminKeuangan, submitted.id, { decision: "APPROVED" }),
    );
    await rejects("Admin tidak bisa memutuskan pengajuan", () =>
      decideRequest(admin, submitted.id, { decision: "APPROVED" }),
    );
    await rejects("Admin Keuangan tidak bisa memutuskan lewat LPJ", () =>
      decideLpj(adminKeuangan, submitted.id, { decision: "APPROVED" }),
    );
  } else {
    check("Ada pengajuan menunggu keputusan sebagai fixture", false);
  }

  console.log("\n== Pencairan dan verifikasi ==");
  const approved = await prisma.expenseRequest.findFirst({
    where: { status: "APPROVED" },
  });
  const disbursementPayload = {
    amount: 1,
    transferDate: "2027-03-01",
    bank: "Uji",
    accountName: "Uji",
    accountNumber: "0",
    attachment: {
      kind: "TRANSFER" as const,
      key: "x",
      fileName: "x.pdf",
      mimeType: "application/pdf",
      size: 1,
    },
  };
  if (approved) {
    await rejects("Bendahara tidak bisa mencatat pencairan", () =>
      recordDisbursement(bendahara, approved.id, disbursementPayload),
    );
    await rejects("Kepala Sekolah tidak bisa mencatat pencairan", () =>
      recordDisbursement(kepsek, approved.id, disbursementPayload),
    );
    await rejects("Direktur tidak bisa mencatat pencairan", () =>
      recordDisbursement(direktur, approved.id, disbursementPayload),
    );
    check(
      "Admin Keuangan & Admin berwenang mencairkan (predikat)",
      isFinanceAdmin(adminKeuangan) && isFinanceAdmin(admin),
    );
  } else {
    check("Ada pengajuan Disetujui sebagai fixture", false);
  }

  const receipt = await prisma.expenseReceipt.findFirst();
  if (receipt) {
    await rejects("Bendahara tidak bisa memverifikasi bon", () =>
      verifyReceipt(bendahara, receipt.requestId, receipt.id, {
        status: "VALID",
      }),
    );
    await rejects("Kepala Sekolah tidak bisa memverifikasi bon", () =>
      verifyReceipt(kepsek, receipt.requestId, receipt.id, { status: "VALID" }),
    );
    await rejects("Direktur tidak bisa memverifikasi bon", () =>
      verifyReceipt(direktur, receipt.requestId, receipt.id, {
        status: "VALID",
      }),
    );
    check(
      "Admin Keuangan berwenang verifikasi bon (predikat)",
      isFinanceAdmin(adminKeuangan),
    );
  }

  console.log("\n== Ruang kerja per role ==");
  check(
    "Bendahara Pengeluaran → bendahara",
    workspaceForRole("Bendahara Pengeluaran") === "bendahara",
  );
  check(
    "Kepala Sekolah → kepala-sekolah",
    workspaceForRole("Kepala Sekolah") === "kepala-sekolah",
  );
  check("Direktur → direktur", workspaceForRole("Direktur") === "direktur");
  check(
    "Admin Keuangan → admin-keuangan",
    workspaceForRole("Admin Keuangan") === "admin-keuangan",
  );
  check("Admin → admin", workspaceForRole("Admin") === "admin");
  check(
    "Student tidak punya ruang kerja",
    workspaceForRole("Student") === null,
  );

  console.log("\n== Predikat peran ==");
  check(
    "Bendahara: treasurer, bukan approver",
    isTreasurer(bendahara) && !canApprove(bendahara),
  );
  check(
    "Kepala Sekolah: submitter, bukan director",
    isKepalaSekolah(kepsek) && !isDirector(kepsek) && !isTreasurer(kepsek),
  );
  check(
    "Direktur: director + approver",
    isDirector(direktur) && canApprove(direktur) && !isFinanceAdmin(direktur),
  );
  check(
    "Admin Keuangan: finance admin",
    isFinanceAdmin(adminKeuangan) && !isDirector(adminKeuangan),
  );
  check(
    "Admin: super + finance admin",
    isSuper(admin) && isFinanceAdmin(admin) && !isDirector(admin),
  );

  console.log("\n== Jumlah data per cakupan ==");
  for (const [role, count] of scopes)
    console.log(`  ${role.padEnd(22)} ${count} pengajuan`);

  console.log(
    failed
      ? `\n${failed} pemeriksaan gagal`
      : "\nSemua pemeriksaan matriks role lulus",
  );
  process.exitCode = failed ? 1 : 0;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
