import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  getReservationByCode,
  listPaymentsForReservation,
  processReservationPayment,
} from "@/lib/db";
import type { PaymentMethod, PaymentType } from "@/lib/types";

const ALLOWED_METHODS: PaymentMethod[] = [
  "pse",
  "card",
  "nequi",
  "daviplata",
  "bancolombia",
  "wallet",
];

const ALLOWED_TYPES: PaymentType[] = ["deposit_50", "full_100"];

export async function GET(request: NextRequest) {
  await connection();
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) {
    return NextResponse.json(
      { error: "Debes indicar el código de reserva." },
      { status: 400 }
    );
  }
  const reservation = await getReservationByCode(code);
  if (!reservation) {
    return NextResponse.json(
      { error: "Reserva no encontrada." },
      { status: 404 }
    );
  }
  const payments = await listPaymentsForReservation(reservation.id);
  return NextResponse.json({
    reservation: {
      code: reservation.code,
      status: reservation.status,
      payment_status: reservation.payment_status,
      paid_amount: reservation.paid_amount,
      total_price: reservation.total_price,
      payment_method: reservation.payment_method,
      payment_reference: reservation.payment_reference,
      paid_at: reservation.paid_at,
    },
    payments,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const reservationCode = String(body.reservation_code || "").trim();
    const method = String(body.method || "") as PaymentMethod;
    const paymentType = (String(body.payment_type || "deposit_50") as PaymentType);

    if (!reservationCode) {
      return NextResponse.json(
        { error: "Falta el código de la reserva." },
        { status: 400 }
      );
    }
    if (!ALLOWED_METHODS.includes(method)) {
      return NextResponse.json(
        { error: "Medio de pago electrónico no válido." },
        { status: 400 }
      );
    }
    if (!ALLOWED_TYPES.includes(paymentType)) {
      return NextResponse.json(
        { error: "Tipo de pago no válido (usa anticipo 50% o pago total 100%)." },
        { status: 400 }
      );
    }

    const result = await processReservationPayment({
      reservation_code: reservationCode,
      method,
      payment_type: paymentType,
      provider: "electronic_gateway",
      payer_name: body.payer_name ? String(body.payer_name) : undefined,
      payer_document: body.payer_document
        ? String(body.payer_document)
        : undefined,
      bank: body.bank ? String(body.bank) : undefined,
      person_type: body.person_type ? String(body.person_type) : undefined,
      phone: body.phone ? String(body.phone) : undefined,
      card_number: body.card_number ? String(body.card_number) : undefined,
      card_expiry: body.card_expiry ? String(body.card_expiry) : undefined,
      card_cvc: body.card_cvc ? String(body.card_cvc) : undefined,
      wallet_type: body.wallet_type ? String(body.wallet_type) : undefined,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo validar el pago electrónico.",
      },
      { status: 400 }
    );
  }
}
