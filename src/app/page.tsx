import { Suspense } from "react";
import { connection } from "next/server";
import { getSettings, listRooms } from "@/lib/db";
import { PublicHotelView } from "@/components/PublicHotelView";

async function HotelCatalogLoader() {
  await connection();
  const settings = await getSettings();
  const rooms = await listRooms({ includeHidden: false });
  return <PublicHotelView initialSettings={settings} initialRooms={rooms} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F4EE] flex items-center justify-center text-sm text-[#626963]">
          Cargando Hotel Ingruma...
        </div>
      }
    >
      <HotelCatalogLoader />
    </Suspense>
  );
}
