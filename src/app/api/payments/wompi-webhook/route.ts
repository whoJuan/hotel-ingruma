import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getReservationByCode, processReservationPayment } from "@/lib/db";
import type { PaymentMethod, PaymentType } from "@/lib/types";

function mapWompiMethod(wompiType: string): PaymentMethod {
  const upper = wompiType.toUpperCase();
  if (upper.includes("PSE")) return "pse";
  if (upper.includes("NEQUI")) return "nequi";
  if (upper.includes("DAVIPLATA")) return "daviplata";
  if (upper.includes("BANCOLOMBIA")) return "bancolombia";
  if (upper.includes("APPLE") || upper.includes("GOOGLE")) return "wallet";
  return "card";
}

function verifyWompiChecksum(
  eventBody: Record<string, unknown>,
  secret: string
): boolean {
  const signature = eventBody.signature as
    | { properties?: string[]; checksum?: string }
    | undefined;
  const timestamp = eventBody.timestamp;
  const data = eventBody.data as Record<string, unknown> | undefined;
  if (!signature?.properties || !signature.checksum || !timestamp || !data) {
    return false;
  }

  const values = signature.properties.map((prop) => {
    const parts = prop.split(".");
    let cur: unknown = data;
    for (const p of parts) {
      if (cur && typeof cur === "object" && p in cur) {
        cur = (cur as Record<string, unknown>)[p];
      } else {
        cur = "";
        break;
      }
    }
    return String(cur ?? "");
  });

  const concatenated = `${values.join("")}${timestamp}${secret}`;
  const computed = crypto
    .createHash("sha256")
    .update(concatenated)
    .digest("hex");
  return computed.toLowerCase() === signature.checksum.toLowerCase();
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const secret = process.env.WOMPI_EVENTS_SECRET;

    if (secret && !verifyWompiChecksum(body, secret)) {
      return NextResponse.json(
        { error: "Firma criptográfica de Wompi inválida." },
        { status: 401 }
      );
    }

    const tx = (
      body.data as { transaction?: Record<string, unknown> } | undefined
    )?.transaction;
    if (!tx) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    if (String(tx.status || "").toUpperCase() !== "APPROVED") {
      return NextResponse.json({ ok: true, status: tx.status });
    }

    // Reference format expected: ING-XXXX-YYYY (or prefix before ::)
    const rawRef = String(tx.reference || "");
    const reservationCode = rawRef.split("::")[0];
    const reservation = await getReservationByCode(reservationCode);
    if (!reservation) {
      return NextResponse.json(
        { error: "Reserva asociada no encontrada." },
        { status: 404 }
      );
    }

    const amountInCop = Math.round(Number(tx.amount_in_cents || 0) / 100);
    const paymentType: PaymentType =
      amountInCop >= reservation.total_price ? "full_100" : "deposit_50";

    const result = await processReservationPayment({
      reservation_code: reservation.code,
      method: mapWompiMethod(String(tx.payment_method_type || "CARD")),
      payment_type: paymentType,
      provider: "wompi",
      external_transaction_id: String(tx.id || ""),
      payer_name: reservation.guest_name,
      bank: "Wompi",
      phone: reservation.guest_phone,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Error procesando webhook.",
      },
      { status: 400 }
    );
  }
}
