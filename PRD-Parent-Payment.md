# PRD — Portal Pembayaran Orang Tua (Simulasi Gateway + Verifikasi Bendahara)

**Yayasan Pendidikan Rahmaniyah** · Dikembangkan oleh PT Santosa Tech Indonesia
**Versi:** 1.0 (Draf untuk review) · **Tanggal:** 23 Desember 2026
**Status:** draf, belum diimplementasikan

---

## 1. Ringkasan dan Tujuan

**Masalah.** Orang tua belum punya kanal resmi untuk melihat tagihan anak dan membayarnya. Tagihan dan bukti transfer masih berpindah lewat chat, sehingga status pembayaran tidak jelas dan bendahara harus mencocokkan manual tanpa jejak.

**Solusi.** Akun **Parent** yang dikelola Bendahara Pemasukan, berisi anak-anak yang tertaut (`studentIds`). Orang tua melihat tagihan belum lunas per anak, memilih tagihan, menjalani alur pembayaran **simulasi Midtrans** (Zustand, tanpa uang nyata), mentransfer manual ke rekening sekolah, lalu mengunggah bukti ke file server. Bendahara memeriksa mutasi rekening dan **menyetujui**; baru saat itulah sistem membuat `Payment` resmi, menandai `PaymentItems` lunas, dan menerbitkan kwitansi.

**Prinsip utama.**

1. Simulasi gateway **(Zustand) tidak pernah dianggap pembayaran sah**. Sumber kebenaran adalah persetujuan Bendahara setelah rekonsiliasi rekening.
2. Total tagihan selalu dihitung server dari `PaymentItems`; nominal kiriman client diabaikan.
3. Persetujuan Bendahara berjalan dalam satu transaksi DB: buat `Payment` + tandai item lunas + tutup request.

### Tujuan terukur

- 100% pembayaran orang tua membuat record `Payment` lewat persetujuan Bendahara (tidak ada auto-paid dari simulasi).
- 100% request pembayaran memiliki bukti transfer di file server (JPG/PNG/PDF) sebelum bisa direview.
- Orang tua tidak bisa melihat/membayar tagihan anak lain (0 IDOR; enforced server-side).
- Bendahara bisa menemukan request `Menunggu Verifikasi` dalam ≤ 2 klik dari sidebar.

---

## 2. Ruang Lingkup

**Dalam lingkup (MVP):**

- Manajemen akun Parent oleh Bendahara Pemasukan: buat, ubah nama/email/HP, reset password, aktif/nonaktif, tautkan/lepas anak (multi-anak, multi-kelas/unit sesuai batas akses).
- Portal Parent: daftar anak, ringkasan tagihan, daftar tagihan belum lunas & riwayat, detail tagihan.
- Alur bayar simulasi Midtrans dengan **Zustand** (pilih item → buat order simulasi → status `pending` → simpan bukti transfer → status `menunggu verifikasi`).
- Upload bukti transfer ke file server (`NEXT_PUBLIC_FILESERVER_URL`), validasi tipe/ukuran/URL.
- Antrean verifikasi Bendahara Pemasukan: lihat detail request + bukti, setujui atau tolak dengan alasan.
- Persetujuan membuat `Payment` resmi, menandai `PaymentItems` lunas, membuat kwitansi, dan menautkan request ke payment.
- Monitoring status pembayaran + timeline untuk Parent.

**Di luar lingkup (MVP):**

- Midtrans nyata / pembayaran otomatis via bank/VA/QRIS (adapter simulasi disiapkan agar bisa ditukar nanti).
- Cicilan/partial payment per item (MVP: item dipilih dibayar penuh).
- Pengembalian dana/refund otomatis.
- Notifikasi WhatsApp/push (opsional fase 2; boleh memanfaatkan modul WA yang ada).
- Multi-approver atau approval berjenjang.

---

## 3. Role dan Hak Akses

