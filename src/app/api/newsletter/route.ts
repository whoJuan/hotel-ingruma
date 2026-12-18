import { NextRequest, NextResponse } from "next/server";
import { subscribeWhatsApp } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const phone = String(body.phone || "");
    const result = await subscribeWhatsApp(phone);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo registrar tu número.",
      },
      { status: 400 }
    );
  }
}
