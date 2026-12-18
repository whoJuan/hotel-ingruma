import { Suspense } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ReservationsClient } from "@/components/admin/ReservationsClient";
import { requireAdminContext } from "@/lib/admin-guard";
import { listReservations, listRooms } from "@/lib/db";

async function ReservationsLoader() {
  const { session, settings } = await requireAdminContext();
  const reservations = await listReservations();
  const rooms = await listRooms({ includeHidden: true });

  return (
    <AdminShell
      settings={settings}
      userName={session.name}
      userEmail={session.email}
    >
      <ReservationsClient
        initialReservations={reservations}
        rooms={rooms}
        settings={settings}
      />
    </AdminShell>
  );
}

export default function AdminReservationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F3EE] flex items-center justify-center text-sm text-[#626963]">
          Cargando reservas...
        </div>
      }
    >
      <ReservationsLoader />
    </Suspense>
  );
}
