"use client";

import type {
  ExpenseBudgetAccount,
  ExpenseBudgetInput,
  ExpenseUnitCap,
  ExpenseDashboardResult,
  ExpenseDecisionInput,
  ExpenseDisbursementInput,
  ExpenseLpjInput,
  ExpenseListResponse,
  ExpenseReceiptInput,
  ExpenseRequestDetail,
  ExpenseReportFilters,
  ExpenseReportResult,
  ExpenseRequestInput,
  ExpenseSettings,
  ExpenseSettlementInput,
  ExpenseSummary,
  ExpenseUploadResult,
} from "@/app/(types)/types/expense-types";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/apiClients";
import { MAX_ATTACHMENT_SIZE } from "@/lib/expense/constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

type MutResponse<T = unknown> = { success: boolean; data: T; message?: string };

const readError = (payload: unknown) => {
  const message =
    (payload as { message?: string; error?: string } | null)?.message ??
    (payload as { error?: string } | null)?.error;
  return new Error(message || "Terjadi kesalahan");
};

/**
 * Unggah satu berkas (JPG/PNG/PDF, maks 1 MB) melalui route server terautentikasi.
 */
export async function uploadExpenseFile(
  file: File,
): Promise<ExpenseUploadResult> {
  if (file.size > MAX_ATTACHMENT_SIZE)
    throw new Error(
      `Ukuran file maksimal ${Math.round(MAX_ATTACHMENT_SIZE / 1024 / 1024)} MB`,
    );

  const form = new FormData();
  form.append("file", file, file.name || "bukti");
  const response = await fetch("/api/expense/upload", {
    method: "POST",
    body: form,
  });
  const data = (await response.json().catch(() => null)) as
    (ExpenseUploadResult & { message?: string; error?: string }) | null;
  if (!response.ok) {
    throw new Error(data?.message || data?.error || "Gagal mengunggah berkas");
  }
  if (!data?.url)
    throw new Error("URL berkas tidak ditemukan pada respons server");

  return {
    key: data.key ?? data.url,
    fileName: data.fileName ?? file.name ?? "bukti",
    mimeType: data.mimeType ?? file.type,
    size: data.size ?? file.size,
    url: data.url,
  };
}

export interface ExpenseListFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  category?: string;
  unit?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export const useExpenseRequests = (filters: ExpenseListFilters = {}) => {
  return useQuery({
    queryKey: ["expense-requests", filters],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        page: filters.page ?? 1,
        limit: filters.limit ?? 20,
      };
      if (filters.search) params.search = filters.search;
      if (filters.status) params.status = filters.status;
      if (filters.category) params.category = filters.category;
      if (filters.unit) params.unit = filters.unit;
      if (filters.sortBy) params.sortBy = filters.sortBy;
      if (filters.sortDir) params.sortDir = filters.sortDir;

      const response = await apiGet<ExpenseListResponse>(
        "/api/expense/requests",
        { params },
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data;
    },
    placeholderData: keepPreviousData,
  });
};

export const useExpenseRequest = (id?: string) => {
  return useQuery({
    queryKey: ["expense-request", id],
    queryFn: async () => {
      const response = await apiGet<ExpenseRequestDetail>(
        `/api/expense/requests/${id}`,
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data;
    },
    enabled: !!id,
  });
};

export const useExpenseSummary = () => {
  return useQuery({
    queryKey: ["expense-summary"],
    queryFn: async () => {
      const response = await apiGet<ExpenseSummary>("/api/expense/summary");
      if (response.status >= 400) throw readError(response.data);
      return response.data;
    },
  });
};

function useExpenseMutation<TInput, TResult = unknown>(
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ["expense-requests"] });
      queryClient.invalidateQueries({ queryKey: ["expense-summary"] });
      queryClient.invalidateQueries({ queryKey: ["expense-budgets"] });
      const id = (input as { id?: string } | undefined)?.id;
      if (id)
        queryClient.invalidateQueries({ queryKey: ["expense-request", id] });
      else queryClient.invalidateQueries({ queryKey: ["expense-request"] });
    },
  });
}

