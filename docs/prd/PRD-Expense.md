# PRD — Sistem Pengeluaran Dana (Cost Expense)

**Yayasan Pendidikan Rahmany** · Dikembangkan oleh PT Santosa Tech Indonesia
**Versi:** 1.2 (turunan Draf v1.1 + revisi 23 Oktober 2026) · **Tanggal:** 11 Desember 2026
**Status:** siap diimplementasikan, dengan butir terbuka di bagian 16

---

## 1. Ringkasan dan Tujuan

**Masalah.** Pengajuan dana berpindah lewat chat, kertas, dan spreadsheet terpisah. Akibatnya status tidak jelas, bon dan LPJ tercecer, kembalian tidak tercatat, dan tidak ada gambaran utuh antara yang dianggarkan, diajukan, dicairkan, dan dibelanjakan.

**Solusi.** Satu modul di bawah `/dashboard/expense` yang menampung seluruh siklus: penyusunan anggaran → pengesahan → pengajuan → keputusan → pencairan → bon → LPJ dan kembalian → verifikasi. Aturan ditegakkan oleh sistem, bukan oleh ingatan orang.

### Tujuan terukur

- 100% pencairan terikat pada pengajuan berstatus Disetujui.
- 100% bon memiliki bukti (foto nota atau file).
- Setiap pengajuan Selesai punya selisih nol: dana cair = bon valid + kembalian.
- Direktur dapat memutuskan dari HP; tidak ada laporan yang harus diminta manual.

### Perubahan dari Draf v1.1 (hasil revisi tulisan tangan)

1. Ditambah fase Penyusunan dan Pengesahan Anggaran sebelum pengajuan.
2. Ditambah role Kepala Sekolah.
3. Bendahara menjadi **Bendahara Pengeluaran**, role yang berbeda dari Kasir SPP.
4. Admin Bendahara menjadi **Admin Keuangan**.
5. Semua keputusan persetujuan di Direktur; batas nominal Admin dihapus.
6. Status baru **Disusun**, **Dianggarkan**, dan **Pelaksanaan** menggantikan Dana Cair dan Dalam Penggunaan.
7. Dashboard memakai kolom Anggaran, Ajuan, dan Realisasi.
8. Aturan R07–R09 ditambahkan (tahun ajaran, control anggaran, opening/closing).

## 2. Ruang Lingkup

**Dalam lingkup:** anggaran per akun per unit per tahun ajaran; pengajuan dan persetujuan; pencairan awal dan tambahan; bon; LPJ dan kembalian; verifikasi; dashboard; laporan Excel/PDF; notifikasi; audit log; migrasi opening/closing.

**Di luar lingkup (versi ini):** transfer bank otomatis, integrasi Kasir SPP, jurnal akuntansi/buku besar, pajak, dan formulir permintaan fitur di dalam aplikasi (tetap memakai formulir FR-001/2026).

## 3. Role dan Hak Akses

### Role

| Role                  | Peran               | Cakupan data               | Tanggung jawab                                                                                                                                                                                     |
| --------------------- | ------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bendahara Pengeluaran | Pelaku utama        | Seluruh akun milik unitnya | Menyusun akun anggaran, membuat pengajuan, mencatat bon, menyusun LPJ, dan menyetor kembalian                                                                                                      |
| Kepala Sekolah        | Pemeriksa           | Unit yang dipimpinnya      | Memeriksa akun anggaran lalu mensubmit ke Direktur; memeriksa ajuan Bendahara Pengeluaran lalu mensubmit ke Direktur                                                                               |
| Direktur              | Pengambil keputusan | Semua unit                 | Semua akses edit milik Bendahara Pengeluaran dan Kepala Sekolah; mengesahkan anggaran; menyetujui pengajuan; melihat seluruh pengajuan, dashboard, dan laporan; mengatur control anggaran per unit |
| Admin Keuangan        | Pemeriksa           | Semua unit                 | Semua akses edit milik Bendahara Pengeluaran dan Kepala Sekolah; mencatat pencairan; memverifikasi bon dan LPJ                                                                                     |
| Admin                 | Pengelola sistem    | Semua                      | Admin sistem penuh: pengguna, unit, kategori biaya, tahun ajaran, batas waktu LPJ, periode opening/closing                                                                                         |

### Matriks aksi

✔ boleh · — tidak boleh. Hak Bendahara Pengeluaran dan Kepala Sekolah dibatasi ke unitnya.

| Aksi                                                      | Bendahara Pengeluaran | Kepala Sekolah | Direktur | Admin Keuangan | Admin |
| --------------------------------------------------------- | :-------------------: | :------------: | :------: | :------------: | :---: |
| Susun/ubah akun anggaran (status Disusun)                 |           ✔           |       —        |    ✔     |       ✔        |   ✔   |
| Periksa dan submit anggaran ke Direktur                   |           —           |       ✔        |    —     |       ✔        |   ✔   |
| Sahkan anggaran                                           |           —           |       —        |    ✔     |       —        |   —   |
| Buat/ubah pengajuan (Draf, Perlu Revisi)                  |           ✔           |       —        |    ✔     |       ✔        |   ✔   |
| Submit pengajuan ke Direktur                              |           —           |       ✔        |    —     |       ✔        |   ✔   |
| Putuskan pengajuan                                        |           —           |       —        |    ✔     |       —        |   —   |
| Catat pencairan                                           |           —           |       —        |    —     |       ✔        |   ✔   |
| Catat bon, susun LPJ, setor kembalian                     |           ✔           |       —        |    ✔     |       ✔        |   ✔   |
| Verifikasi bon dan LPJ                                    |           —           |       —        |    —     |       ✔        |   ✔   |
| Lihat dashboard dan laporan                               |         unit          |      unit      |  semua   |     semua      | semua |
| Kelola pengguna, unit, kategori, tahun ajaran, pengaturan |           —           |       —        |    —     |       —        |   ✔   |

