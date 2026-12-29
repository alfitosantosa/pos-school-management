import { apiGet } from "@/lib/api/apiClients";
import { PaymentItemsTypes } from "@/types";
import type { PaginationResponse } from "@/lib/api/pagination";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

export type PaymentItemsPageResponse = PaginationResponse<PaymentItemsTypes> & {
  summary: {
    totalItems: number;
    paidCount: number;
    unpaidCount: number;
    totalSubtotal: number;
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

export type PaymentItemsFilters = {
  fromdate?: Date;
  todate?: Date;
  majorId?: string;
  search?: string;
  classId?: string;
  isPaid?: boolean;
  skuType?: string;
  month?: string;
  year?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
};

function buildFilterParams(filters: PaymentItemsFilters) {
  const range = toDateRange(filters.fromdate, filters.todate);
  const params: Record<string, string | number | boolean> = {};
  if (range) {
    params.fromdate = range.from;
    params.todate = range.to;
  }
  if (filters.majorId) params.majorId = filters.majorId;
  if (filters.search) params.search = filters.search;
  if (filters.classId) params.classId = filters.classId;
  if (filters.isPaid !== undefined) params.isPaid = filters.isPaid;
  if (filters.skuType) params.skuType = filters.skuType;
  if (filters.month) params.month = filters.month;
  if (filters.year) params.year = filters.year;
  if (filters.sortBy) params.sortBy = filters.sortBy;
  if (filters.sortDir) params.sortDir = filters.sortDir;
  return params;
}

export const usePaymentsItemsByDatePaginated = ({
  fromdate,
  todate,
  majorId,
  page,
  limit,
  search,
  classId,
  isPaid,
  skuType,
  month,
  year,
  sortBy,
  sortDir,
}: PaymentItemsFilters & { page: number; limit: number }) => {
  const range = toDateRange(fromdate, todate);

  return useQuery({
    queryKey: [
      "payments-items-by-date",
      "paginated",
      range?.from,
      range?.to,
      majorId,
      page,
      limit,
      search,
      classId,
      isPaid,
      skuType,
      month,
      year,
      sortBy,
      sortDir,
    ],
    queryFn: async () => {
      const params = buildFilterParams({
        fromdate,
        todate,
        majorId,
        search,
        classId,
        isPaid,
        skuType,
        month,
        year,
        sortBy,
        sortDir,
      });
      params.page = page;
      params.limit = limit;

      const response = await apiGet<PaymentItemsPageResponse>(
        "/api/payment/items/filterdate",
        { params },
      );
      return response.data;
    },
    placeholderData: keepPreviousData,
  });
};

/**
 * Export must follow the table filters, not just the visible page.
 * Without `page`, the API returns every matching row.
 */
export async function fetchAllPaymentItemsForExport(
  filters: PaymentItemsFilters,
): Promise<PaymentItemsTypes[]> {
  const params = buildFilterParams(filters);

  const response = await apiGet<PaymentItemsTypes[]>(
    "/api/payment/items/filterdate",
    { params },
  );
  if (!Array.isArray(response.data)) {
    throw new Error(
      (response.data as { error?: string } | null)?.error ??
        "Gagal memuat data export",
    );
  }
  return response.data;
}

export const usePaymentsItemsByDate = ({
  fromdate,
  todate,
  majorId,
  status,
  isPaid,
  skuType,
}: {
  fromdate?: Date;
  todate?: Date;
  majorId?: string;
  status?: string;
  isPaid?: boolean;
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
      "payments-items-by-date",
      fromdateStr,
      todateStr,
      majorId,
      status,
      isPaid,
      skuType,
    ],
    queryFn: async () => {
      // Build params object, only include if exists
      const params: Record<string, string> = {};

      // Jika ada date range, tambahkan ke params
      if (normalizedFromDate && normalizedToDate && fromdateStr && todateStr) {
        params.fromdate = fromdateStr;
        params.todate = todateStr;
      }

      if (majorId) {
        params.majorId = majorId;
      }
      if (status) {
        params.status = status;
      }
      if (skuType) {
        params.skuType = skuType;
      }
      if (isPaid !== undefined) {
        params.isPaid = String(isPaid);
      }

      const response = await apiGet<PaymentItemsTypes[]>(
        "/api/payment/items/filterdate",
        { params },
      );
      return response.data;
    },
    // API menolak (400) kalau salah satu tanggal kosong — mis. saat user baru
    // klik tanggal awal di picker. Jangan fetch dulu supaya data lama tetap
    // tampil daripada tabel jadi kosong.
    enabled: !!fromdate && !!todate,
    // Tanggal berubah → tetap tampilkan data lama supaya halaman tidak
    // unmount skeleton (yang menutup popover kalender saat memilih tanggal).
    placeholderData: keepPreviousData,
  });
};

export const usePaymentsItemsDashboardByDate = ({
  fromdate,
  todate,
  majorId,
  status,
  isPaid,
  skuType,
}: {
  fromdate?: Date;
  todate?: Date;
  majorId?: string;
  status?: string;
  isPaid?: boolean;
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
      "payments-items-dashboard",
      fromdateStr,
      todateStr,
      majorId,
      status,
      isPaid,
      skuType,
    ],
    queryFn: async () => {
      // Build params object, only include if exists
      const params: Record<string, string> = {};

      // Jika ada date range, tambahkan ke params
      if (normalizedFromDate && normalizedToDate && fromdateStr && todateStr) {
        params.fromdate = fromdateStr;
        params.todate = todateStr;
      }

      if (majorId) {
        params.majorId = majorId;
      }
      if (status) {
        params.status = status;
      }
      if (skuType) {
        params.skuType = skuType;
      }
      if (isPaid !== undefined) {
        params.isPaid = String(isPaid);
      }

      const response = await apiGet("/api/payment/items/chart", { params });
      return response.data;
    },
    // Selalu enabled
    enabled: true,
    // Tanggal berubah → tetap tampilkan data lama supaya halaman tidak
    // unmount skeleton (yang menutup popover kalender saat memilih tanggal).
    placeholderData: keepPreviousData,
  });
};
