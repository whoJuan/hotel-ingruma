import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  createRoom,
  listAvailableRoomIds,
  listRooms,
} from "@/lib/db";

export async function GET(request: NextRequest) {
  await connection();
  const { searchParams } = new URL(request.url);
  const includeHiddenParam = searchParams.get("includeHidden") === "1";
  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");
  const guestsParam = Number(searchParams.get("guests") || 0);

  let includeHidden = false;
  if (includeHiddenParam) {
    const session = await getAdminSession();
    includeHidden = Boolean(session);
  }

  let rooms = await listRooms({ includeHidden });

  if (guestsParam > 0) {
    rooms = rooms.filter((r) => r.capacity >= guestsParam);
  }

  if (checkIn && checkOut) {
    const availableIds = new Set(await listAvailableRoomIds(checkIn, checkOut));
    return NextResponse.json({
      rooms: rooms.map((r) => ({
        ...r,
        available_for_dates: availableIds.has(r.id),
      })),
    });
  }

  return NextResponse.json({ rooms });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!body.name || !body.room_number || !body.base_price) {
      return NextResponse.json(
        { error: "Nombre, número de habitación y tarifa base son obligatorios." },
        { status: 400 }
      );
    }

    const room = await createRoom({
      name: String(body.name),
      room_number: String(body.room_number),
      category: String(body.category || "Suite"),
      short_description: String(body.short_description || ""),
      description: String(body.description || body.short_description || ""),
      base_price: Number(body.base_price),
      high_season_price: body.high_season_price
        ? Number(body.high_season_price)
        : undefined,
      capacity: Number(body.capacity || 2),
      beds: String(body.beds || "1 Cama King"),
      size_sqm: Number(body.size_sqm || 35),
      amenities: Array.isArray(body.amenities) ? body.amenities.map(String) : [],
      photos: Array.isArray(body.photos) ? body.photos.map(String) : [],
      status: body.status || "available",
      featured: Boolean(body.featured),
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "No se pudo crear la habitación.",
      },
      { status: 400 }
    );
  }
}