**Catatan:**

- Admin boleh melakukan semua aksi operasional untuk dukungan, tetapi bukan keputusan Direktur (asumsi A9).
- Direktur tidak men-submit ke dirinya sendiri: ia mengesahkan anggaran dan memutuskan pengajuan langsung di antreannya.
- Setiap aksi oleh non-pemilik dicatat sebagai _on behalf of_ di audit log. Verifikasi atas entri sendiri ditandai di audit log (pola A7).
- Seluruh hak akses divalidasi di server, bukan hanya disembunyikan di UI.

## 4. Alur Kerja

| #   | Langkah                | Aktor                                 | Perubahan status                              | Inti                                                                                                                                                                  |
| --- | ---------------------- | ------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | Penyusunan Anggaran    | Bendahara Pengeluaran, Kepala Sekolah | Disusun                                       | Bendahara Pengeluaran mengentri akun-akun pengeluaran sepanjang tahun ajaran. Kepala Sekolah memeriksa lalu mensubmit ke Direktur.                                    |
| 02  | Pengesahan Anggaran    | Direktur                              | Disusun → Dianggarkan                         | Direktur memeriksa dan mengesahkan. Akun baru dapat diajukan setelah disahkan.                                                                                        |
| 03  | Pengajuan dana         | Bendahara Pengeluaran, Kepala Sekolah | Dianggarkan → Diajukan                        | Bendahara Pengeluaran mengisi tanggal dibutuhkan, rincian item, total, dan lampiran RAB/penawaran; boleh disimpan sebagai draf. Kepala Sekolah mensubmit ke Direktur. |
| 04  | Keputusan persetujuan  | Direktur                              | Diajukan → Disetujui / Ditolak / Perlu Revisi | Menyetujui, menolak dengan alasan, atau meminta revisi dengan catatan.                                                                                                |
| 05  | Pencairan dana         | Admin Keuangan                        | Disetujui → Pelaksanaan                       | Transfer, lalu catat tanggal, nominal, rekening tujuan, dan bukti transfer. Bendahara Pengeluaran langsung dinotifikasi.                                              |
| 06  | Penggunaan dan bon     | Bendahara Pengeluaran                 | Pelaksanaan                                   | Catat tiap bon: tanggal, deskripsi, toko/penerima, nominal, foto nota. Sisa dana berjalan otomatis.                                                                   |
| 07  | LPJ dan kembalian      | Bendahara Pengeluaran                 | Pelaksanaan → LPJ Diajukan                    | Sistem menyusun ringkasan; sisa disetor dengan bukti setor. LPJ hanya bisa diajukan jika angka pas.                                                                   |
| 08  | Verifikasi dan selesai | Admin Keuangan (asumsi A1)            | LPJ Diajukan → Selesai / LPJ Revisi           | Cocokkan bon, kembalian, dan dana cair. Jika cocok, ditutup dan dikunci; jika belum, dikembalikan dengan catatan.                                                     |

### 4.1 Status

- **Akun anggaran:** `DISUSUN` → `DIANGGARKAN`. Setelah disubmit Kepala Sekolah, akun tetap berstatus Disusun dengan penanda `submitted_at`; jika dikembalikan, penanda dihapus dan catatan disimpan (A14).
- **Pengajuan:** `DRAF`, `DIAJUKAN`, `PERLU_REVISI`, `DISETUJUI`, `DITOLAK`, `PELAKSANAAN`, `LPJ_DIAJUKAN`, `LPJ_REVISI`, `SELESAI`, `DIBATALKAN` (Draf dan Dibatalkan dipertahankan, A2).

### 4.2 Transisi pengajuan

| Dari                | Ke           | Aktor                       | Syarat dan efek                                                                                                                                                                        |
| ------------------- | ------------ | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (baru)              | DRAF         | Bendahara Pengeluaran       | Akun anggaran berstatus Dianggarkan                                                                                                                                                    |
| DRAF                | DIAJUKAN     | Kepala Sekolah              | Minimal satu item; total > 0; total ≤ sisa anggaran akun (R08); tanggal dibutuhkan dalam tahun ajaran akun (R07). Data terkunci untuk Bendahara Pengeluaran dan masuk antrean Direktur |
| DIAJUKAN            | DISETUJUI    | Direktur                    | Nominal dan rincian dikunci                                                                                                                                                            |
| DIAJUKAN            | DITOLAK      | Direktur                    | Alasan wajib; status akhir                                                                                                                                                             |
| DIAJUKAN            | PERLU_REVISI | Direktur                    | Catatan wajib; Bendahara Pengeluaran memperbaiki, Kepala Sekolah submit ulang → DIAJUKAN                                                                                               |
| DISETUJUI           | PELAKSANAAN  | Admin Keuangan              | Catat pencairan (R03); notifikasi ke Bendahara Pengeluaran                                                                                                                             |
| PELAKSANAAN         | LPJ_DIAJUKAN | Bendahara Pengeluaran       | Angka pas (R05)                                                                                                                                                                        |
| LPJ_DIAJUKAN        | SELESAI      | Admin Keuangan              | Semua bon valid; dana cair = bon + kembalian; pengajuan dikunci                                                                                                                        |
| LPJ_DIAJUKAN        | LPJ_REVISI   | Admin Keuangan              | Catatan wajib; Bendahara Pengeluaran perbaiki → LPJ_DIAJUKAN                                                                                                                           |
| DRAF, PERLU_REVISI  | DIBATALKAN   | Pemilik atau Kepala Sekolah | Alasan wajib                                                                                                                                                                           |
| DIAJUKAN, DISETUJUI | DIBATALKAN   | Direktur                    | Alasan wajib; tidak bisa setelah dana cair                                                                                                                                             |

