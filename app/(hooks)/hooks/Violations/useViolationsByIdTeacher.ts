"use client";

import { ViolationTypes } from "@/app/(types)";

import { apiGet } from "@/lib/apiClients";
import { useQuery } from "@tanstack/react-query";

export const useGetViolationsByIdTeacher = (id: string) => {
  return useQuery({
    queryKey: ["violations", "teacher", id],
    queryFn: async () => {
      const res = await apiGet<ViolationTypes[]>(
        `/api/violations/teacher/${id}`,
      );
      return res.data;
    },
    enabled: !!id,
  });
};
