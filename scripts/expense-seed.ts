/**
 * Seed akun & data uji PRD-Expense untuk visualisasi.
 * Idempoten: aman dijalankan ulang. Data TIDAK dihapus.
 *
 *   bun run scripts/expense-seed.ts
 */
import { randomUUID } from "crypto";
import { auth } from "../lib/auth/auth";
import { prisma } from "../lib/db/prisma";
import { storeUpload } from "../lib/expense/storage";
import type { ExpenseActor } from "../lib/expense/access";
import {
  createBudgetAccount,
  endorseBudgetAccount,
  submitBudgetAccount,
} from "../lib/expense/budgets";
import {
  addReceipt,
  addSettlement,
  createRequest,
  decideRequest,
  decideLpj,
  recordDisbursement,
  saveLpj,
  submitRequest,
} from "../lib/expense/service";

const PASSWORD = "Rahmaniyah#2026";
const UNIT = "SDIT Rahmaniyah";
const YEAR = "2026/2027";

const ACCOUNTS = [
  {
    email: "keuangan.bendahara@rahmaniyah.com",
    name: "Bendahara Pengeluaran (Uji)",
    role: "Bendahara Pengeluaran",
    unit: UNIT,
  },
  {
    email: "keuangan.kepsek@rahmaniyah.com",
    name: "Kepala Sekolah (Uji)",
    role: "Kepala Sekolah",
    unit: UNIT,
  },
  {
    email: "keuangan.direktur@rahmaniyah.com",
    name: "Direktur (Uji)",
    role: "Direktur",
    unit: null,
  },
  {
    email: "keuangan.admin.keuangan@rahmaniyah.com",
    name: "Admin Keuangan (Uji)",
    role: "Admin Keuangan",
    unit: null,
  },
  {
    email: "keuangan.admin.sistem@rahmaniyah.com",
    name: "Admin Sistem (Uji)",
    role: "Admin",
    unit: null,
  },
  {
    email: "keuangan.bendahara.pemasukan@rahmaniyah.com",
    name: "Bendahara Pemasukan (Uji)",
    role: "Bendahara Pemasukan",
    unit: UNIT,
  },
];

async function ensureUser(entry: (typeof ACCOUNTS)[number]) {
  let authUser = await prisma.user.findUnique({
    where: { email: entry.email },
  });
  if (!authUser) {
    const result = await auth.api.signUpEmail({
      body: { email: entry.email, password: PASSWORD, name: entry.name },
    });
    authUser = await prisma.user.findUniqueOrThrow({
      where: { email: result.user.email },
    });
  }

  const role = await prisma.role.findFirstOrThrow({
    where: { name: entry.role },
  });
  const major = entry.unit
    ? await prisma.major.findFirst({ where: { name: entry.unit } })
    : null;

  const userData = await prisma.userData.upsert({
    where: { userId: authUser.id },
    create: {
      userId: authUser.id,
      name: entry.name,
      email: entry.email,
      roleId: role.id,
      majorId: major?.id ?? null,
    },
    update: { name: entry.name, roleId: role.id, majorId: major?.id ?? null },
  });
  return userData;
}

const actorOf = (
  user: { id: string; userId: string | null; name: string },
  role: string,
  unit: string | null,
): ExpenseActor => ({
  id: user.id,
  userId: user.userId ?? user.id,
  name: user.name,
  role,
  rawRole: role,
  unit,
});

async function makeAttachment(kind: "png" | "pdf") {
  const bytes =
    kind === "png"
      ? Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
          "base64",
        )
      : Buffer.from(
          "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
        );
  const file = new File(
    [bytes],
    kind === "png" ? "nota-demo.png" : "bukti-transfer-demo.pdf",
    {
      type: kind === "png" ? "image/png" : "application/pdf",
    },
  );
  return storeUpload(file);
}

