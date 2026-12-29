import { PaymentData } from "@/types";
import { apiGet } from "@/lib/api/apiClients";
import type { PaginationResponse } from "@/lib/api/pagination";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

export type PaymentsPageResponse = PaginationResponse<PaymentData> & {
  summary: {
    totalPayments: number;
    paidCount: number;
    pendingCount: number;
    totalPaid: number;
  };
};

function toDateRange(fromdate?: Date, todate?: Date) {
  if (!fromdate || !todate) return null;
  const from = new Date(fromdate);
  const to = new Date(todate);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  const format = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return { from: format(from), to: format(to) };
}

export type PaymentsFilters = {
  fromdate?: Date;
  todate?: Date;
  majorId?: string;
  search?: string;
  status?: string;
  month?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
};

function buildFilterParams(filters: PaymentsFilters) {
  const range = toDateRange(filters.fromdate, filters.todate);
  if (!range) return null;

  const params: Record<string, string | number> = {
    fromdate: range.from,
    todate: range.to,
  };
  if (filters.majorId) params.majorId = filters.majorId;
  if (filters.search) params.search = filters.search;
  if (filters.status) params.status = filters.status;
  if (filters.month) params.month = filters.month;
  if (filters.sortBy) params.sortBy = filters.sortBy;
  if (filters.sortDir) params.sortDir = filters.sortDir;
  return params;
}

export const usePaymentsByDatePaginated = ({
  fromdate,
  todate,
  majorId,
  page,
  limit,
  search,
  status,
  month,
  sortBy,
  sortDir,
}: PaymentsFilters & { page: number; limit: number }) => {
  const range = toDateRange(fromdate, todate);

  return useQuery({
    queryKey: [
      "payments-by-date",
      "paginated",
      range?.from,
      range?.to,
      majorId,
      page,
      limit,
      search,
      status,
      month,
      sortBy,
      sortDir,
    ],
    queryFn: async () => {
      const params = buildFilterParams({
        fromdate,
        todate,
        majorId,
        search,
        status,
        month,
        sortBy,
        sortDir,
      })!;
      params.page = page;
      params.limit = limit;

      const response = await apiGet<PaymentsPageResponse>(
        "/api/payment/filterdate",
        { params },
      );
      return response.data;
    },
    enabled: !!range,
    placeholderData: keepPreviousData,
  });
};

/**
 * Export must follow the table filters, not just the visible page.
 * Without `page`, the API returns every matching row.
 */
export async function fetchAllPaymentsForExport(
  filters: PaymentsFilters,
): Promise<PaymentData[]> {
  const params = buildFilterParams(filters);
  if (!params) throw new Error("Rentang tanggal wajib diisi");

  const response = await apiGet<PaymentData[]>("/api/payment/filterdate", {
    params,
  });
  if (!Array.isArray(response.data)) {
    throw new Error(
      (response.data as { error?: string } | null)?.error ??
        "Gagal memuat data export",
    );
  }
  return response.data;
}

export const usePaymentsByDate = ({
  fromdate,
  todate,
  majorId,
}: {
  fromdate?: Date;
  todate?: Date;
  majorId?: string;
}) => {
  // Format tanggal ke YYYY-MM-DD menggunakan timezone lokal
  const formatLocalDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Normalisasi waktu: set fromdate ke awal hari (00:00:00.000) dan todate ke akhir hari (23:59:59.999)
  const normalizedFromDate = fromdate ? new Date(fromdate) : undefined;
  const normalizedToDate = todate ? new Date(todate) : undefined;

  if (normalizedFromDate) {
    normalizedFromDate.setHours(0, 0, 0, 0);
  }
  if (normalizedToDate) {
    normalizedToDate.setHours(23, 59, 59, 999);
  }

  const fromdateStr = normalizedFromDate
    ? formatLocalDate(normalizedFromDate)
    : undefined;
  const todateStr = normalizedToDate
    ? formatLocalDate(normalizedToDate)
    : undefined;

  return useQuery({
    queryKey: ["payments-by-date", fromdateStr, todateStr, majorId],
    queryFn: async () => {
      // Jika tidak ada date range, return empty array
      if (
        !normalizedFromDate ||
        !normalizedToDate ||
        !fromdateStr ||
        !todateStr
      ) {
        return [];
      }

      // Build params object, only include majorId if it exists
      const params: Record<string, string> = {
        fromdate: fromdateStr,
        todate: todateStr,
      };

      if (majorId) {
        params.majorId = majorId;
      }

      const response = await apiGet<PaymentData[]>("/api/payment/filterdate", {
        params,
      });
      return response.data;
    },
    // ✅ FIX: Enable query when dates are available
    enabled: !!fromdateStr && !!todateStr,
    // Tanggal berubah → tetap tampilkan data lama supaya halaman tidak
    // unmount skeleton (yang menutup popover kalender saat memilih tanggal).
    placeholderData: keepPreviousData,
    staleTime: 60_000, // 1 minute
    gcTime: 300_000, // 5 minutes
  });
};

export const usePaymentsDashboardByDate = ({
  fromdate,
  todate,
  majorId,
  skuType,
}: {
  fromdate?: Date;
  todate?: Date;
  majorId?: string;
  skuType?: string;
}) => {
  // Format tanggal ke YYYY-MM-DD menggunakan timezone lokal
  const formatLocalDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Normalisasi waktu: set fromdate ke awal hari (00:00:00.000) dan todate ke akhir hari (23:59:59.999)
  const normalizedFromDate = fromdate ? new Date(fromdate) : undefined;
  const normalizedToDate = todate ? new Date(todate) : undefined;

  if (normalizedFromDate) {
    normalizedFromDate.setHours(0, 0, 0, 0);
  }
  if (normalizedToDate) {
    normalizedToDate.setHours(23, 59, 59, 999);
  }

  const fromdateStr = normalizedFromDate
    ? formatLocalDate(normalizedFromDate)
    : undefined;
  const todateStr = normalizedToDate
    ? formatLocalDate(normalizedToDate)
    : undefined;

  return useQuery({
    queryKey: [
      "payments-dashboard-chart",
      fromdateStr,
      todateStr,
      majorId,
      skuType,
    ],
    queryFn: async () => {
      // Jika tidak ada date range, return empty dashboard data
      if (
        !normalizedFromDate ||
        !normalizedToDate ||
        !fromdateStr ||
        !todateStr
      ) {
        return {
          summary: { total: 0, sumTransaction: 0 },
          yearMonthly: [],
          byMajor: [],
          byMajorMonthly: [],
        };
      }

      // Build params object, only include majorId if it exists
      const params: Record<string, string> = {
        fromdate: fromdateStr,
        todate: todateStr,
      };

      if (majorId) {
        params.majorId = majorId;
      }
      if (skuType) {
        params.skuType = skuType;
      }

      const response = await apiGet("/api/payment/chart", { params });
      return response.data;
    },
    // Selalu enabled, tapi return empty dashboard data jika tidak ada date
    enabled: true,
    // Tanggal berubah → tetap tampilkan data lama supaya halaman tidak
    // unmount skeleton (yang menutup popover kalender saat memilih tanggal).
    placeholderData: keepPreviousData,
  });
};
