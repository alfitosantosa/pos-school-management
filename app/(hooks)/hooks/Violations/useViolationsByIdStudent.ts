"use client";

import { ViolationTypes } from "@/app/(types)";

import { apiGet } from "@/lib/apiClients";
import { useQuery } from "@tanstack/react-query";

export const useGetViolationsByIdStudent = (id: string) => {
  return useQuery({
    queryKey: ["violations", "student", id],
    queryFn: async () => {
      const res = await apiGet<ViolationTypes[]>(
        `/api/violations/student/${id}`,
      );
      return res.data;
    },
    enabled: !!id,
  });
};
