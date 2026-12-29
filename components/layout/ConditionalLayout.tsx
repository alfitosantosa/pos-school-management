"use client";

import { AppSidebar } from "@/components/layout/appSidebar";
import Footer from "@/components/layout/footer";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { usePathname } from "next/navigation";
import React from "react";
import InstallButton from "@/components/layout/installButton";

const AUTH_ROUTES = [
  "/auth/sign-in",
  "/auth/sign-up",
  "/auth/register",
  "/landing",
];

export default function ConditionalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthPage = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (isAuthPage) {
    // Render tanpa sidebar, navbar, footer - fullscreen bersih
    return <>{children}</>;
  }

  // Render dengan sidebar
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="flex min-w-0 flex-1 flex-col min-h-screen">
        <header className="sticky top-0 z-10 flex h-18 shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 px-4 md:px-6">
          <SidebarTrigger className="" />
          <div className="flex-1" />
        </header>
        <main className="min-w-0 flex-1 overflow-auto">
          <div className=" mx-auto p-4 md:p-6 lg:p-8 space-y-6">{children}</div>
        </main>
        <Footer />
        <InstallButton />
      </SidebarInset>
    </SidebarProvider>
  );
}
