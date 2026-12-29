// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- bun:test types are provided by the bun runtime, not @types/node.
// @ts-nocheck
import { describe, expect, test } from "bun:test";
import { formatRupiah, money, parseRupiahInput } from "./money";
import { categoryLabel, hasExpenseRole } from "./constants";
import { isIncomeTreasurerRole, isSystemAdminRole } from "@/lib/auth/roleAccess";

describe("expense money helpers", () => {
  test("formats rupiah without decimals", () => {
    const compact = (value: string | number | null | undefined) =>
      formatRupiah(value).replace(/\s/g, "");
    expect(compact(0)).toBe("Rp0");
    expect(compact(1_250_000)).toBe("Rp1.250.000");
    expect(compact(null)).toBe("Rp0");
    expect(compact(Number.NaN)).toBe("Rp0");
  });

  test("parses formatted rupiah input", () => {
    expect(parseRupiahInput("Rp 1.250.000")).toBe(1_250_000);
    expect(parseRupiahInput("1250000")).toBe(1_250_000);
    expect(parseRupiahInput("")).toBe(0);
    expect(parseRupiahInput("abc")).toBe(0);
    expect(parseRupiahInput(-5000)).toBe(-5000);
  });

  test("rounds money without floating point artefacts", () => {
    expect(money(0.1 + 0.2)).toBe(0.3);
    expect(money(100.005)).toBe(100.01);
    expect(money(1999.999)).toBe(2000);
  });
});

describe("role and category helpers", () => {
  test("matches expense roles case-insensitively with whitespace", () => {
    expect(
      hasExpenseRole("  Bendahara Pengeluaran ", ["bendahara pengeluaran"]),
    ).toBe(true);
    expect(hasExpenseRole("Direktur", ["direktur"])).toBe(true);
    expect(hasExpenseRole(null, ["direktur"])).toBe(false);
  });

  test("income access rejects expense-only roles", () => {
    expect(isSystemAdminRole("Super Admin")).toBe(true);
    expect(isIncomeTreasurerRole("Bendahara Pemasukan")).toBe(true);
    expect(isIncomeTreasurerRole("Bendahara Pengeluaran")).toBe(false);
    expect(isIncomeTreasurerRole("Admin Keuangan")).toBe(false);
  });

  test("translates known categories and keeps custom values", () => {
    expect(categoryLabel("Operations")).toBe("Operasional");
    expect(categoryLabel("Custom")).toBe("Custom");
  });
});
