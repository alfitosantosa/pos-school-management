"use client";

import { apiGet, apiPost, apiPut } from "@/lib/api/apiClients";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type ParentChild = {
  id: string;
  name: string;
  nisn?: string | null;
  majorId?: string | null;
  class?: { name: string } | null;
  major?: { id: string; name: string } | null;
  unpaidCount: number;
  unpaidTotal: number;
};

export type ParentBill = {
  id: string;
  name: string;
  month: string;
  year: string;
  skuType: string;
  subtotal: number | string;
  isPaid: boolean;
  PaymentType?: { id: string; name: string } | null;
  parentPaymentRequestItems?: Array<{
    requestId: string;
    request: { id: string; status: string };
  }>;
};

export type ParentBank = {
  id: string;
  accountBank: string;
  accountName: string;
  accountNumber: string;
  majorId: string;
};

export type ParentPaymentRequest = {
  id: string;
  parentId: string;
  studentId: string;
  majorId: string;
  accountBankId: string;
  simulatedOrderId?: string | null;
  channel: string;
  totalAmount: number | string;
  status: string;
  bankRef?: string | null;
  notes?: string | null;
  reviewNotes?: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  student?: { id: string; name: string; nisn?: string | null };
  parent?: {
    id: string;
    name: string;
    email?: string | null;
    parentPhone?: string | null;
  };
  reviewer?: { id: string; name: string } | null;
  accountBank?: ParentBank | null;
  items: Array<{
    id: string;
    paymentItemId: string;
    amountSnapshot: number | string;
    paymentItem?: {
      id: string;
      name: string;
      month: string;
      year: string;
      subtotal: number | string;
      isPaid: boolean;
    };
  }>;
  proofs: Array<{
    id: string;
    fileUrl: string;
    fileName: string;
    mimeType: string;
    size: number;
  }>;
  payment?: { id: string; receiptNumber: string; status: string } | null;
};

export type ParentPayment = {
  id: string;
  studentId: string;
  amount: number | string;
  status: string;
  notes?: string | null;
  bankRef?: string | null;
  paymentDate: string;
  transferDate?: string | null;
  receiptNumber: string;
  month: string;
  createdAt: string;
  accountBank?: ParentBank | null;
  createdBy?: { name: string } | null;
  student?: {
    id: string;
    name: string;
    nisn?: string | null;
    address?: string | null;
    parentPhone?: string | null;
    email?: string | null;
    class?: { name: string } | null;
  } | null;
  major?: {
    id: string;
    name: string;
    code?: string | null;
    phone?: string | null;
    address?: string | null;
    adminName?: string | null;
    signatureUrl?: string | null;
  } | null;
  paymentItems: Array<{
    id: string;
    name: string;
    amount: number | string;
    subtotal: number | string;
    quantity: number | string;
    month: string;
    year: string;
    skuType: string;
    isPaid: boolean;
  }>;
};

export type ParentAccount = {
  id: string;
  userId?: string | null;
  name: string;
  email?: string | null;
  parentPhone?: string | null;
  relation?: string | null;
  isActive?: boolean;
  studentIds: string[];
  children: Array<{
    id: string;
    name: string;
    nisn?: string | null;
    class?: { name: string } | null;
    major?: { id: string; name: string } | null;
  }>;
  user?: { id: string; email: string; banned?: boolean | null } | null;
};

async function uploadProof(requestId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`/api/parent/payment-requests/${requestId}/proof`, {
    method: "POST",
    body: formData,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Gagal mengunggah bukti transfer";
    throw new Error(message);
  }
  return data as ParentPaymentRequest;
}

export const useGetParentChildren = () =>
  useQuery({
    queryKey: ["parentChildren"],
    queryFn: async () => {
      const res = await apiGet<ParentChild[]>("/api/parent/children");
      return res.data;
    },
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });

export const useGetParentBills = (studentId: string) =>
  useQuery({
    queryKey: ["parentBills", studentId],
    queryFn: async () => {
      const res = await apiGet<{
        student: { id: string; name: string; majorId?: string; class?: { name: string } | null };
        items: ParentBill[];
        accountBanks: ParentBank[];
      }>(`/api/parent/children/${studentId}/bills`);
      return res.data;
    },
    enabled: !!studentId,
    staleTime: 30_000,
    gcTime: 10 * 60_000,
  });