| Role | Cakupan | Tanggung jawab |
| --- | --- | --- |
| **Bendahara Pemasukan** | Unit miliknya (`UserData.majorId`) | Kelola akun Parent untuk siswa di unitnya; verifikasi & setujui/tolak request pembayaran; menjadi pembuat `Payment` resmi |
| **Parent** | Hanya anak pada `UserData.studentIds` miliknya | Lihat tagihan anak, buat request bayar simulasi, upload bukti, pantau status |
| **Admin** | Semua unit | Lihat akun Parent & request (read-only pada modul pemasukan); **tidak** bisa membuat `Payment`/menambah tagihan sesuai aturan pemasukan saat ini |
| Siswa / role lain | — | Tidak diperluas pada fitur ini |

**Aturan akses wajib (server-side):**

- Parent hanya boleh membaca/menulis data untuk `studentId` yang ada di `studentIds` miliknya (dan akun aktif).
- Bendahara Pemasukan hanya boleh mengelola akun Parent dan request untuk siswa di unitnya; tidak boleh menautkan siswa unit lain. Jika email/HP sudah dipakai akun Parent lintas unit, bendahara hanya boleh menambah/menghapus tautan siswa unitnya sendiri.
- Approval hanya boleh dilakukan Bendahara Pemasukan unit siswa; Admin ditolak (`403`).
- Parent tidak bisa mengakses endpoint review/approve.

---

## 4. Konsep Alur (End-to-End)

```mermaid
flowchart LR
  A["Bendahara buat akun Parent<br/>+ tautkan anak"] --> B["Parent login"]
  B --> C["Lihat tagihan belum lunas anak"]
  C --> D["Pilih item & klik Bayar"]
  D --> E["Simulasi order gateway<br/>(Zustand: pending)"]
  E --> F["Transfer manual ke rekening sekolah<br/>+ upload bukti ke file server"]
  F --> G["Request: menunggu verifikasi"]
  G --> H{"Bendahara cek mutasi<br/>rekening"}
  H -- "dana masuk & sesuai" --> I["Approve: transaksi DB<br/>buat Payment + item lunas + kwitansi"]
  H -- "tidak sesuai / bukti salah" --> J["Tolak + alasan<br/>item dilepas, Parent bisa ajukan ulang"]
  I --> K["Parent lihat status Lunas<br/>+ kwitansi"]
  J --> F
```

### 4.1 Alur Bendahara — kelola akun Parent

1. Menu **Akun Orang Tua** (baru, sidebar Bendahara Pemasukan).
2. Buat akun: nama, email, password, no. HP, relasi (Ayah/Ibu/Wali).
   - Server membuat user Better Auth (email/password) lalu `UserData` dengan role `Parent`, `userId` tertaut, `studentIds` terisi.
3. Tautkan anak: pencarian siswa (nama/NISN/kelas) dibatasi unit bendahara; bisa lebih dari satu anak.
4. Aksi lain: edit profil/email, reset password (set password baru oleh bendahara), aktif/nonaktif akun, lepas tautan anak (hanya anak unitnya).
5. Tidak ada tampilan password tersimpan; reset hanya menerima password baru.

### 4.2 Alur Parent — monitoring & bayar

1. Menu **Tagihan & Pembayaran** (baru, sidebar Parent).
2. Pilih anak (jika >1); lihat ringkasan: total belum lunas, daftar tagihan (`PaymentItems.isPaid = false`) berisi nama item, jenis, bulan/tahun, nominal, subtotal.
3. Pilih satu/lebih item yang akan dibayar → total dihitung ulang di server.
4. Klik **Bayar**:
   - Zustand store membuat **order simulasi** (`SIM-...`) dengan status `pending` dan kanal simulasi (mis. VA/QR palsu, tampilan seperti Midtrans Snap);
   - UI menampilkan rekening tujuan sekolah (`AccountBank` sesuai unit siswa) dan nominal tepat;
   - **Tidak ada status `paid/lunas` di sisi ini.** Simulasi hanya meniru langkah gateway.