export const useCreateExpenseRequest = () =>
  useExpenseMutation(async (input: ExpenseRequestInput) => {
    const response = await apiPost<MutResponse<{ id: string; number: string }>>(
      "/api/expense/requests",
      input,
    );
    if (response.status >= 400 || !response.data.success)
      throw readError(response.data);
    return response.data.data;
  });

export const useUpdateExpenseRequest = () =>
  useExpenseMutation(
    async ({ id, ...input }: ExpenseRequestInput & { id: string }) => {
      const response = await apiPut<MutResponse<{ id: string }>>(
        `/api/expense/requests/${id}`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useSubmitExpenseRequest = () =>
  useExpenseMutation(async (id: string) => {
    const response = await apiPost<MutResponse>(
      `/api/expense/requests/${id}/submit`,
    );
    if (response.status >= 400 || !response.data.success)
      throw readError(response.data);
    return response.data.data;
  });

export const useDecideExpenseRequest = () =>
  useExpenseMutation(
    async ({ id, ...input }: ExpenseDecisionInput & { id: string }) => {
      const response = await apiPost<MutResponse>(
        `/api/expense/requests/${id}/decision`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useRecordDisbursement = () =>
  useExpenseMutation(
    async ({ id, ...input }: ExpenseDisbursementInput & { id: string }) => {
      const response = await apiPost<MutResponse>(
        `/api/expense/requests/${id}/disbursements`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useAddReceipt = () =>
  useExpenseMutation(
    async ({ id, ...input }: ExpenseReceiptInput & { id: string }) => {
      const response = await apiPost<MutResponse>(
        `/api/expense/requests/${id}/receipts`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useVerifyReceipt = () =>
  useExpenseMutation(
    async ({
      id,
      receiptId,
      status,
      note,
    }: {
      id: string;
      receiptId: string;
      status: "VALID" | "NEED_FIX";
      note?: string;
    }) => {
      const response = await apiPut<MutResponse>(
        `/api/expense/requests/${id}/receipts/${receiptId}`,
        { status, note },
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useAddSettlement = () =>
  useExpenseMutation(
    async ({ id, ...input }: ExpenseSettlementInput & { id: string }) => {
      const response = await apiPost<MutResponse>(
        `/api/expense/requests/${id}/settlements`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useSaveExpenseLpj = () =>
  useExpenseMutation(
    async ({ id, ...input }: ExpenseLpjInput & { id: string }) => {
      const response = await apiPost<MutResponse>(
        `/api/expense/requests/${id}/lpj`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useDecideExpenseLpj = () =>
  useExpenseMutation(
    async ({
      id,
      ...input
    }: {
      id: string;
      decision: "APPROVED" | "REVISION";
      note?: string;
    }) => {
      const response = await apiPut<MutResponse>(
        `/api/expense/requests/${id}/lpj`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useExpenseSettings = () =>
  useQuery({
    queryKey: ["expense-settings"],
    queryFn: async () => {
      const response = await apiGet<ExpenseSettings>("/api/expense/settings");
      if (response.status >= 400) throw readError(response.data);
      return response.data;
    },
    staleTime: 1000 * 60 * 5,
  });

export const useUpdateExpenseSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<ExpenseSettings>) => {
      const response = await apiPut<ExpenseSettings>(
        "/api/expense/settings",
        input,
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["expense-settings"] }),
  });
};

const toDateParam = (date?: Date) => {
  if (!date) return undefined;
  const local = new Date(date);
  return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
};

export const useExpenseDashboard = ({
  from,
  to,
  unit,
}: {
  from?: Date;
  to?: Date;
  unit?: string;
}) => {
  const fromParam = toDateParam(from);
  const toParam = toDateParam(to);
  return useQuery({
    queryKey: ["expense-dashboard", fromParam, toParam, unit],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (fromParam) params.from = fromParam;
      if (toParam) params.to = toParam;
      if (unit) params.unit = unit;
      const response = await apiGet<ExpenseDashboardResult>(
        "/api/expense/dashboard",
        { params },
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data;
    },
    enabled: !!fromParam && !!toParam,
  });
};

export const useExpenseReport = (
  filters: ExpenseReportFilters,
  options: { enabled?: boolean } = { enabled: true },
) =>
  useQuery({
    queryKey: ["expense-report", filters],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      if (filters.unit) params.unit = filters.unit;
      if (filters.category) params.category = filters.category;
      if (filters.search) params.search = filters.search;
      if (filters.status) params.status = filters.status;
      const response = await apiGet<ExpenseReportResult>(
        "/api/expense/reports",
        { params },
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data;
    },
    enabled: options.enabled ?? true,
  });

// ---------------------------------------------------------------------------
// Anggaran (PRD §6 FR-A1..A5)
// ---------------------------------------------------------------------------

export const useExpenseBudgets = (
  filters: { status?: string; academicYear?: string; search?: string } = {},
) =>
  useQuery({
    queryKey: ["expense-budgets", filters],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (filters.status) params.status = filters.status;
      if (filters.academicYear) params.academicYear = filters.academicYear;
      if (filters.search) params.search = filters.search;
      const response = await apiGet<{ data: ExpenseBudgetAccount[] }>(
        "/api/expense/budgets",
        { params },
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data.data;
    },
  });

export const useSelectableBudgets = () =>
  useQuery({
    queryKey: ["expense-budgets", "selectable"],
    queryFn: async () => {
      const response = await apiGet<{ data: ExpenseBudgetAccount[] }>(
        "/api/expense/budgets/selectable",
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data.data;
    },
  });

export const useCreateExpenseBudget = () =>
  useExpenseMutation(async (input: ExpenseBudgetInput) => {
    const response = await apiPost<MutResponse<ExpenseBudgetAccount>>(
      "/api/expense/budgets",
      input,
    );
    if (response.status >= 400 || !response.data.success)
      throw readError(response.data);
    return response.data.data;
  });

export const useUpdateExpenseBudget = () =>
  useExpenseMutation(
    async ({ id, ...input }: ExpenseBudgetInput & { id: string }) => {
      const response = await apiPatch<MutResponse<ExpenseBudgetAccount>>(
        `/api/expense/budgets/${id}`,
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useDeleteExpenseBudget = () =>
  useExpenseMutation(async (id: string) => {
    const response = await apiDelete<MutResponse<{ id: string }>>(
      `/api/expense/budgets/${id}`,
    );
    if (response.status >= 400 || !response.data.success)
      throw readError(response.data);
    return response.data.data;
  });

export const useSubmitExpenseBudget = () =>
  useExpenseMutation(async (id: string) => {
    const response = await apiPost<MutResponse<ExpenseBudgetAccount>>(
      `/api/expense/budgets/${id}/submit`,
    );
    if (response.status >= 400 || !response.data.success)
      throw readError(response.data);
    return response.data.data;
  });

export const useEndorseExpenseBudget = () =>
  useExpenseMutation(
    async ({
      id,
      decision,
      note,
    }: {
      id: string;
      decision: "ENDORSE" | "RETURN";
      note?: string;
    }) => {
      const response = await apiPost<MutResponse<ExpenseBudgetAccount>>(
        `/api/expense/budgets/${id}/endorse`,
        { decision, note },
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useExpenseCaps = (academicYear?: string) =>
  useQuery({
    queryKey: ["expense-caps", academicYear],
    queryFn: async () => {
      const response = await apiGet<{ data: ExpenseUnitCap[] }>(
        "/api/expense/caps",
        { params: academicYear ? { academicYear } : {} },
      );
      if (response.status >= 400) throw readError(response.data);
      return response.data.data;
    },
  });

export const useSetExpenseCap = () =>
  useExpenseMutation(
    async (input: { unit: string; academicYear: string; amount: number }) => {
      const response = await apiPut<MutResponse<ExpenseUnitCap>>(
        "/api/expense/caps",
        input,
      );
      if (response.status >= 400 || !response.data.success)
        throw readError(response.data);
      return response.data.data;
    },
  );

export const useCancelExpenseRequest = () =>
  useExpenseMutation(async ({ id, reason }: { id: string; reason: string }) => {
    const response = await apiPost<MutResponse>(
      `/api/expense/requests/${id}/cancel`,
      { reason },
    );
    if (response.status >= 400 || !response.data.success)
      throw readError(response.data);
    return response.data.data;
  });