Setiap transisi dijalankan dalam satu transaksi database dan menulis baris riwayat status. Transisi yang tidak ada di tabel ditolak dengan HTTP 409.

### 4.3 Kekurangan dana

Jika bon lebih besar dari dana cair, selisihnya dicatat otomatis sebagai kekurangan. Admin Keuangan membuat pencairan tambahan (tipe `ADDITIONAL`) sebesar kekurangan tersebut. Karena R03 membatasi dana pada nominal yang disetujui, pencairan tambahan memerlukan persetujuan Direktur (A8). Pengajuan baru berstatus Selesai setelah pencairan tambahan tercatat, sehingga tidak ada uang yang menggantung.

### 4.4 Diagram alur

**Anggaran.** Bendahara Pengeluaran menyusun akun; Kepala Sekolah memeriksa dan meneruskan; hanya Direktur yang mengesahkan. Akun yang dikembalikan kembali ke meja penyusun dengan catatan.

```mermaid
flowchart LR
  A["Bendahara Pengeluaran<br/>menyusun akun anggaran"] --> B["Status: Disusun"]
  B --> C["Kepala Sekolah<br/>periksa lalu teruskan"]
  C --> D["Menunggu Direktur"]
  D -->|"Direktur kembalikan<br/>+ catatan"| B
  D -->|"Direktur sahkan"| E["Status: Dianggarkan"]
  E --> F["Akun dapat dipakai<br/>untuk pengajuan dana"]
```

**Pengajuan dana.** Satu pengajuan bergerak dari draf sampai selesai; setiap perpindahan status mencatat aktor dan waktunya.

```mermaid
flowchart TD
  A["Bendahara Pengeluaran<br/>pilih akun anggaran yang sudah Dianggarkan<br/>isi rincian item + lampiran"] --> B["Draf"]
  B --> C["Kepala Sekolah<br/>teruskan ke Direktur"]
  C --> D["Diajukan"]
  D -->|"Direktur setuju"| E["Disetujui"]
  D -->|"Direktur minta revisi<br/>+ catatan"| R["Perlu Revisi"]
  D -->|"Direktur tolak<br/>+ alasan"| X["Ditolak"]
  R --> C
  E --> F["Admin Keuangan<br/>catat pencairan + bukti transfer"]
  F --> G["Pelaksanaan<br/>Bendahara catat bon dan nota"]
  G --> H["Bendahara setor kembalian<br/>lalu ajukan LPJ"]
  H --> I["LPJ Diajukan"]
  I -->|"Admin Keuangan cocokkan<br/>bon + kembalian"| J["Selesai<br/>dikunci"]
  I -->|"belum cocok<br/>+ catatan"| K["LPJ Revisi"]
  K --> H
  B --> Y["Dibatalkan<br/>+ alasan"]
  R --> Y
  D --> Y
  E --> Y
```

Catatan untuk presentasi:

- Kotak yang berisi nama status (Draf, Diajukan, Disetujui, dan seterusnya) adalah status nyata di aplikasi dan di dashboard per role.
- Panah dengan label adalah keputusan manusia; panah tanpa label adalah langkah sistem atau lanjutan alur.
- "Dibatalkan" hanya bisa dilakukan pemilik/Kepala Sekolah pada Draf dan Perlu Revisi, atau Direktur pada Diajukan dan Disetujui, selalu dengan alasan, dan tidak mungkin setelah dana cair.

### 4.5 Peta aktivitas per role (swimlane)

Satu kolom per role; panah antar kolom adalah penyerahan tugas, panah bertanda adalah keputusan.

```mermaid
flowchart LR
  subgraph BP["Bendahara Pengeluaran"]
    direction TB
    BP1["Susun akun anggaran<br/>+ rencana pemakaian"]
    BP2["Buat draf pengajuan<br/>akun harus Dianggarkan"]
    BP3["Catat bon dan nota<br/>selama dana berjalan"]
    BP4["Setor kembalian<br/>+ bukti setor"]
    BP5["Ajukan LPJ"]
  end

  subgraph KS["Kepala Sekolah"]
    direction TB
    KS1["Periksa lalu teruskan<br/>akun anggaran"]
    KS2["Periksa lalu teruskan<br/>pengajuan dana"]
  end

  subgraph DR["Direktur"]
    direction TB
    DR1{"Sahkan anggaran?"}
    DR2["Akun berstatus<br/>Dianggarkan"]
    DR3{"Putuskan pengajuan"}
    DRX["Tolak pengajuan<br/>+ alasan"]
  end

  subgraph AK["Admin Keuangan"]
    direction TB
    AK1["Catat pencairan<br/>+ bukti transfer"]
    AK2{"Cocokkan bon,<br/>kembalian, dana cair"}
    AK3["Pengajuan Selesai<br/>dan dikunci"]
  end

  subgraph AD["Admin"]
    direction TB
    AD1["Siapkan sekolah, pengguna,<br/>peran, tahun ajaran,<br/>kategori, tanggal opening"]
    AD2["Pantau seluruh antrean<br/>dan ekspor laporan"]
  end

  BP1 --> KS1
  KS1 --> DR1
  DR1 -->|"tidak, dengan catatan"| BP1
  DR1 -->|"ya"| DR2
  DR2 --> BP2
  BP2 --> KS2
  KS2 --> DR3
  DR3 -->|"minta revisi"| BP2
  DR3 -->|"tolak"| DRX
  DR3 -->|"setuju"| AK1
  AK1 --> BP3
  BP3 --> BP4
  BP4 --> BP5
  BP5 --> AK2
  AK2 -->|"belum sesuai"| BP5
  AK2 -->|"sesuai"| AK3
  AD1 -.->|"prasyarat data"| BP1
  AD1 -.->|"prasyarat data"| BP2
  AD1 -.->|"prasyarat data"| AK1
  AD2 -.->|"pantau dan laporkan"| AK3
```

