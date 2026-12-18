import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  createReservation,
  getSettings,
  listReservations,
} from "@/lib/db";
import { buildWhatsAppUrl } from "@/lib/format";

export async function GET(request: NextRequest) {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || undefined;
  const guestIdParam = searchParams.get("guestId");
  const guestId = guestIdParam ? Number(guestIdParam) : undefined;

  const reservations = await listReservations({ status, guestId });
  return NextResponse.json({ reservations });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const session = await getAdminSession();
    const settings = await getSettings();
    const isAdminRequest = Boolean(session && body.source && body.source !== "web");

    // Enforce seasonal suspension for all public web bookings
    if (settings.seasonal_suspension && !isAdminRequest) {
      return NextResponse.json(
        {
          error:
            "Las reservas web están suspendidas temporalmente por temporada. Contáctanos directamente por WhatsApp.",
          seasonal_suspension: true,
          whatsapp_url: buildWhatsAppUrl(settings),
        },
        { status: 403 }
      );
    }

    if (
      !body.room_id ||
      !body.full_name ||
      !body.email ||
      !body.phone ||
      !body.check_in ||
      !body.check_out
    ) {
      return NextResponse.json(
        { error: "Faltan campos obligatorios para completar la reserva." },
        { status: 400 }
      );
    }

    const reservation = await createReservation({
      room_id: Number(body.room_id),
      full_name: String(body.full_name),
      email: String(body.email),
      phone: String(body.phone),
      document_id: body.document_id ? String(body.document_id) : "",
      city: body.city ? String(body.city) : "",
      check_in: String(body.check_in),
      check_out: String(body.check_out),
      guests_count: Number(body.guests_count || 2),
      special_requests: body.special_requests ? String(body.special_requests) : "",
      source: isAdminRequest ? body.source : "web",
      status: isAdminRequest && body.status ? body.status : "pending",
      use_high_season: Boolean(body.use_high_season),
    });

    return NextResponse.json({ reservation }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "No se pudo registrar la reserva.",
      },
      { status: 400 }
    );
  }
}
