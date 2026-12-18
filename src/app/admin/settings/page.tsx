import { Suspense } from "react";
import { AdminShell } from "@/components/AdminShell";
import { SettingsClient } from "@/components/admin/SettingsClient";
import { requireAdminContext } from "@/lib/admin-guard";

async function SettingsLoader() {
  const { session, settings } = await requireAdminContext();

  return (
    <AdminShell
      settings={settings}
      userName={session.name}
      userEmail={session.email}
    >
      <SettingsClient initialSettings={settings} />
    </AdminShell>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F3EE] flex items-center justify-center text-sm text-[#626963]">
          Cargando configuración...
        </div>
      }
    >
      <SettingsLoader />
    </Suspense>
  );
}
