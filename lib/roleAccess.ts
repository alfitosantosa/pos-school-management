/**
 * Pencocokan nama role yang toleran terhadap varian nama.
 * "Bendahara Pemasukan" dan "Bendahara Pengeluaran" sama-sama terhitung bendahara.
 */
const norm = (role?: string | null) => (role ?? "").trim().toLowerCase();

export const isBendaharaRole = (role?: string | null) =>
  norm(role).startsWith("bendahara");

/** Role admin sistem. "Admin Keuangan" sengaja TIDAK termasuk: wewenangnya modul pengeluaran. */
export const isSystemAdminRole = (role?: string | null) =>
  ["admin", "super admin"].includes(norm(role));

/** Bendahara pemasukan (atau bendahara generik lama). Bendahara Pengeluaran tidak termasuk. */
export const isIncomeTreasurerRole = (role?: string | null) => {
  const value = norm(role);
  return value.startsWith("bendahara") && !value.includes("pengeluaran");
};

/** Halaman pemasukan: admin sistem atau bendahara pemasukan. */
export const canAccessIncomePage = (role?: string | null) =>
  isSystemAdminRole(role) || isIncomeTreasurerRole(role);

/** Akun orang tua (portal pembayaran anak). */
export const isParentRole = (role?: string | null) => {
  const value = norm(role);
  return value.includes("parent") || value.includes("orang tua");
};
