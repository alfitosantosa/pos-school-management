// app/api/users/route.ts

"use client";

import { UserDataTypes } from "@/types";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api/apiClients";
import type { PaginationResponse } from "@/lib/api/pagination";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useGetUsers = () => {
  return useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      try {
        const res = await apiGet<UserDataTypes[]>("/api/userdata");
        return res.data;
      } catch (error) {
        console.error(error);
      }
    },
  });
};

export type UsersQueryParams = {
  page: number;
  limit: number;
  search?: string;
  role?: string;
  className?: string;
  major?: string;
  tahfidzGroup?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
};

export const useGetUsersPaginated = ({
  page,
  limit,
  ...filters
}: UsersQueryParams) => {
  return useQuery({
    queryKey: ["users", "paginated", { page, limit, ...filters }],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit };
      if (filters.search) params.search = filters.search;
      if (filters.role) params.role = filters.role;
      if (filters.className) params.class = filters.className;
      if (filters.major) params.major = filters.major;
      if (filters.tahfidzGroup) params.tahfidzGroup = filters.tahfidzGroup;
      if (filters.sortBy) params.sortBy = filters.sortBy;
      if (filters.sortDir) params.sortDir = filters.sortDir;

      const res = await apiGet<PaginationResponse<UserDataTypes>>(
        "/api/userdata",
        { params },
      );
      return res.data;
    },
    // Keep the old page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
};

export const useCreateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => {
      const res = await apiPost("/api/userdata", data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

export const useUpdateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => {
      const res = await apiPut("/api/userdata", data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

export const useDeleteUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiDelete(`/api/userdata/`, {
        body: JSON.stringify({ id }),
        headers: {
          "Content-Type": "application/json",
        },
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

export const useGetUserById = (id: string) => {
  return useQuery({
    queryKey: ["users", id],
    queryFn: async () => {
      try {
        const res = await apiGet<UserDataTypes[]>(`/api/userdata/id/${id}`);
        return res.data;
      } catch (error) {
        console.error(error);
      }
    },
    enabled: !!id, // Only run query if id exists
  });
};
