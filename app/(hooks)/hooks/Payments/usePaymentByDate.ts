import { PaymentData } from "@/app/(types)";
import { apiGet } from "@/lib/apiClients";
import type { PaginationResponse } from "@/lib/pagination";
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
  const format = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return { from: format(from), to: format(to) };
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
}: {
  fromdate?: Date;
  todate?: Date;
  majorId?: string;
  page: number;
  limit: number;
  search?: string;
  status?: string;
  month?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}) => {
  const range = toDateRange(fromdate, todate);

  return useQuery({
    queryKey: ["payments-by-date", "paginated", range?.from, range?.to, majorId, page, limit, search, status, month, sortBy, sortDir],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        fromdate: range!.from,
        todate: range!.to,
        page,
        limit,
      };
      if (majorId) params.majorId = majorId;
      if (search) params.search = search;
      if (status) params.status = status;
      if (month) params.month = month;
      if (sortBy) params.sortBy = sortBy;
      if (sortDir) params.sortDir = sortDir;

      const response = await apiGet<PaymentsPageResponse>("/api/payment/filterdate", { params });
      return response.data;
    },
    enabled: !!range,
    placeholderData: keepPreviousData,
  });
};

export const usePaymentsByDate = ({ fromdate, todate, majorId }: { fromdate?: Date; todate?: Date; majorId?: string }) => {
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

  const fromdateStr = normalizedFromDate ? formatLocalDate(normalizedFromDate) : undefined;
  const todateStr = normalizedToDate ? formatLocalDate(normalizedToDate) : undefined;

  return useQuery({
    queryKey: ["payments-by-date", fromdateStr, todateStr, majorId],
    queryFn: async () => {
      // Jika tidak ada date range, return empty array
      if (!normalizedFromDate || !normalizedToDate || !fromdateStr || !todateStr) {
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

      const response = await apiGet<PaymentData[]>("/api/payment/filterdate", { params });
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

export const usePaymentsDashboardByDate = ({ fromdate, todate, majorId }: { fromdate?: Date; todate?: Date; majorId?: string }) => {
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

  const fromdateStr = normalizedFromDate ? formatLocalDate(normalizedFromDate) : undefined;
  const todateStr = normalizedToDate ? formatLocalDate(normalizedToDate) : undefined;

  return useQuery({
    queryKey: ["payments-dashboard-chart", fromdateStr, todateStr, majorId],
    queryFn: async () => {
      // Jika tidak ada date range, return empty dashboard data
      if (!normalizedFromDate || !normalizedToDate || !fromdateStr || !todateStr) {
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
