import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/db";

export async function GET() {
  await connection();
  const settings = await getSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const updated = await updateSettings({
      hotel_name: body.hotel_name,
      tagline: body.tagline,
      whatsapp_number: body.whatsapp_number,
      whatsapp_message: body.whatsapp_message,
      seasonal_suspension: body.seasonal_suspension,
      suspension_title: body.suspension_title,
      suspension_message: body.suspension_message,
      suspension_start: body.suspension_start,
      suspension_end: body.suspension_end,
      currency: body.currency,
      check_in_time: body.check_in_time,
      check_out_time: body.check_out_time,
      contact_email: body.contact_email,
      address: body.address,
    });
    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json(
      { error: "No se pudieron guardar los ajustes." },
      { status: 400 }
    );
  }
}
