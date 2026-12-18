import { Suspense } from "react";
import { connection } from "next/server";
import { getSettings, listRooms } from "@/lib/db";
import { PublicHotelView } from "@/components/PublicHotelView";

async function ReservasLoader() {
  await connection();
  const settings = await getSettings();
  const rooms = await listRooms({ includeHidden: false });
  return (
    <PublicHotelView
      initialSettings={settings}
      initialRooms={rooms}
      mode="reservas"
    />
  );
}

export default function ReservasPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center text-sm text-[var(--text-muted)]">
          Cargando alojamientos de Cabañas Mirador Ingrumá...
        </div>
      }
    >
      <ReservasLoader />
    </Suspense>
  );
}