5. Parent transfer manual lalu unggah bukti transfer (JPG/PNG/PDF, maks 1 MB) ke file server.
6. Berhasil upload → request tersimpan di server dengan status `menunggu_verifikasi`; item yang direquest di-claim sementara (tidak bisa direquest item sama oleh transaksi lain selama request masih terbuka).
7. Parent memantau status di portal: `Menunggu Pembayaran` → `Menunggu Verifikasi` → `Disetujui` / `Ditolak (alasan)`.
8. Jika ditolak, item kembali bisa direquest ulang; Parent bisa buat request baru dengan bukti yang benar.

### 4.3 Alur Bendahara — rekonsiliasi & approve

1. Menu **Verifikasi Pembayaran** (badge jumlah request `menunggu_verifikasi`).
2. Lihat daftar request (filter unit, siswa, status, tanggal); buka detail: siswa, item, total, bank tujuan, bukti transfer (preview/gambar/link), order simulasi.
3. Cek mutasi rekening nyata:
   - **Setujui**: modal konfirmasi berisi ringkasan nominal & nomor rekening; sistem menjalankan transaksi atomik:
     - validasi ulang request masih `menunggu_verifikasi`, item belum lunas/terklaim request lain;
     - buat `Payment` status `paid` (`bendaharaId = actor`, `receiptNumber` unik dari server, `accountBankId`, `majorId` siswa, `amount` = total item, `paymentDate`, `transferDate`, `bankRef`, `notes`), relasi `paymentItems` = item request;
     - update `PaymentItems`: `isPaid = true`, `paymentId = payment.id`;
     - update request: `approved`, `paymentId`, `reviewedBy`, `reviewedAt`;
     - semua atau rollback.
   - **Tolak**: wajib alasan; status `rejected`, item claim dilepas.
4. Setelah approve, Parent melihat status **Lunas** dan bisa unduh kwitansi (PDF yang sudah ada).

---

## 5. Simulasi Gateway dengan Zustand

**Tujuan:** pengalaman mirip Midtrans Snap untuk demo/UX tanpa bergantung API key atau transaksi nyata.

**Aturan:**

- Zustand **hanya state UI/simulasi di client**. Server tidak mempercayai status Zustand.
- Status final pembayaran tetap dari aksi Bendahara (`approved`). Zustand tidak pernah memanggil endpoint approve.
- Store dapat dipersist ke `localStorage` (`persist` middleware) agar order simulasi bertahan saat refresh, dengan namespace user + student + request draft; wajib punya tombol **Batalkan simulasi**.
- Tidak menyimpan data sensitif (password, token nyata) di store.

**Store:** `useSimulatedPaymentStore` (`app/client/stores/simulatedPayment.ts`)

```ts
type SimStatus =
  | "idle"
  | "creating"
  | "pending"        // order simulasi dibuat, menunggu transfer
  | "proof_uploaded" // bukti tersimpan di server
  | "awaiting_review"// menunggu verifikasi bendahara
  | "paid"           // hanya dari status server setelah approve
  | "rejected"
  | "expired"
  | "cancelled";

interface SimulatedOrder {
  orderId: string;        // SIM-<timestamp/rand>; juga dikirim ke server sebagai referensi
  studentId: string;
  itemIds: string[];
  total: number;          // hanya tampilan; server tetap menghitung ulang
  bankAccountId: string;
  channel: "SIM_VA" | "SIM_QR" | "SIM_TRANSFER";
  status: SimStatus;
  expiresAt: string;
  createdAt: string;
}

interface SimulatedPaymentState {
  order: SimulatedOrder | null;
  createOrder(input): Promise<void>; // set creating -> pending + expiresAt
  setStatus(status: SimStatus): void;
  reset(): void;
}
```

**Pemetaan status (mirip Midtrans):**

| Simulasi | Midtrans analog | Efek nyata |
| --- | --- | --- |
| `pending` | `pending` | Request belum sah, belum ada Payment |
| `expired` | `expire` | Order simulasi kedaluwarsa; item claim dilepas |
| `proof_uploaded` | — (ekstensi manual) | Request server → `menunggu_verifikasi` |
| `paid` | `settlement` | **Hanya** terjadi setelah Bendahara approve |
| `rejected` | `deny/cancel` | Request ditolak, item kembali tersedia |

