"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BedDouble,
  CalendarCheck2,
  ExternalLink,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import type { HotelSettings } from "@/lib/types";

interface AdminShellProps {
  children: React.ReactNode;
  settings: HotelSettings;
  userName: string;
  userEmail: string;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Métricas y Resumen", icon: BarChart3 },
  { href: "/admin/reservations", label: "Reservas", icon: CalendarCheck2 },
  { href: "/admin/rooms", label: "Habitaciones y Fotos", icon: BedDouble },
  { href: "/admin/crm", label: "CRM Huéspedes", icon: Users },
  { href: "/admin/settings", label: "Temporada y Web", icon: Settings },
];

export function AdminShell({
  children,
  settings,
  userName,
  userEmail,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#E3DED3] flex items-center gap-3">
        <BrandMark className="h-9 w-auto shrink-0" />
      </div>

      {/* Live Web Channel Indicator */}
      <div className="px-4 pt-4">
        <Link
          href="/admin/settings"
          onClick={() => setMobileOpen(false)}
          className={`block rounded-md border px-3 py-2.5 text-xs transition-colors ${
            settings.seasonal_suspension
              ? "bg-[#EAF6F0] border-[#BFE3CF] text-[#156E46]"
              : "bg-[#FAF8F4] border-[#E3DED3] text-[#434B45]"
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              {settings.seasonal_suspension ? (
                <MessageCircle className="w-3.5 h-3.5" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-[#156E46]" />
              )}
              {settings.seasonal_suspension
                ? "Temporada: Solo WhatsApp"
                : "Web: Reservas activas"}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] opacity-85">
            {settings.seasonal_suspension
              ? "Clic para reactivar reservas web"
              : "Clic para suspender por temporada"}
          </p>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                active
                  ? "bg-[#EAE5DB] text-[#192721] font-medium"
                  : "text-[#58605A] hover:bg-[#EFECE4] hover:text-[#192721]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E3DED3] space-y-3">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between px-3 py-2 rounded-md border border-[#D8D0C2] bg-white hover:bg-[#FAF8F4] text-xs font-medium text-[#192721]"
        >
          <span>Abrir web pública</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#626963]" />
        </Link>
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#192721] truncate">
              {userName}
            </p>
            <p className="text-[11px] text-[#626963] truncate">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar sesión"
            className="p-1.5 rounded-md text-[#626963] hover:text-[#192721] hover:bg-[#EAE5DB] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#192721] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#E3DED3] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden bg-white border-b border-[#E3DED3] px-4 h-14 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-auto" />
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Abrir menú"
            className="p-1.5 rounded-md border border-[#E3DED3]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="w-64 bg-white border-r border-[#E3DED3] h-full">
              {sidebarContent}
            </div>
            <div
              className="flex-1 bg-black/30"
              onClick={() => setMobileOpen(false)}
            />
          </div>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
