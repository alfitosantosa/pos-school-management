"use client";

import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import { Card, CardTitle } from "@/components/expense/ui";
import { useSession } from "@/lib/authClients";
import Loading from "@/components/loading";
import { RoleWorkspace, type WorkspaceRole } from "./RoleWorkspace";

/** Nama role (PRD §3 + alias lama) → ruang kerja. */
export function workspaceForRole(
  role: string | undefined | null,
): WorkspaceRole | null {
  const name = (role ?? "").trim().toLowerCase();
  if (name.includes("admin keuangan") || name.includes("admin bendahara"))
    return "admin-keuangan";
  if (name.includes("bendahara")) return "bendahara";
  if (
    name.includes("kepala sekolah") ||
    name.includes("kepsek") ||
    name.includes("head of school")
  )
    return "kepala-sekolah";
  if (name.includes("direktur") || name.includes("director")) return "direktur";
  if (name.includes("admin")) return "admin";
  return null;
}

export function RoleWorkspacePage() {
  const { data: session, isPending } = useSession();
  const { data: userData, isLoading } = useGetUserByIdBetterAuth(
    session?.user?.id as string,
  );
  if (isPending || isLoading) return <Loading />;

  const role = workspaceForRole(userData?.role?.name);
  if (!role) {
    return (
      <Card className="p-5">
        <CardTitle>Akses ditolak</CardTitle>
        <p className="mt-2 text-sm text-zinc-500">
          Modul pengeluaran hanya untuk role keuangan sesuai PRD.
        </p>
      </Card>
    );
  }
  return <RoleWorkspace role={role} />;
}