Ringkasan wewenang:

| Role                  | Yang dikerjakan                                                                                  | Yang tidak boleh                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Bendahara Pengeluaran | Menyusun akun anggaran, membuat draf pengajuan, mencatat bon, menyetor kembalian, mengajukan LPJ | Mensubmit ke Direktur, menyetujui, mencairkan, memverifikasi LPJ, mengubah master data |
| Kepala Sekolah        | Memeriksa dan meneruskan akun anggaran dan pengajuan unitnya ke Direktur                         | Mengesahkan, memutuskan pengajuan, mencairkan, memverifikasi                           |
| Direktur              | Mengesahkan/mengembalikan anggaran, memutuskan pengajuan, membatalkan pengajuan yang belum cair  | Menyusun atau meneruskan pengajuan, mencairkan dana, mengubah master data              |
| Admin Keuangan        | Mencatat pencairan, memverifikasi bon dan LPJ, menutup pengajuan                                 | Mengesahkan anggaran, memutuskan pengajuan, mengubah master data                       |
| Admin                 | Menyiapkan master data, pengaturan opening/closing, memantau semua antrean dan laporan           | Mengesahkan anggaran, memutuskan pengajuan                                             |

## 5. Aturan Bisnis yang Ditegakkan Sistem

| Kode | Aturan                                            | Implementasi                                                                                                                                                                                                                                                                                                 |
| ---- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R01  | Hanya Bendahara Pengeluaran yang mengajukan       | Pengajuan, bon, dan LPJ hanya diisi Bendahara Pengeluaran unit pemilik. Pengecualian: Direktur, Admin Keuangan, dan Admin (akses edit Bendahara Pengeluaran dan Kepala Sekolah) dengan jejak _on behalf of_                                                                                                  |
| R02  | Hanya Direktur yang menyetujui                    | Endpoint keputusan hanya untuk Direktur, termasuk pengajuan yang ia buat sendiri; audit menandai bila pembuat = pemutus (A7)                                                                                                                                                                                 |
| R03  | Cair setelah disetujui                            | Pencairan hanya untuk status Disetujui; total pencairan awal ≤ nominal yang disetujui                                                                                                                                                                                                                        |
| R04  | Setiap bon ada buktinya                           | Bon hanya dicatat saat Pelaksanaan atau LPJ Revisi; file nota wajib (JPG, PNG, PDF)                                                                                                                                                                                                                          |
| R05  | Selesai berarti angkanya pas                      | Dana cair (awal + tambahan) = Σ bon valid + kembalian; LPJ hanya bisa diajukan jika selisih nol atau kekurangan sudah tercatat; Selesai hanya jika semua bon valid dan LPJ disetujui                                                                                                                         |
| R06  | Tidak ada yang dihapus                            | Tanpa hard delete. Pembatalan lewat status dengan alasan; bon salah di-void dengan alasan; riwayat status dan audit log append-only                                                                                                                                                                          |
| R07  | Satu tahun ajaran                                 | Setiap akun dan pengajuan terikat tepat satu tahun ajaran; tanggal dibutuhkan harus di rentang tahun ajaran akun; penyusunan anggaran hanya dibuka dalam jendela tertentu sebelum tahun ajaran mulai (default 12 bulan, dapat diatur, A4)                                                                    |
| R08  | Control anggaran per Unit/Sekolah (role Direktur) | Direktur mengatur plafon per unit per tahun ajaran; Σ akun unit ≤ plafon; total pengajuan ≤ sisa anggaran akun; dashboard Direktur menampilkan anggaran vs ajuan vs realisasi per unit. Sisa akun = anggaran − Σ pengajuan aktif (Diajukan sampai LPJ; Selesai memakai realisasi). Mode default: blokir (A5) |
| R09  | Opening dan Closing                               | Lihat bagian 14                                                                                                                                                                                                                                                                                              |

**Aturan turunan:**

- Nomor pengajuan otomatis `EXP/YYYY/MM/NNNN` (urut per bulan, atomik).
- Alasan wajib untuk tolak, revisi, batal, dan LPJ revisi.
- Nominal disimpan sebagai bilangan bulat rupiah.
- Pengajuan yang sudah Disetujui tidak dapat diubah rinciannya.

## 6. Kebutuhan Fungsional

Prioritas: **P0** wajib rilis pertama, **P1** menyusul sebelum go-live penuh.

### Anggaran

- **FR-A1 (P0)** Bendahara Pengeluaran membuat/mengubah akun anggaran: nama, kategori, unit, tahun ajaran, nominal, deskripsi, dan lampiran, selama status Disusun.
- **FR-A2 (P0)** Kepala Sekolah memeriksa lalu mensubmit ke Direktur atau mengembalikan ke Bendahara Pengeluaran dengan catatan.
- **FR-A3 (P0)** Direktur mengesahkan (Disusun → Dianggarkan) atau mengembalikan dengan catatan. Akun Dianggarkan terkunci.
- **FR-A4 (P0)** Hanya akun Dianggarkan yang bisa dipilih saat membuat pengajuan.
- **FR-A5 (P1)** Direktur mengatur plafon anggaran per unit per tahun ajaran (R08).