async function accountId(
  creator: ExpenseActor,
  submitter: ExpenseActor,
  endorser: ExpenseActor,
  name: string,
  amount: number,
  opts: { submitted: boolean; endorsed: boolean },
) {
  let account = await prisma.expenseBudgetAccount.findFirst({
    where: { name, unit: UNIT, academicYear: YEAR },
  });
  if (!account) {
    await createBudgetAccount(creator, {
      name,
      category: "Operations",
      unit: UNIT,
      academicYear: YEAR,
      amount,
      description: `Data demo ${YEAR}`,
    });
    account = await prisma.expenseBudgetAccount.findFirstOrThrow({
      where: { name, unit: UNIT, academicYear: YEAR },
    });
  }
  if (opts.submitted && !account.submittedAt && account.status === "DISUSUN") {
    await submitBudgetAccount(submitter, account.id);
    account = await prisma.expenseBudgetAccount.findUniqueOrThrow({
      where: { id: account.id },
    });
  }
  if (opts.endorsed && account.status === "DISUSUN" && account.submittedAt) {
    await endorseBudgetAccount(endorser, account.id);
  }
  return account.id;
}

async function ensureRequest(
  actor: ExpenseActor,
  accountIdValue: string,
  label: string,
  amount: number,
  neededDate: string,
) {
  const purpose = `Demo visualisasi: ${label}`;
  const existing = await prisma.expenseRequest.findFirst({
    where: { unit: UNIT, purpose },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing.id;
  const created = await createRequest(actor, {
    budgetAccountId: accountIdValue,
    neededDate,
    purpose,
    items: [{ name: "Rincian demo", qty: 1, unitPrice: amount }],
    attachments: [{ kind: "QUOTATION", ...(await makeAttachment("pdf")) }],
  });
  return created.id;
}

/** Rapikan duplikat sisa percobaan seed sebelumnya: simpan satu per skenario, buang yang belum punya aktivitas dana. */
async function cleanupPartialDrafts() {
  const rows = await prisma.expenseRequest.findMany({
    where: { unit: UNIT, purpose: { startsWith: "Demo visualisasi:" } },
    include: {
      _count: {
        select: { receipts: true, disbursements: true, settlements: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  const byPurpose = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.purpose ?? row.id;
    byPurpose.set(key, [...(byPurpose.get(key) ?? []), row]);
  }
  for (const group of byPurpose.values()) {
    if (group.length <= 1) continue;
    const activity = (row: (typeof rows)[number]) =>
      row._count.receipts + row._count.disbursements + row._count.settlements;
    const keep = group.reduce(
      (best, row) => (activity(row) > activity(best) ? row : best),
      group[0],
    );
    for (const row of group) {
      if (row.id !== keep.id && activity(row) === 0)
        await prisma.expenseRequest.delete({ where: { id: row.id } });
    }
  }
}

interface SeedUser {
  id: string;
  userId: string | null;
  name: string;
}

type SeedReceipt = {
  date: string;
  description: string;
  category: string;
  amount: number;
  vendor?: string;
};

/** Mendorong pengajuan ke status target secara idempoten (data lama tidak dihapus). */
type SeedActors = {
  bendahara: ExpenseActor;
  kepsek: ExpenseActor;
  direktur: ExpenseActor;
  adminKeuangan: ExpenseActor;
};

async function advance(
  actors: SeedActors,
  id: string,
  opts: {
    disburse?: { amount: number; transferDate: string };
    approve?: boolean;
    receipts?: SeedReceipt[];
    change?: number;
    lpj?: boolean;
    complete?: boolean;
  },
) {
  const load = () =>
    prisma.expenseRequest.findUniqueOrThrow({
      where: { id },
      include: {
        receipts: true,
        settlements: true,
        lpj: true,
        disbursements: true,
      },
    });
  let request = await load();
  if (request.status === "DRAFT") {
    await submitRequest(actors.kepsek, id);
    request = await load();
  }
  const needsApproval = Boolean(
    opts.approve || opts.disburse || opts.lpj || opts.complete,
  );
  if (request.status === "SUBMITTED" && needsApproval) {
    await decideRequest(actors.direktur, id, { decision: "APPROVED" });
    request = await load();
  }
  if (request.status === "APPROVED" && opts.disburse) {
    await recordDisbursement(actors.adminKeuangan, id, {
      amount: opts.disburse.amount,
      transferDate: opts.disburse.transferDate,
      bank: "Bank Syariah Indonesia",
      accountName: "SDIT Rahmaniyah",
      accountNumber: "7123456789",
      attachment: { kind: "TRANSFER", ...(await makeAttachment("pdf")) },
    });
    request = await load();
  }
  if (
    ["DISBURSED", "IN_USE", "LPJ_REVISION"].includes(request.status) &&
    request.receipts.length === 0
  ) {
    for (const receipt of opts.receipts ?? []) {
      await addReceipt(actors.bendahara, id, {
        ...receipt,
        attachment: { kind: "RECEIPT", ...(await makeAttachment("png")) },
      });
    }
    request = await load();
  }
  if (opts.change && request.settlements.length === 0) {
    await addSettlement(actors.bendahara, id, {
      type: "RETURN_CHANGE",
      amount: opts.change,
      date: "2027-02-08",
      method: "Transfer",
      attachment: { kind: "RETURN", ...(await makeAttachment("pdf")) },
    });
    request = await load();
  }
  if (
    opts.lpj &&
    !request.lpj?.submittedAt &&
    ["DISBURSED", "IN_USE"].includes(request.status)
  ) {
    await saveLpj(actors.bendahara, id, {
      totalChange: opts.change ?? 0,
      checklist: [],
      note: "Sisa dana disetor",
      submit: true,
    });
    request = await load();
  }
  if (opts.complete && request.status === "LPJ_SUBMITTED") {
    await decideLpj(actors.adminKeuangan, id, { decision: "APPROVED" });
  }
}

async function main() {
  const users = new Map<string, SeedUser>();
  for (const entry of ACCOUNTS) {
    const user = await ensureUser(entry);
    users.set(entry.role, user);
    console.log(`akun ${entry.email} → ${entry.role}`);
  }

  const bendahara = actorOf(
    users.get("Bendahara Pengeluaran")!,
    "Bendahara Pengeluaran",
    UNIT,
  );
  const kepsek = actorOf(users.get("Kepala Sekolah")!, "Kepala Sekolah", UNIT);
  const direktur = actorOf(users.get("Direktur")!, "Direktur", null);
  const adminKeuangan = actorOf(
    users.get("Admin Keuangan")!,
    "Admin Keuangan",
    null,
  );
  const actors: SeedActors = { bendahara, kepsek, direktur, adminKeuangan };

  await prisma.expenseUnitCap.upsert({
    where: { unit_academicYear: { unit: UNIT, academicYear: YEAR } },
    create: {
      unit: UNIT,
      academicYear: YEAR,
      amount: 50_000_000,
      updatedById: direktur.id,
    },
    update: { amount: 50_000_000, updatedById: direktur.id },
  });

  const opAccount = await accountId(
    bendahara,
    kepsek,
    direktur,
    "Operasional harian SDIT",
    12_000_000,
    { submitted: true, endorsed: true },
  );
  const maintenance = await accountId(
    bendahara,
    kepsek,
    direktur,
    "Perawatan gedung",
    8_000_000,
    { submitted: true, endorsed: true },
  );
  await accountId(
    bendahara,
    kepsek,
    direktur,
    "Kegiatan semester genap",
    6_000_000,
    { submitted: true, endorsed: false },
  );
  await accountId(
    bendahara,
    kepsek,
    direktur,
    "Pengadaan alat tulis",
    4_000_000,
    { submitted: false, endorsed: false },
  );

  await cleanupPartialDrafts();

  // 1. Draf (kembalikan bila pernah tidak sengaja diteruskan saat pengujian)
  const draftId = await ensureRequest(
    bendahara,
    opAccount,
    "[Demo] Draf kebutuhan kebersihan",
    750_000,
    "2027-01-15",
  );
  const draftRow = await prisma.expenseRequest.findUniqueOrThrow({
    where: { id: draftId },
    include: {
      _count: {
        select: { approvals: true, receipts: true, disbursements: true },
      },
    },
  });
  const draftIdle =
    draftRow._count.approvals +
      draftRow._count.receipts +
      draftRow._count.disbursements ===
    0;
  if (draftRow.status === "SUBMITTED" && draftIdle) {
    await prisma.expenseRequest.update({
      where: { id: draftId },
      data: {
        status: "DRAFT",
        submittedById: null,
        submittedByName: null,
        submittedAt: null,
      },
    });
  }

  // 2. Menunggu keputusan Direktur
  const submittedId = await ensureRequest(
    bendahara,
    opAccount,
    "[Demo] Servis AC ruang guru (menunggu keputusan)",
    2_000_000,
    "2027-01-20",
  );
  await advance(actors, submittedId, {});

  // 3. Disetujui, menunggu pencairan
  const approvedId = await ensureRequest(
    bendahara,
    maintenance,
    "[Demo] Cat ulang koridor",
    2_500_000,
    "2027-01-25",
  );
  await advance(actors, approvedId, { approve: true });

  // 4. Pelaksanaan: dana cair + bon tercatat
  const disbursedId = await ensureRequest(
    bendahara,
    opAccount,
    "[Demo] Konsumsi rapat wali murid",
    3_000_000,
    "2027-02-05",
  );
  await advance(actors, disbursedId, {
    disburse: { amount: 3_000_000, transferDate: "2027-02-01" },
    receipts: [
      {
        date: "2027-02-02",
        description: "Katering 50 porsi",
        category: "Events",
        amount: 1_200_000,
        vendor: "Dapur Bu Siti",
      },
      {
        date: "2027-02-02",
        description: "Sewa kursi dan tenda",
        category: "Events",
        amount: 900_000,
        vendor: "CV Tenda Jaya",
      },
    ],
  });

  // 5. LPJ diajukan, menunggu verifikasi Admin Keuangan
  const lpjId = await ensureRequest(
    bendahara,
    maintenance,
    "[Demo] Perbaikan atap kelas 4",
    4_000_000,
    "2027-02-10",
  );
  await advance(actors, lpjId, {
    disburse: { amount: 4_000_000, transferDate: "2027-02-06" },
    receipts: [
      {
        date: "2027-02-07",
        description: "Material genteng",
        category: "Maintenance",
        amount: 2_400_000,
        vendor: "Toko Bangunan Amanah",
      },
      {
        date: "2027-02-07",
        description: "Upah tukang",
        category: "Maintenance",
        amount: 1_000_000,
        vendor: "Pak Joko",
      },
    ],
    change: 600_000,
    lpj: true,
  });

  // 6. Selesai
  const completedId = await ensureRequest(
    bendahara,
    opAccount,
    "[Demo] ATK semester ganjil",
    1_500_000,
    "2026-12-20",
  );
  await advance(actors, completedId, {
    disburse: { amount: 1_500_000, transferDate: "2026-12-15" },
    receipts: [
      {
        date: "2026-12-16",
        description: "Pembelian ATK",
        category: "Office Supplies",
        amount: 1_450_000,
        vendor: "Toko Sinar Jaya",
      },
    ],
    change: 50_000,
    lpj: true,
    complete: true,
  });

  console.log("\nSelesai. Akun (password sama):", PASSWORD);
  for (const entry of ACCOUNTS)
    console.log(`- ${entry.role.padEnd(22)} ${entry.email}`);
  console.log("\nData demo ada di unit", UNIT, "tahun ajaran", YEAR);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
