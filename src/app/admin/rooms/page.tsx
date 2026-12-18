import { Suspense } from "react";
import { AdminShell } from "@/components/AdminShell";
import { RoomsClient } from "@/components/admin/RoomsClient";
import { requireAdminContext } from "@/lib/admin-guard";
import { listRooms } from "@/lib/db";

async function RoomsLoader() {
  const { session, settings } = await requireAdminContext();
  const rooms = await listRooms({ includeHidden: true });

  return (
    <AdminShell
      settings={settings}
      userName={session.name}
      userEmail={session.email}
    >
      <RoomsClient initialRooms={rooms} settings={settings} />
    </AdminShell>
  );
}

export default function AdminRoomsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F3EE] flex items-center justify-center text-sm text-[#626963]">
          Cargando habitaciones...
        </div>
      }
    >
      <RoomsLoader />
    </Suspense>
  );
}