### Pengajuan

- **FR-P1 (P0)** Form: akun anggaran, tanggal dibutuhkan, rincian item (deskripsi, qty, harga satuan), total otomatis, dan lampiran RAB/penawaran. Nama kegiatan dan tujuan tidak lagi diisi (dicoret di revisi) karena diambil dari akun anggaran.
- **FR-P2 (P0)** Simpan sebagai Draf; Kepala Sekolah submit ke Direktur.
- **FR-P3 (P0)** Nomor otomatis dan riwayat status lengkap (siapa, kapan, catatan); alasan tolak/revisi terbaca jelas oleh Bendahara Pengeluaran.

### Persetujuan

- **FR-K1 (P0)** Antrean Direktur: pengajuan Diajukan dan akun anggaran yang menunggu pengesahan; filter unit; urut terlama.
- **FR-K2 (P0)** Tiga keputusan; alasan/catatan wajib untuk tolak dan revisi.
- **FR-K3 (P0)** Halaman keputusan responsif untuk HP: ringkasan, rincian, lampiran, sisa anggaran akun, dan tombol keputusan.

### Pencairan

- **FR-D1 (P0)** Admin Keuangan melihat antrean Disetujui dan mencatat tanggal, nominal, rekening tujuan, serta bukti transfer (wajib).
- **FR-D2 (P0)** Notifikasi langsung ke Bendahara Pengeluaran saat dana cair.
- **FR-D3 (P1)** Pencairan tambahan untuk kekurangan (4.3).

### Bon dan LPJ

- **FR-B1 (P0)** Catat bon: tanggal, deskripsi, toko/penerima, nominal, serta foto nota atau file (wajib).
- **FR-B2 (P0)** Sisa dana berjalan = dana cair − Σ bon, ditampilkan setiap kali bon ditambahkan.
- **FR-B3 (P0)** Void bon dengan alasan, tanpa menghapus.
- **FR-B4 (P1)** Unggah dari kamera HP dengan kompresi gambar.
- **FR-L1 (P0)** Ringkasan LPJ otomatis (dana cair, total bon, kembalian); setor kembalian dengan bukti; tombol Ajukan LPJ aktif hanya jika angka pas.
- **FR-L2 (P0)** Admin Keuangan menandai tiap bon Valid atau Tidak valid, lalu menyetujui (Selesai, terkunci) atau mengembalikan (LPJ Revisi) dengan catatan.
- **FR-L3 (P1)** Batas waktu LPJ (hari sejak pencairan, diatur Admin), penanda terlambat, dan pengingat.

### Administrasi

- **FR-X1 (P0)** Kelola pengguna, role, pemetaan pengguna–unit (satu pengguna boleh memegang lebih dari satu unit, A13), kategori biaya, tahun ajaran, batas waktu LPJ, dan periode opening/closing.
- **FR-X2 (P0)** Audit log append-only: aktor, aksi, entitas, nilai sebelum dan sesudah, waktu, serta _on behalf of_.

## 7. Dashboard Pengajuan

Menu **Dashboard Pengajuan** di `/dashboard/expense/chart` adalah halaman masuk modul. Pengguna langsung melihat empat angka utama dan daftar pengajuan yang perlu keputusan, tanpa meminta laporan.

**Header:** judul _Ringkasan Pengeluaran_, filter periode (bulan), filter unit (default _Semua unit_; Bendahara Pengeluaran dan Kepala Sekolah terkunci ke unitnya), tombol Ekspor.

| Kartu                       | Rumus                                                                                         | Sub-label                                |
| --------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Total dianggarkan           | Σ nominal akun berstatus Dianggarkan sesuai filter                                            | Jumlah pengajuan pada periode            |
| Sudah dicairkan             | Σ pencairan (awal + tambahan) pada periode                                                    | Persentase terhadap total diajukan (A11) |
| Sudah dibelanjakan          | Σ bon tidak void                                                                              | Jumlah bon tercatat                      |
| Belum dipertanggungjawabkan | Σ (dana cair − bon valid − kembalian) pengajuan yang belum Selesai; kartu berwarna peringatan | Jumlah pengajuan berjalan                |

**Tabel pengajuan:** kolom Pengajuan (judul dan nomor), Anggaran (nominal akun), Ajuan (total pengajuan), Realisasi (Σ bon), Status (badge berwarna). Klik baris membuka detail pengajuan. Angka pada contoh gambar hanya ilustrasi.

**Per role:**

- Direktur melihat semua unit plus panel _Perlu keputusan_ (pengajuan Diajukan dan anggaran yang menunggu pengesahan) dan perbandingan per unit (R08).
- Admin Keuangan melihat antrean pencairan dan verifikasi LPJ.
- Kepala Sekolah dan Bendahara Pengeluaran melihat unitnya.
- Admin melihat semua unit untuk dukungan operasional.

**Grafik (P1, usulan karena route bernama `chart`):** batang anggaran vs ajuan vs realisasi per unit, dan tren pencairan vs bon per bulan.

## 8. Navigasi dan Route

Entri menu yang sudah ditetapkan:

```json
{
  "title": "Dashboard Pengajuan",
  "url": "/dashboard/expense/chart",
  "icon": "payment"
}
```

Route lain berikut adalah usulan mengikuti pola yang sama; sesuaikan dengan konvensi dan mekanisme filter menu per role yang sudah ada di aplikasi.

