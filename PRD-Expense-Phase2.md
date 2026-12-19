# Spesifikasi Modul Anggaran, Pengajuan, dan Pencairan

## Alur Utama

```
Anggaran (pagu + rincian item + periode kegiatan)
   ↓ dipilih saat membuat
Pengajuan (item dari anggaran, nominal sesuai quotation + lampiran quotation)
   ↓ ditransfer berdasarkan
Pencairan (transfer sesuai total pengajuan)

Tanggal selesai anggaran → acuan batas waktu pembuatan LPJ
```

## 1. Anggaran (Budget)

**Fungsi:** Menentukan **pagu** (batas atas biaya) suatu kegiatan, sekaligus periode kegiatan sebagai acuan LPJ.

**Field tabel `anggaran`:**

- `tahun_anggaran`: FK ke master data **Academic Year**
- `penanggung_jawab` (PJ): FK ke user/pegawai yang bertanggung jawab atas anggaran
- `nama_kegiatan` dan `deskripsi`
- `tanggal_mulai`: tanggal mulai kegiatan
- `tanggal_selesai`: tanggal selesai kegiatan, **acuan kapan LPJ harus dibuat**
- `amount`: **dihitung otomatis** dari total seluruh rincian item, **tidak diinput langsung**

**Rincian anggaran (tabel anak `anggaran_item`):**

- Nama item
- Nominal per unit (mis. per anak)
- Jumlah unit (mis. jumlah anak)
- Subtotal = nominal per unit × jumlah unit

**Aturan:**

- Anggaran dibuat sebagai **daftar rincian item**, bukan satu angka total.
- `amount` anggaran = jumlah semua subtotal item.
- `tanggal_selesai` harus ≥ `tanggal_mulai`.

**Contoh: Persami sekolah**

- Biaya per anak: Rp180.000, jumlah anak: 127
- Total pagu: 180.000 × 127 = **Rp22.860.000**
- Rincian per anak (ilustrasi, angka bukan final):

| Item                   | Per anak | Jumlah anak | Subtotal    |
| ---------------------- | -------- | ----------- | ----------- |
| Makan                  | Rp50.000 | 127         | Rp6.350.000 |
| Ongkos (transport)     | Rp30.000 | 127         | Rp3.810.000 |
| Biaya kegiatan Persami | Rp50.000 | 127         | Rp6.350.000 |

Nilai `amount` yang tersimpan selalu hasil penjumlahan item. Jika item belum mencapai Rp180.000 per anak, sisanya ditambahkan sebagai item lain.

## 2. Pengajuan (Request)

**Fungsi:** Mengajukan penggunaan dana berdasarkan **harga sebenarnya**, yaitu sesuai quotation.

**Aturan:**

- Pengajuan **mengacu ke satu anggaran**.
- Saat membuat pengajuan, **daftar item otomatis muncul** dari rincian yang sudah didefinisikan di anggaran. User tidak mengisi satu angka total.
- Nominal tiap item diisi sesuai harga aktual dari quotation.
- **Wajib melampirkan quotation**.
- Total pengajuan = total dari quotation (jumlah semua item pengajuan).

## 3. Pencairan (Disbursement)

**Fungsi:** Transfer dana berdasarkan pengajuan.

**Aturan:**

- Pencairan bersumber dari pengajuan, dengan nominal sesuai total quotation pada pengajuan tersebut.

## 4. LPJ (Laporan Pertanggungjawaban)

**Aturan yang sudah pasti:**

- `anggaran.tanggal_selesai` menjadi **acuan kapan PJ harus membuat LPJ**.

Detail aturan lain (batas hari, status terlambat, dan sebagainya) belum ditetapkan, lihat bagian konfirmasi di bawah.

## Perbedaan Anggaran vs Pengajuan

|                  | Anggaran                                | Pengajuan                                                    |
| ---------------- | --------------------------------------- | ------------------------------------------------------------ |
| Sifat            | Pagu / biaya atas (rencana)             | Biaya aktual                                                 |
| Dasar nominal    | Rincian item rencana                    | Quotation                                                    |
| Cara input       | Daftar item, `amount` dihitung otomatis | Item dari anggaran muncul otomatis, nominal sesuai quotation |
| Penanggung jawab | Ya (`penanggung_jawab`)                 | Mengikuti anggaran                                           |
| Periode          | `tanggal_mulai` dan `tanggal_selesai`   | Mengikuti anggaran                                           |

## Relasi Tabel

- `anggaran.tahun_anggaran` → `academic_year.id`
- `anggaran.penanggung_jawab` → `users.id` (atau tabel pegawai)
- `anggaran_item.anggaran_id` → `anggaran.id`
- `pengajuan.anggaran_id` → `anggaran.id`
- `pengajuan_item.anggaran_item_id` → `anggaran_item.id`
- `pengajuan.quotation`: lampiran file
- `pencairan.pengajuan_id` → `pengajuan.id`

## Hal yang Perlu Dikonfirmasi

1. **Batas LPJ:** apakah deadline LPJ = `tanggal_selesai` itu sendiri, atau `tanggal_selesai` + N hari (berapa hari)?
2. **Modul LPJ:** apakah LPJ perlu modul/tabel sendiri sekarang, atau cukup menampilkan deadline dan pengingat dulu?
3. **Pagu:** apakah total pengajuan boleh melebihi `amount` anggaran? Jika tidak, perlu validasi `total pengajuan ≤ amount anggaran` (dan per item: `nominal pengajuan_item ≤ subtotal anggaran_item`).
