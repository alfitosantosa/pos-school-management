"use client";
import { betterauthUser } from "@/types/betterauth-types";
import { apiGet } from "@/lib/api/apiClients";
import { useQuery } from "@tanstack/react-query";

export const useGetBetterAuth = () => {
  return useQuery({
    queryKey: ["betterauth"],
    queryFn: async () => {
      try {
        const res = await apiGet<betterauthUser[]>("/api/betterauth/users");
        return res.data;
      } catch (error) {
        console.error(error);
      }
    },
  });
};