| Menu                             | Route                                          | Dilihat oleh                                                           |
| -------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| Dashboard Pengajuan              | `/dashboard/expense/chart`                     | Semua role                                                             |
| Anggaran                         | `/dashboard/expense/budget`                    | Bendahara Pengeluaran, Kepala Sekolah, Direktur, Admin Keuangan, Admin |
| Pengajuan (daftar, baru, detail) | `/dashboard/expense/requests`, `/new`, `/[id]` | Semua role                                                             |
| Persetujuan                      | `/dashboard/expense/approvals`                 | Kepala Sekolah (submit), Direktur (keputusan)                          |
| Pencairan                        | `/dashboard/expense/disbursements`             | Admin Keuangan, Admin, Direktur (lihat)                                |
| Bon dan LPJ                      | `/dashboard/expense/lpj`                       | Bendahara Pengeluaran, Admin Keuangan, Direktur, Admin                 |
| Laporan                          | `/dashboard/expense/reports`                   | Semua role (sesuai cakupan data)                                       |
| Pengaturan                       | `/dashboard/expense/settings`                  | Admin                                                                  |

## 9. Model Data (Usulan)

Sesuaikan dengan stack dan skema yang sudah ada. Semua tabel memiliki `id`, `created_at`, `updated_at`, dan `created_by`, serta tidak pernah dihapus fisik (R06). Waktu zona Asia/Jakarta; nominal `BIGINT` rupiah.

| Entitas                 | Field utama                                                                                                                                                          | Catatan                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `academic_years`        | `name`, `start_date`, `end_date`, `is_active`                                                                                                                        | Satu tahun ajaran per akun/pengajuan (R07)                                     |
| `units`                 | `name`, `kepsek_user_id(s)`                                                                                                                                          | Mungkin sudah ada; pakai yang ada                                              |
| `user_unit_roles`       | `user_id`, `unit_id`, `role`                                                                                                                                         | Role: `BENDAHARA_PENGELUARAN`, `KEPSEK`, `DIREKTUR`, `ADMIN_KEUANGAN`, `ADMIN` |
| `expense_categories`    | `name`, `is_active`                                                                                                                                                  | Dikelola Admin                                                                 |
| `unit_budget_caps`      | `unit_id`, `academic_year_id`, `cap_amount`                                                                                                                          | Plafon (R08)                                                                   |
| `budget_accounts`       | `academic_year_id`, `unit_id`, `category_id`, `name`, `description`, `amount`, `status`, `submitted_by/at`, `endorsed_by/at`, `review_note`                          | Status Disusun, Dianggarkan                                                    |
| `expense_requests`      | `number`, `budget_account_id`, `unit_id`, `academic_year_id`, `needed_date`, `total_amount`, `status`, `owner_id`, `submitted_by/at`, `is_migrated`, `legacy_number` | Nomor unik                                                                     |
| `expense_request_items` | `request_id`, `description`, `qty`, `unit_price`, `subtotal`                                                                                                         | Σ subtotal = `total_amount`                                                    |
| `approvals`             | `request_id`, `decision`, `note`, `decided_by`, `decided_at`                                                                                                         | Catatan wajib untuk tolak/revisi                                               |
| `disbursements`         | `request_id`, `type` (`INITIAL`/`ADDITIONAL`), `date`, `amount`, `bank`, `account_no`, `account_name`, `proof_attachment_id`, `recorded_by`                          | Σ `INITIAL` ≤ nominal disetujui                                                |
| `receipts` (bon)        | `request_id`, `date`, `description`, `vendor`, `amount`, `proof_attachment_id`, `status` (`PENDING`/`VALID`/`INVALID`/`VOID`), `verified_by`, `note`                 | Bukti wajib                                                                    |
| `refunds`               | `request_id`, `amount`, `date`, `proof_attachment_id`, `verified_by`                                                                                                 | Kembalian                                                                      |
| `lpj`                   | `request_id`, `total_disbursed`, `total_receipts`, `total_refund`, `shortfall`, `status`, `submitted_at`, `verified_by/at`, `note`                                   | Dihitung server                                                                |
| `attachments`           | `owner_type`, `owner_id`, `file_url`, `mime`, `size`                                                                                                                 | JPG/PNG/PDF                                                                    |
| `status_history`        | `entity_type`, `entity_id`, `from`, `to`, `actor`, `note`, `at`                                                                                                      | Append-only                                                                    |
| `audit_log`             | `actor`, `on_behalf_of`, `action`, `entity`, `before`, `after`, `at`                                                                                                 | Append-only                                                                    |
| `system_settings`       | `lpj_deadline_days`, `budget_window_months`, `legacy_closing_date`, `opening_date`, `cap_mode`                                                                       | Dikelola Admin                                                                 |

## 10. API (Usulan)

Base `/api/expense`. Setiap endpoint memeriksa role, cakupan unit, dan status saat ini dalam satu transaksi. Respons: **403** tidak berwenang, **409** transisi tidak valid, **422** validasi gagal.

