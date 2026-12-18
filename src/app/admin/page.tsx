import { Suspense } from "react";
import { AdminShell } from "@/components/AdminShell";
import { DashboardClient } from "@/components/admin/DashboardClient";
import { requireAdminContext } from "@/lib/admin-guard";
import { getDashboardMetrics } from "@/lib/db";

async function AdminDashboardLoader() {
  const { session, settings } = await requireAdminContext();
  const metrics = await getDashboardMetrics();

  return (
    <AdminShell
      settings={settings}
      userName={session.name}
      userEmail={session.email}
    >
      <DashboardClient initialMetrics={metrics} settings={settings} />
    </AdminShell>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F3EE] flex items-center justify-center text-sm text-[#626963]">
          Cargando métricas del hotel...
        </div>
      }
    >
      <AdminDashboardLoader />
    </Suspense>
  );
}
