import type { UserDataTypes } from "@/app/(types)/types/userData";
import { toast } from "sonner";
import * as XLSX from "xlsx";

const fmtDate = (value: string | Date | null | undefined) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const statusLabel = (value?: string | null) => {
  switch ((value ?? "").toLowerCase()) {
    case "active":
      return "Aktif";
    case "inactive":
      return "Tidak Aktif";
    case "graduated":
      return "Lulus";
    default:
      return value || "-";
  }
};

const genderLabel = (value?: string | null) => {
  switch ((value ?? "").toLowerCase()) {
    case "male":
    case "l":
    case "laki-laki":
      return "Laki-laki";
    case "female":
    case "p":
    case "perempuan":
      return "Perempuan";
    default:
      return value || "-";
  }
};

const normalizePhone = (value?: string | null) =>
  (value ?? "").replace(/[\s\-()+]/g, "").trim();

const autoWidth = (rows: unknown[][]) => {
  const widths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, index) => {
      const len = String(cell ?? "").length;
      widths[index] = Math.min(Math.max(widths[index] ?? 10, len + 2), 42);
    });
  }
  return widths.map((wch) => ({ wch }));
};

/**
 * Ekspor seluruh data users ke Excel.
 * Sheet "Akun Parent" mengelompokkan siswa berdasarkan nomor HP orang tua, sehingga
 * satu orang tua yang punya beberapa anak (bisa beda unit/sekolah) menjadi satu baris
 * siap dipakai untuk membuat akun Parent (kolom studentIds = ID semua anak).
 */