| Method dan path                                                                | Aktor                                                                                    | Fungsi                                         |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `GET`, `POST` `/budgets`; `PATCH` `/budgets/:id`                               | Bendahara Pengeluaran, Kepala Sekolah, Direktur, Admin Keuangan, Admin                   | Daftar, buat, ubah akun (status Disusun)       |
| `POST` `/budgets/:id/submit`, `/return`                                        | Kepala Sekolah                                                                           | Submit ke Direktur atau kembalikan             |
| `POST` `/budgets/:id/endorse`, `/return`                                       | Direktur                                                                                 | Sahkan atau kembalikan                         |
| `GET`, `POST` `/requests`; `GET`, `PATCH` `/requests/:id`                      | Semua role (lihat); Bendahara Pengeluaran, Direktur, Admin Keuangan, Admin (buat/ubah)   | Daftar, buat, detail, ubah (Draf/Perlu Revisi) |
| `POST` `/requests/:id/submit`                                                  | Kepala Sekolah                                                                           | Draf/Perlu Revisi → Diajukan                   |
| `POST` `/requests/:id/decision`                                                | Direktur                                                                                 | Body: `decision`, `note`                       |
| `POST` `/requests/:id/cancel`                                                  | Bendahara Pengeluaran, Kepala Sekolah (Draf/Perlu Revisi); Direktur (Diajukan/Disetujui) | Body: `reason`                                 |
| `POST` `/requests/:id/disbursements`                                           | Admin Keuangan                                                                           | Catat pencairan awal atau tambahan             |
| `GET`, `POST` `/requests/:id/receipts`; `POST` `/receipts/:id/void`, `/verify` | Bendahara Pengeluaran; Admin Keuangan                                                    | Bon, void, verifikasi                          |
| `POST` `/requests/:id/refunds`                                                 | Bendahara Pengeluaran                                                                    | Setor kembalian                                |
| `GET` `/requests/:id/lpj-summary`; `POST` `/lpj/submit`, `/lpj/verify`         | Bendahara Pengeluaran; Admin Keuangan                                                    | Ringkasan, ajukan, verifikasi                  |
| `GET` `/dashboard/summary`, `/dashboard/requests`, `/dashboard/charts`         | Semua role                                                                               | Query: `unit`, `period`, `academic_year`       |
| `GET` `/reports/:type?format=xlsx\|pdf`                                        | Semua role (sesuai cakupan data)                                                         | Ekspor laporan                                 |
| `POST` `/attachments`                                                          | Semua role                                                                               | Unggah; validasi tipe dan ukuran               |
| `GET`, `PUT` `/settings`; CRUD `/categories`, `/units`, `/academic-years`      | Admin                                                                                    | Pengaturan                                     |

## 11. Notifikasi

Saluran wajib: notifikasi di dalam aplikasi. Email dan WhatsApp menyusul setelah dikonfirmasi (A12).

| Peristiwa                              | Penerima                                                                |
| -------------------------------------- | ----------------------------------------------------------------------- |
| Anggaran disubmit Kepala Sekolah       | Direktur                                                                |
| Anggaran disahkan atau dikembalikan    | Bendahara Pengeluaran dan Kepala Sekolah unit                           |
| Pengajuan disubmit                     | Direktur                                                                |
| Keputusan (setuju, tolak, revisi)      | Bendahara Pengeluaran dan Kepala Sekolah; Admin Keuangan bila disetujui |
| Dana cair                              | Bendahara Pengeluaran (langsung)                                        |
| LPJ diajukan                           | Admin Keuangan                                                          |
| LPJ revisi atau selesai                | Bendahara Pengeluaran dan Kepala Sekolah                                |
| LPJ mendekati dan melewati batas waktu | Bendahara Pengeluaran dan Kepala Sekolah                                |

## 12. Laporan dan Ekspor

Excel dan PDF, dapat diunduh tanpa permintaan lebih dulu: rekap per Bendahara Pengeluaran, per unit, dan per periode, berisi nomor, akun anggaran, anggaran, ajuan, dicairkan, realisasi, kembalian, kekurangan, dan status. Laporan tambahan: anggaran vs realisasi per unit dan tahun ajaran (Direktur); daftar LPJ terlambat; riwayat keputusan dengan alasan. Ekspor mengikuti filter dashboard dan cakupan data role.

## 13. Kebutuhan Non-Fungsional

- **Keamanan:** autentikasi sesi yang ada; otorisasi di server per role dan unit; file bukti hanya dapat diakses pengguna berwenang; log akses sensitif (rekening tujuan).
- **Integritas:** transisi status atomik; penomoran atomik; optimistic locking agar dua aksi bersamaan tidak saling menimpa; angka LPJ dihitung server, bukan dipercaya dari klien.
- **Audit:** riwayat status dan audit log tidak dapat diubah atau dihapus.
- **Kinerja:** dashboard dimuat ≤ 2 detik untuk 12 bulan data satu tahun ajaran; ekspor besar berjalan asinkron.
- **Perangkat:** halaman keputusan Direktur dan pencatatan bon responsif di HP.
- **Berkas:** JPG, PNG, PDF; maksimal 1 MB per file (batas file server `file.santosatech.id`; naikkan bersama `client_max_body_size` bila perlu); gambar dikompresi di klien.
- **Lokal:** bahasa Indonesia, format rupiah `Rp 1.234.567`, zona waktu WIB.
- **Ketersediaan data:** backup harian database dan penyimpanan berkas.

## 14. Migrasi: Opening dan Closing (R09)

- **Pengaturan:** `legacy_closing_date` (tanggal terakhir input di sistem lama) dan `opening_date` (tanggal mulai di sistem baru), diatur Admin.
- **Penegakan:** sistem baru menolak tanggal transaksi (tanggal dibutuhkan, pencairan, bon, setor) sebelum `opening_date`; sistem lama tidak menerima input baru setelah closing.
- **Saldo awal:** pengajuan lama yang dananya sudah cair tetapi belum LPJ per closing diimpor sebagai pengajuan Pelaksanaan lengkap dengan dana cair dan bon yang ada; akun anggaran berjalan diimpor sebagai Dianggarkan. Penanda `is_migrated` dan nomor lama disimpan. Format sumber data akan dipastikan bersama Tim Keuangan.
- **Rekonsiliasi:** total dana cair yang belum dipertanggungjawabkan di sistem lama harus sama dengan sistem baru sebelum go-live.
- **Briefing:** sebelum migrasi user, wajib ada pitching/briefing untuk user yang meminta anggaran (Bendahara Pengeluaran dan Kepala Sekolah tiap unit). Go-live hanya setelah checklist selesai: daftar hadir, materi, dan akun pengguna siap.

