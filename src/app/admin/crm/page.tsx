import { Suspense } from "react";
import { AdminShell } from "@/components/AdminShell";
import { CrmClient } from "@/components/admin/CrmClient";
import { requireAdminContext } from "@/lib/admin-guard";
import { listGuests } from "@/lib/db";

async function CrmLoader() {
  const { session, settings } = await requireAdminContext();
  const guests = await listGuests();

  return (
    <AdminShell
      settings={settings}
      userName={session.name}
      userEmail={session.email}
    >
      <CrmClient initialGuests={guests} settings={settings} />
    </AdminShell>
  );
}

export default function AdminCrmPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F3EE] flex items-center justify-center text-sm text-[#626963]">
          Cargando CRM de huéspedes...
        </div>
      }
    >
      <CrmLoader />
    </Suspense>
  );
}