export async function exportUsersToExcel(users: UserDataTypes[]) {
  try {
    const userRows = users.map((user, index) => [
      index + 1,
      user.id,
      user.name ?? "-",
      user.email ?? "-",
      user.userId ?? user.user?.id ?? "-",
      user.role?.name ?? "-",
      user.roleId ?? user.role?.id ?? "-",
      user.major?.name ?? "-",
      user.majorId ?? user.major?.id ?? "-",
      user.class?.name ?? "-",
      user.classId ?? user.class?.id ?? "-",
      user.tahfidzGroup?.name ?? "-",
      user.academicYear?.year ?? "-",
      user.academicYearId ?? "-",
      user.nisn ?? "-",
      user.nik ?? "-",
      user.employeeId ?? "-",
      user.position ?? "-",
      genderLabel(user.gender),
      user.birthPlace ?? "-",
      fmtDate(user.birthDate),
      user.address ?? "-",
      user.parentPhone ?? "-",
      (user.studentIds ?? []).join(", ") || "-",
      user.relation ?? "-",
      statusLabel(user.status),
      fmtDate(user.createdAt),
    ]);

    const userHeader = [
      ["Data Users"],
      [`Tanggal ekspor: ${fmtDate(new Date())}`],
      [`Total: ${users.length} user`],
      [],
      [
        "No",
        "ID UserData",
        "Nama",
        "Email",
        "BetterAuth User ID",
        "Role",
        "Role ID",
        "Unit / Sekolah",
        "Unit (Major) ID",
        "Kelas",
        "Kelas ID",
        "Tahfidz Group",
        "Tahun Ajaran",
        "Tahun Ajaran ID",
        "NISN",
        "NIK",
        "ID Pegawai",
        "Jabatan",
        "Jenis Kelamin",
        "Tempat Lahir",
        "Tanggal Lahir",
        "Alamat",
        "Telepon Orang Tua",
        "studentIds (anak)",
        "Relation",
        "Status",
        "Tanggal Dibuat",
      ],
    ];
    const userSheet = XLSX.utils.aoa_to_sheet([...userHeader, ...userRows]);
    userSheet["!cols"] = autoWidth([...userHeader, ...userRows]);

    // Sheet siswa: satu baris per siswa, diurutkan per telepon orang tua lalu unit.
    const students = users
      .filter((user) => (user.role?.name ?? "").toLowerCase() === "student")
      .sort(
        (a, b) =>
          normalizePhone(a.parentPhone).localeCompare(
            normalizePhone(b.parentPhone),
          ) ||
          (a.major?.name ?? "").localeCompare(b.major?.name ?? "") ||
          (a.name ?? "").localeCompare(b.name ?? ""),
      );
    const studentRows = students.map((student, index) => [
      index + 1,
      student.parentPhone ?? "-",
      student.name ?? "-",
      student.id,
      student.nisn ?? "-",
      student.major?.name ?? "-",
      student.majorId ?? student.major?.id ?? "-",
      student.class?.name ?? "-",
      student.classId ?? student.class?.id ?? "-",
      student.tahfidzGroup?.name ?? "-",
      student.academicYear?.year ?? "-",
      statusLabel(student.status),
    ]);
    const studentHeader = [
      ["Data Siswa untuk Akun Parent"],
      [`Tanggal ekspor: ${fmtDate(new Date())}`],
      [
        `Total siswa: ${students.length} · satu baris per siswa, diurutkan per nomor HP orang tua lalu unit`,
      ],
      [],
      [
        "No",
        "Telepon Orang Tua (kunci grouping)",
        "Nama Siswa",
        "ID UserData (untuk studentIds)",
        "NISN",
        "Unit / Sekolah",
        "Unit (Major) ID",
        "Kelas",
        "Kelas ID",
        "Tahfidz Group",
        "Tahun Ajaran",
        "Status",
      ],
    ];
    const studentSheet = XLSX.utils.aoa_to_sheet([
      ...studentHeader,
      ...studentRows,
    ]);
    studentSheet["!cols"] = autoWidth([...studentHeader, ...studentRows]);

    // Sheet akun parent: satu baris per nomor HP orang tua; anak beda unit digabung dalam satu baris.
    const groups = new Map<string, UserDataTypes[]>();
    for (const student of students) {
      const key =
        normalizePhone(student.parentPhone) || `tanpa-hp:${student.id}`;
      const group = groups.get(key);
      if (group) group.push(student);
      else groups.set(key, [student]);
    }
    const parentRows = [...groups.entries()].map(
      ([phoneKey, children], index) => {
        const phone = children[0].parentPhone ?? "";
        const units = [
          ...new Set(children.map((child) => child.major?.name ?? "-")),
        ].join("; ");
        return [
          index + 1,
          "", // Nama Orang Tua — diisi manual
          "", // Email — diisi manual
          phone || "-",
          "Parent",
          children.length,
          children.map((child) => child.name ?? "-").join("; "),
          units,
          children.map((child) => child.id).join(", "),
          children.length > 1
            ? "Ya — 1 akun parent untuk semua anak"
            : "1 anak",
          phoneKey.startsWith("tanpa-hp:") ? "Tanpa nomor HP — cek manual" : "",
        ];
      },
    );
    const parentHeader = [
      ["Template Akun Parent (dikelompokkan per nomor HP orang tua)"],
      [`Tanggal ekspor: ${fmtDate(new Date())}`],
      [
        `Total calon akun parent: ${parentRows.length} · satu baris = satu akun Parent berisi semua anak (boleh beda unit)`,
      ],
      [],
      [
        "No",
        "Nama Orang Tua",
        "Email",
        "Telepon",
        "Role",
        "Jumlah Anak",
        "Nama Anak",
        "Unit Anak",
        "studentIds (isi array studentIds)",
        "Multi-unit",
        "Catatan",
      ],
    ];
    const parentSheet = XLSX.utils.aoa_to_sheet([
      ...parentHeader,
      ...parentRows,
    ]);
    parentSheet["!cols"] = [
      { wch: 4 },
      { wch: 28 },
      { wch: 28 },
      { wch: 20 },
      { wch: 12 },
      { wch: 12 },
      { wch: 40 },
      { wch: 34 },
      { wch: 52 },
      { wch: 30 },
      { wch: 26 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, userSheet, "Data Users");
    XLSX.utils.book_append_sheet(workbook, studentSheet, "Data Siswa");
    XLSX.utils.book_append_sheet(workbook, parentSheet, "Akun Parent");
    XLSX.writeFile(
      workbook,
      `Data-Users-${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
    toast.success(
      `Data ${users.length} user diekspor (${parentRows.length} calon akun parent)`,
    );
  } catch (error) {
    toast.error(
      `Gagal mengekspor Excel: ${error instanceof Error ? error.message : "tidak diketahui"}`,
    );
  }
}
