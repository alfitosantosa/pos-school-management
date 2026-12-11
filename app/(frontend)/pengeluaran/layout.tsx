"use client";

import { useGetUserByIdBetterAuth } from "@/app/(hooks)/hooks/Users/useUsersByIdBetterAuth";
import { signOut, useSession } from "@/lib/authClients";
import { EXPENSE_ADMIN_ROLES, hasExpenseRole } from "@/lib/expense/constants";
import { cn } from "@/lib/utils";
import {
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Receipt,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";

const NAV = [
  { title: "Dashboard", url: "/pengeluaran", segment: "", icon: LayoutDashboard },
  { title: "Pengajuan", url: "/pengeluaran/pengajuan", segment: "pengajuan", icon: ClipboardList },
  { title: "Persetujuan", url: "/pengeluaran/persetujuan", segment: "persetujuan", icon: ShieldCheck },
  { title: "Pencairan", url: "/pengeluaran/pencairan", segment: "pencairan", icon: ArrowLeftRight },
  { title: "Bon & Nota", url: "/pengeluaran/bon", segment: "bon", icon: Receipt },
  { title: "LPJ", url: "/pengeluaran/lpj", segment: "lpj", icon: ScrollText },
  { title: "Verifikasi", url: "/pengeluaran/verifikasi", segment: "verifikasi", icon: FileCheck2 },
  { title: "Laporan", url: "/pengeluaran/laporan", segment: "laporan", icon: BarChart3 },
  { title: "Pengaturan", url: "/pengeluaran/pengaturan", segment: "pengaturan", icon: Settings, adminOnly: true },
];

const SECTION_LABEL: Record<string, string> = {
  laporan: "Laporan",
  pengaturan: "Pengaturan",
  pengajuan: "Pengajuan",
  persetujuan: "Persetujuan",
  pencairan: "Pencairan",
  bon: "Bon & Nota",
  lpj: "LPJ",
  verifikasi: "Verifikasi",
};

export default function PengeluaranLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const { data: userData } = useGetUserByIdBetterAuth(session?.user?.id as string);
  const [query, setQuery] = React.useState("");

  const segments = pathname.split("/").filter(Boolean);
  const section = segments[1] ?? "";
  const isNew = segments[2] === "baru";
  const crumb = section ? `${SECTION_LABEL[section] ?? ""}${isNew ? " baru" : segments[2] ? " · detail" : ""}` : "Dashboard";
  const name = userData?.name ?? session?.user?.name ?? "Pengguna";
  const role = userData?.role?.name ?? "Pengguna";
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-white text-zinc-950">
      <aside className="fixed inset-y-0 left-0 z-20 flex w-[240px] flex-col border-r border-zinc-200 bg-zinc-50">
        <div className="flex items-center gap-2 px-3 pt-4">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-[11px] font-semibold text-zinc-50">LR</span>
          <div className="leading-tight">
            <p className="text-[13px] font-semibold text-zinc-950">LMS Rahmaniyah</p>
            <p className="text-[11px] text-zinc-500">Pengeluaran Dana</p>
          </div>
        </div>

        <nav className="mt-4 space-y-0.5 px-3">
          {NAV.filter((item) => !("adminOnly" in item) || !item.adminOnly || hasExpenseRole(userData?.role?.name, EXPENSE_ADMIN_ROLES)).map((item) => {
            const active = item.segment ? section === item.segment : pathname === "/pengeluaran";
            const Icon = item.icon;
            return (
              <button
                key={item.url}
                type="button"
                onClick={() => router.push(item.url)}
                className={cn(
                  "flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] transition",
                  active ? "bg-zinc-100 font-medium text-zinc-950" : "text-zinc-500 hover:bg-zinc-100/70 hover:text-zinc-900",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.title}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-zinc-200 px-3 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200 text-[11px] font-semibold text-zinc-700">{initials}</span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12px] font-medium text-zinc-900">{name}</p>
              <p className="truncate text-[11px] text-zinc-500">{role}</p>
            </div>
            <button type="button" aria-label="Keluar" onClick={() => signOut()} className="text-zinc-400 hover:text-zinc-900">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="ml-[240px] flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-6 border-b border-zinc-200 bg-white/95 px-6 backdrop-blur">
          <nav className="flex items-center gap-1.5 text-[13px]">
            <span className="text-zinc-500">Pengeluaran Dana</span>
            <span className="text-zinc-300">/</span>
            <span className="font-medium text-zinc-950">{crumb}</span>
          </nav>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/pengeluaran/pengajuan${query ? `?q=${encodeURIComponent(query)}` : ""}`);
            }}
          >
            <label className="flex h-8 w-60 items-center gap-2 rounded-lg border border-zinc-200 px-2.5">
              <Search className="h-3.5 w-3.5 text-zinc-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari pengajuan…" className="w-full bg-transparent text-[12px] outline-none placeholder:text-zinc-400" />
            </label>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-600">{initials}</span>
          </form>
        </header>
        <main className="flex-1 px-8 py-8">
          <div className="mx-auto w-full max-w-[1136px] space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