**Path penggantian ke gateway nyata (fase lanjutan):** pertahankan interface `PaymentGatewayAdapter` di server; implementasi simulasi client bisa diganti Midtrans Snap (`app/(backend)/api/midtrans` yang sudah ada) tanpa mengubah alur proof + approve bendahara.

---

## 6. Data Model (Usulan Prisma)

Model baru (nama tidak bentrok dengan `PaymentSubmission` yang sudah dipakai upload massal):

```prisma
model ParentPaymentRequest {
  id               String                        @id @default(cuid())
  parentId         String                        // UserData.id role Parent
  studentId        String
  majorId          String
  accountBankId    String
  simulatedOrderId String?                       @unique
  channel          String                        @default("SIM_TRANSFER")
  totalAmount      Decimal
  status           String                        @default("awaiting_payment")
  // awaiting_payment | awaiting_verification | approved | rejected | expired | cancelled
  bankRef          String?
  notes            String?
  submittedAt      DateTime?
  reviewedBy       String?
  reviewedAt       DateTime?
  reviewNotes      String?                       // alasan tolak / catatan verifikasi
  paymentId        String?                       @unique
  createdAt        DateTime                      @default(now())
  updatedAt        DateTime                      @updatedAt

  parent           UserData                      @relation("ParentPaymentRequestParent", fields: [parentId], references: [id])
  student          UserData                      @relation("ParentPaymentRequestStudent", fields: [studentId], references: [id])
  accountBank      AccountBank                   @relation(fields: [accountBankId], references: [id])
  major            Major                         @relation(fields: [majorId], references: [id])
  payment          Payment?                      @relation(fields: [paymentId], references: [id])
  reviewer         UserData?                     @relation("ParentPaymentRequestReviewer", fields: [reviewedBy], references: [id])
  items            ParentPaymentRequestItem[]
  proofs           ParentPaymentRequestProof[]

  @@index([parentId])
  @@index([studentId])
  @@index([majorId])
  @@index([status])
  @@index([createdAt])
}

model ParentPaymentRequestItem {
  id             String               @id @default(cuid())
  requestId      String
  paymentItemId  String
  amountSnapshot Decimal
  request        ParentPaymentRequest  @relation(fields: [requestId], references: [id], onDelete: Cascade)
  paymentItem    PaymentItems         @relation(fields: [paymentItemId], references: [id])

  @@unique([requestId, paymentItemId])
  @@index([paymentItemId])
}

model ParentPaymentRequestProof {
  id          String               @id @default(cuid())
  requestId   String
  fileUrl     String               // URL dari file server (allowlist origin)
  fileName    String
  mimeType    String
  size        Int
  createdAt   DateTime             @default(now())
  request     ParentPaymentRequest @relation(fields: [requestId], references: [id], onDelete: Cascade)

  @@index([requestId])
}
```

**Aturan integritas:**

- Satu `PaymentItems` tidak boleh berada di dua request berstatus terbuka (`awaiting_payment`, `awaiting_verification`). Dicek di transaksi + sebaiknya partial unique index/constraint.
- `totalAmount` dihitung server dari `PaymentItems.subtotal`; request dengan total ≤ 0 ditolak (kecuali kebijakan diskon disepakati — lihat Pertanyaan Terbuka).
- File bukti wajib berekstensi/mime JPG, PNG, atau PDF; ukuran ≤ 1 MB; URL harus dari origin file server (reuse pola `lib/expense/storage.ts`; angkat helper bersama ke `lib/storage/fileserver.ts`).
- Request `approved` immutable; `paymentId` unik.
- `Payment.createdBy` (bendaharaId) = bendahara yang approve; `Payment.receiptNumber` dibuat server (format mengikuti existing, mis. `KWT-...`).

