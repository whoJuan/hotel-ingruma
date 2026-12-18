import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { deleteRoom, getRoomById, updateRoom } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  await connection();
  const { id } = await ctx.params;
  const room = await getRoomById(Number(id));
  if (!room) {
    return NextResponse.json({ error: "Habitación no encontrada" }, { status: 404 });
  }
  return NextResponse.json({ room });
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
  const roomId = Number(id);
  if (!Number.isFinite(roomId)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const updated = await updateRoom(roomId, body);
    if (!updated) {
      return NextResponse.json(
        { error: "Habitación no encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json({ room: updated });
  } catch {
    return NextResponse.json(
      { error: "Error actualizando la habitación" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const ok = await deleteRoom(Number(id));
  if (!ok) {
    return NextResponse.json({ error: "Habitación no encontrada" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
