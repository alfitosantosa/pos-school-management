"use client";
import { UserDataTypes } from "@/app/(types)";
import { apiGet } from "@/lib/apiClients";
import { useQuery } from "@tanstack/react-query";

export const useGetStudents = (enabled = true) => {
  return useQuery({
    queryKey: ["students"],
    queryFn: async () => {
      try {
        const res = await apiGet<UserDataTypes[]>("/api/students");
        return res.data;
      } catch (error) {
        console.error(error);
      }
    },
    enabled,
  });
};

export const useGetStudentByIdTahfidzGroup = (id: string) => {
  return useQuery({
    queryKey: ["students-by-tahfidz-group", id],
    queryFn: async () => {
      try {
        const res = await apiGet<UserDataTypes[]>(
          `/api/students/tahfidzgroup/${id}`,
        );
        return res.data;
      } catch (error) {
        console.error(error);
      }
    },
    enabled: !!id,
  });
};