---

## 7. API (Usulan Route)

Semua route wajib sesi login + guard role; error memakai pola `{ success: false, error, message }` yang ada.

### Parent

| Method & Path | Fungsi |
| --- | --- |
| `GET /api/parent/children` | Anak milik parent + ringkasan tagihan |
| `GET /api/parent/children/[studentId]/bills` | Daftar `PaymentItems` belum lunas siswa (validasi `studentIds`) |
| `GET /api/parent/payment-requests` | Riwayat request milik parent |
| `GET /api/parent/payment-requests/[id]` | Detail + timeline + bukti |
| `POST /api/parent/payment-requests` | Body: `studentId`, `paymentItemIds[]`, `accountBankId`, `channel`, `simulatedOrderId`. Server hitung total, validasi item, klaim item, status `awaiting_payment` |
| `POST /api/parent/payment-requests/[id]/proof` | Multipart `file` → file server → simpan metadata, status `awaiting_verification` (request harus milik parent, status `awaiting_payment`) |
| `POST /api/parent/payment-requests/[id]/cancel` | Batalkan request `awaiting_payment`, lepas claim |

### Bendahara Pemasukan

| Method & Path | Fungsi |
| --- | --- |
| `GET /api/income/parent-accounts` | List akun Parent + jumlah anak; scope unit |
| `POST /api/income/parent-accounts` | Buat Better Auth user + `UserData` role Parent + `studentIds` |
| `PUT /api/income/parent-accounts/[id]` | Ubah nama/email/HP/relasi/status + `studentIds` (hanya siswa unitnya) |
| `POST /api/income/parent-accounts/[id]/reset-password` | Set password baru |
| `GET /api/income/payment-requests` | Antrean verifikasi + filter (status, unit, siswa, tanggal) |
| `GET /api/income/payment-requests/[id]` | Detail request + proof |
| `POST /api/income/payment-requests/[id]/approve` | Transaksi atomik: buat `Payment` + set item lunas + `approved` |
| `POST /api/income/payment-requests/[id]/reject` | Body `reason`; status `rejected`, lepas claim |

### Aturan server penting

- `POST /api/parent/payment-requests`: validasi `studentIds` parent; item milik siswa; `isPaid = false`; item belum diklaim request terbuka; `accountBank.majorId === student.majorId`; total dihitung ulang.
- `POST .../approve`: idempotensi (request sudah `approved` → `409`); validasi ulang status semua item; bendahara hanya unit request; nomor kwitansi unik.
- Upload: siapkan `lib/storage/fileserver.ts` (adaptasi `lib/expense/storage.ts`) agar tidak duplikasi kode.

---

## 8. UI / Halaman

### Parent (sidebar Parent)

- `/dashboard/parent/payment` — **Tagihan & Pembayaran**
  - pemilih anak (dropdown/card), ringkasan total belum lunas,
  - tabel/kartu tagihan belum lunas dengan checkbox pilih item + tombol **Bayar**,
  - riwayat request & status (badge warna: kuning menunggu, biru verifikasi, hijau lunas, merah ditolak),
  - dialog simulasi Midtrans (Zustand): instruksi transfer, rekening tujuan, countdown `expiresAt`, tombol upload bukti, state loading/error, tombol batalkan,
  - detail status + tautan kwitansi setelah lunas.

### Bendahara Pemasukan

- `/dashboard/bendahara/parent-accounts` — **Akun Orang Tua** (list, buat/edit, reset password, aktif/nonaktif, pilih anak via combobox multi-select).
- `/dashboard/bendahara/payment-verification` — **Verifikasi Pembayaran** (antrean, detail, preview bukti, tombol Setujui/Tolak; badge jumlah menunggu verifikasi di sidebar).

### State & cache

- Data server via TanStack Query (pola hooks `app/(hooks)/hooks/...`).
- Zustand hanya store simulasi order + persist localStorage.
- Setelah approve/reject, invalidasi query request Parent & daftar tagihan; setelah approve juga invalidasi `payments`, `payments-by-date`, `paymentItems`, `unpaid-students` (pola invalidasi yang sudah diperbaiki).