## 15. Fase Implementasi dan Kriteria Penerimaan

| Fase                       | Isi                                                                          |
| -------------------------- | ---------------------------------------------------------------------------- |
| 1 Fondasi                  | Role, unit, tahun ajaran, kategori, upload, audit log, menu dan route        |
| 2 Anggaran                 | Disusun → Dianggarkan, plafon per unit                                       |
| 3 Pengajuan dan keputusan  | Draf → Disetujui, antrean Direktur di HP                                     |
| 4 Pencairan sampai Selesai | Pencairan, bon, LPJ, kembalian, verifikasi, kekurangan                       |
| 5 Dashboard dan laporan    | Dashboard Pengajuan, ekspor, notifikasi                                      |
| 6 Go-live                  | Migrasi opening/closing, briefing, UAT bersama Tim Keuangan, penandatanganan |

### Kriteria penerimaan (UAT)

1. Akun yang belum disahkan tidak muncul di form pengajuan.
2. Pengajuan yang melebihi sisa anggaran akun ditolak saat submit dengan pesan yang jelas.
3. Bendahara Pengeluaran tidak dapat mensubmit ke Direktur; hanya Kepala Sekolah (atau role dengan akses Kepala Sekolah).
4. Tolak atau revisi tanpa alasan gagal; alasan terlihat oleh Bendahara Pengeluaran.
5. Pencairan hanya bisa dicatat untuk pengajuan Disetujui dan tidak melebihi nominal.
6. Bon tanpa file bukti tidak tersimpan; bon sebelum dana cair ditolak.
7. LPJ tidak bisa diajukan saat dana cair ≠ bon + kembalian (kecuali kekurangan tercatat).
8. Status Selesai hanya tercapai setelah verifikasi; pengajuan Selesai tidak bisa diedit.
9. Tidak ada tombol atau endpoint hapus; pembatalan tercatat dengan alasan di riwayat.
10. Input dengan tanggal sebelum `opening_date` ditolak.
11. Direktur dapat menyetujui pengajuan dari layar HP.
12. Empat kartu dashboard sesuai rumus pada data uji; ekspor Excel dan PDF sesuai filter.

## 16. Butir Terbuka dan Asumsi

Asumsi di bawah dipakai sampai dikonfirmasi Yayasan.

| Kode | Butir                                                                                                               | Asumsi sementara                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| A1   | Langkah 08 berlabel Direktur, teksnya menyebut Admin, tabel role menyebut Admin Keuangan memverifikasi LPJ          | Admin Keuangan memverifikasi                                                                                   |
| A2   | Draf dan Dibatalkan tidak ada di alur revisi tetapi dipakai di langkah 03 dan aturan 06                             | Dipertahankan                                                                                                  |
| A3   | Langkah 05 masih berlabel Admin Bendahara                                                                           | Dibaca Admin Keuangan                                                                                          |
| A4   | Aturan 07 ambigu                                                                                                    | Satu akun/pengajuan satu tahun ajaran; jendela pembukaan anggaran 12 bulan sebelum tahun ajaran (dapat diatur) |
| A5   | Aturan 08: blokir atau peringatan saat melewati plafon atau sisa akun                                               | Blokir                                                                                                         |
| A6   | Perubahan akun setelah Dianggarkan                                                                                  | Terkunci; dibuka kembali Direktur dengan alasan dan tercatat di audit                                          |
| A7   | Direktur menyetujui pengajuan buatannya sendiri                                                                     | Diizinkan (aturan 02), ditandai di audit                                                                       |
| A8   | Pencairan tambahan bertentangan dengan batas nominal aturan 03                                                      | Perlu persetujuan Direktur                                                                                     |
| A9   | Batas Admin                                                                                                         | Semua aksi operasional boleh, keputusan Direktur tidak                                                         |
| A10  | Batas persetujuan masih ada di tugas Admin padahal batas nominal dihapus                                            | Pengaturan disimpan tetapi tidak dipakai di v1.2                                                               |
| A11  | Kartu Total dianggarkan bersub-label jumlah pengajuan, sedangkan persen Sudah dicairkan berbunyi dari yang diajukan | Persen = dicairkan ÷ total diajukan                                                                            |
| A12  | Saluran notifikasi                                                                                                  | Di dalam aplikasi dulu; email/WhatsApp menyusul                                                                |
| A13  | Satu Kepala Sekolah atau Bendahara Pengeluaran memegang lebih dari satu unit                                        | Diizinkan lewat pemetaan pengguna–unit                                                                         |
| A14  | Direktur tidak menyetujui anggaran                                                                                  | Tidak ada status Ditolak untuk anggaran; dikembalikan dengan catatan                                           |
| A15  | Nama yayasan: Pendidikan Rahmany (sampul revisi) vs Rahmaniyah (teks formulir hal. 6)                               | Memakai Yayasan Pendidikan Rahmany di UI dan ekspor                                                            |

---

**Lampiran: proses perubahan.** Permintaan fitur baru setelah PRD ini disetujui memakai formulir FR-001/2026 (satu formulir satu permintaan, ditandatangani pemohon dan Direktur, lalu dikirim ke PT Santosa Tech Indonesia). Penandatanganan PRD dilakukan setelah sistem diuji bersama Tim Keuangan Sekolah dan aturan disepakati.