export const useGetParentPaymentRequests = () =>
  useQuery({
    queryKey: ["parentPaymentRequests"],
    queryFn: async () => {
      const res = await apiGet<ParentPaymentRequest[]>(
        "/api/parent/payment-requests",
      );
      return res.data;
    },
    staleTime: 30_000,
    gcTime: 10 * 60_000,
  });

export const useGetParentPayments = (studentId: string) =>
  useQuery({
    queryKey: ["parentPayments", studentId],
    queryFn: async () => {
      const res = await apiGet<ParentPayment[]>(
        `/api/parent/children/${studentId}/payments`,
      );
      return res.data;
    },
    enabled: !!studentId,
    staleTime: 30_000,
    gcTime: 10 * 60_000,
  });

export const useCreateParentPaymentRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      studentId: string;
      paymentItemIds: string[];
      accountBankId: string;
      channel?: string;
      simulatedOrderId?: string;
    }) => {
      const res = await apiPost<ParentPaymentRequest>(
        "/api/parent/payment-requests",
        data,
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parentPaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentBills"] });
      queryClient.invalidateQueries({ queryKey: ["parentChildren"] });
    },
  });
};

export const useUploadParentPaymentProof = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, file }: { requestId: string; file: File }) =>
      uploadProof(requestId, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parentPaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentBills"] });
      queryClient.invalidateQueries({ queryKey: ["parentChildren"] });
    },
  });
};

export const useCancelParentPaymentRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiPost(`/api/parent/payment-requests/${id}/cancel`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parentPaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentBills"] });
      queryClient.invalidateQueries({ queryKey: ["parentChildren"] });
    },
  });
};

export const useGetParentAccounts = () =>
  useQuery({
    queryKey: ["parentAccounts"],
    queryFn: async () => {
      const res = await apiGet<{
        accounts: ParentAccount[];
        students: Array<{
          id: string;
          name: string;
          nisn?: string | null;
          majorId?: string | null;
          class?: { name: string } | null;
          major?: { id: string; name: string } | null;
        }>;
      }>("/api/income/parent-accounts");
      return res.data;
    },
  });

export const useCreateParentAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      name: string;
      email: string;
      password: string;
      parentPhone?: string;
      relation?: string;
      studentIds: string[];
    }) => {
      const res = await apiPost("/api/income/parent-accounts", data);
      return res.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["parentAccounts"] }),
  });
};

export const useUpdateParentAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      name: string;
      email?: string;
      parentPhone?: string;
      relation?: string;
      isActive?: boolean;
      studentIds?: string[];
    }) => {
      const res = await apiPut(`/api/income/parent-accounts/${id}`, data);
      return res.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["parentAccounts"] }),
  });
};

export const useResetParentAccountPassword = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, password }: { id: string; password: string }) => {
      const res = await apiPost(
        `/api/income/parent-accounts/${id}/reset-password`,
        { password },
      );
      return res.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["parentAccounts"] }),
  });
};

export const useGetIncomePaymentRequests = () =>
  useQuery({
    queryKey: ["incomePaymentRequests"],
    queryFn: async () => {
      const res = await apiGet<ParentPaymentRequest[]>(
        "/api/income/payment-requests",
      );
      return res.data;
    },
    staleTime: 30_000,
    gcTime: 10 * 60_000,
  });

export const useApprovePaymentRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      bankRef,
    }: {
      id: string;
      bankRef?: string;
    }) => {
      const res = await apiPost(
        `/api/income/payment-requests/${id}/approve`,
        bankRef?.trim() ? { bankRef: bankRef.trim() } : {},
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incomePaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentPaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentPayments"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["payments-by-date"] });
      queryClient.invalidateQueries({ queryKey: ["paymentItems"] });
      queryClient.invalidateQueries({ queryKey: ["unpaid-students"] });
    },
  });
};

export const useCancelPaymentRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiPost(`/api/income/payment-requests/${id}/cancel`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incomePaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentPaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentBills"] });
      queryClient.invalidateQueries({ queryKey: ["parentChildren"] });
    },
  });
};

export const useRejectPaymentRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await apiPost(`/api/income/payment-requests/${id}/reject`, {
        reason,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incomePaymentRequests"] });
      queryClient.invalidateQueries({ queryKey: ["parentPaymentRequests"] });
    },
  });
};