---

## 9. Requirement Fungsional

| ID | Requirement | Prioritas |
| --- | --- | --- |
| FR-01 | Bendahara Pemasukan dapat membuat akun Parent (email + password) dan menautkan ≥1 siswa unitnya | Wajib |
| FR-02 | Bendahara dapat mengubah data akun, reset password, aktif/nonaktif, serta lepas tautan anak unitnya | Wajib |
| FR-03 | Parent dapat melihat daftar anak dan tagihan belum lunas tiap anak | Wajib |
| FR-04 | Parent dapat memilih ≥1 item tagihan lalu membuat order simulasi via Zustand (status pending, ada expiry) | Wajib |
| FR-05 | Parent dapat mengunggah bukti transfer ke file server; server memvalidasi tipe/ukuran/origin URL | Wajib |
| FR-06 | Request berstatus `menunggu_verifikasi` muncul di antrean Bendahara dengan badge | Wajib |
| FR-07 | Bendahara dapat melihat bukti + detail request dan memilih Setujui atau Tolak (alasan wajib) | Wajib |
| FR-08 | Approve membuat `Payment` resmi (`paid`), menandai item lunas, menyimpan kwitansi, dan menautkan request | Wajib |
| FR-09 | Tolak melepas item claim; Parent dapat membuat request baru untuk item yang sama | Wajib |
| FR-10 | Parent hanya dapat mengakses data anaknya sendiri; bendahara hanya unitnya | Wajib |
| FR-11 | Simulasi gateway tidak pernah mengubah status bayar tanpa approve Bendahara | Wajib |
| FR-12 | Notifikasi WhatsApp ke parent/bendahara saat status berubah | Opsional fase 2 |
| FR-13 | Export/laporan request pembayaran (Excel/PDF) | Opsional fase 2 |

---

## 10. Requirement Non-Fungsional

- **Keamanan:** otorisasi per-object di semua route; validasi `studentIds` dan unit; upload allowlist + batas ukuran; tidak ada IDOR; audit trail reviewer/waktu/alasan; password tidak pernah dikembalikan API.
- **Konsistensi:** approve/claim dalam transaksi Prisma; constraint unik mencegah double payment; request terbuka mengunci item.
- **Performa:** daftar tagihan pakai index `studentId` + `isPaid` yang sudah ada; antrean bendahara pakai index `status`, `majorId`, `createdAt`; gambar bukti dimuat lazy.
- **Reliabilitas file:** file server gagal → request tetap `awaiting_payment`, tidak ada data setengah jadi; error ditampilkan jelas.
- **Aksesibilitas/mobile:** halaman Parent responsive (mayoritas HP); dialog simulasi dapat dibaca tanpa zoom; tombol minimal 44px.
- **Konsistensi istilah:** status UI Indonesia (`Menunggu Pembayaran`, `Menunggu Verifikasi`, `Disetujui`, `Ditolak`, `Kedaluwarsa`), kode status Inggris di DB.

---

## 11. Kriteria Penerimaan (Acceptance Criteria)

- [ ] Bendahara Pemasukan membuat akun Parent dengan email/password dan menautkan 2 siswa unitnya; akun bisa login.
- [ ] Bendahara unit lain tidak bisa menautkan siswa di luar unitnya (403).
- [ ] Parent melihat hanya tagihan 2 anak tersebut; membuka tagihan anak orang lain → 403/404.
- [ ] Parent memilih 2 item → total tampil = jumlah subtotal; server menolak total jika dimanipulasi.
- [ ] Klik Bayar menampilkan order simulasi `pending`; refresh tetap mempertahankan store sampai dibatalkan/expired; status belum lunas di DB.
- [ ] Upload bukti → request `menunggu_verifikasi`, badge bendahara bertambah, item terkunci dari request lain.
- [ ] Bendahara Setujui → dalam satu transaksi: `Payment` baru `paid`, 2 `PaymentItems.isPaid = true` + `paymentId`, request `approved` + `paymentId`; Parent melihat status Lunas + kwitansi.
- [ ] Approve kedua pada request yang sama ditolak (`409`), tidak membuat Payment ganda.
- [ ] Bendahara Tolak dengan alasan → request `rejected`, item kembali belum lunas dan bisa direquest ulang; alasan terlihat oleh Parent.
- [ ] Upload file >1 MB atau tipe tidak diizinkan ditolak tanpa menyimpan URL.
- [ ] Admin tidak dapat approve/menambah Payment (read-only modul pemasukan tetap berlaku).
- [ ] Guest/Parent tidak dapat memanggil endpoint bendahara (401/403).

