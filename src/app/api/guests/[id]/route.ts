import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getGuestById, listReservations, updateGuest } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const guestId = Number(id);
  const guest = await getGuestById(guestId);
  if (!guest) {
    return NextResponse.json({ error: "Huésped no encontrado" }, { status: 404 });
  }
  const reservations = await listReservations({ guestId });
  return NextResponse.json({ guest, reservations });
}

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const body = await request.json();
  const updated = await updateGuest(Number(id), body);
  if (!updated) {
    return NextResponse.json({ error: "Huésped no encontrado" }, { status: 404 });
  }
  return NextResponse.json({ guest: updated });
}