---

## 12. Edge Case & Penanganan

| Kasus | Penanganan |
| --- | --- |
| Parent punya anak di 2 unit | Tautkan ke 2 siswa; bendahara tiap unit hanya kelola tautan siswa unitnya; data tagihan tetap per unit |
| Item sudah lunas saat request dibuat/approve | Tolak `400/409`; item tidak bisa direquest |
| Dua request atas item sama | Claim server-side (status terbuka) menolak request kedua |
| Order simulasi expired | Request `awaiting_payment` kedaluwarsa (`expired`) atau bisa dibatalkan; item dilepas |
| Bukti upload gagal/file server down | Request tetap `awaiting_payment`, tampilkan error, boleh ulang upload |
| Password/email duplikat | Validasi unik; sarankan tautkan ke akun Parent yang sudah ada (sesuai aturan unit) |
| Bendahara menonaktifkan akun Parent | Login/sesi ditolak; sesi aktif dicabut/ditolak di guard |
| Nominal item negatif (diskon) | Total request = jumlah subtotal; jika total ≤ 0 → tolak pembayaran (lihat Pertanyaan Terbuka) |
| Approve bersamaan oleh 2 bendahara | Transaksi + cek status + unique `paymentId` → satu sukses, satu `409` |

---

## 13. Rencana Implementasi (Tahap)

1. **Skema & guard:** tambah model Prisma + migrasi; helper `lib/storage/fileserver.ts`; helper akses parent/income; tipe.
2. **API Bendahara akun Parent:** list/create/update/reset-password (Better Auth + UserData role Parent).
3. **API Parent tagihan & request:** children, bills, create request (claim + hitung total), upload proof, cancel, history.
4. **API Bendahara verifikasi:** antrean, detail, approve (transaksi Payment), reject.
5. **UI Parent:** portal tagihan + Zustand simulated gateway + upload + timeline.
6. **UI Bendahara:** akun Parent + antrean verifikasi; badge sidebar.
7. **Verifikasi end-to-end** + test alur approve/reject/IDOR/idempotensi + update dokumentasi.

---

## 14. Pertanyaan Terbuka untuk Review

1. Apakah **Admin** juga boleh membuat/mengedit akun Parent, atau khusus Bendahara Pemasukan? (Draf: khusus Bendahara Pemasukan; Admin read-only.)
2. Apakah Parent boleh membayar **sebagian** item (per item penuh) atau hanya seluruh tagihan anak sekaligus? (Draf: pilih ≥1 item, tiap item dibayar penuh.)
3. Berapa masa berlaku order simulasi? (Draf: 24 jam, bisa diubah konstan.)
4. Apakah total negatif (diskon melebihi tagihan) perlu ditolak atau disimpan? (Draf: ditolak saat bayar.)
5. Apakah bukti transfer cukup 1 file per request (draf: 1 file; model siap multiple) dan maksimal 1 MB (mengikuti modul pengeluaran)?
6. Format nomor kwitansi untuk pembayaran Parent: tetap format existing (`KWT-...`) atau prefix khusus?
7. Apakah akun Parent boleh dibuat otomatis dari data `parentPhone` yang sudah ada, atau manual oleh bendahara? (Draf: manual + bantu pencarian siswa.)
