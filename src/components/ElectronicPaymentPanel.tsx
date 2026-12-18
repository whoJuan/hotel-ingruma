"use client";

import { useState } from "react";
import {
  Building2,
  Check,
  CreditCard,
  Landmark,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import {
  buildWhatsAppUrl,
  formatCurrency,
  formatShortDate,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
} from "@/lib/format";
import type {
  HotelSettings,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  Reservation,
  Room,
} from "@/lib/types";

const COLOMBIAN_BANKS = [
  "Bancolombia",
  "Davivienda",
  "Banco de Bogotá",
  "BBVA Colombia",
  "Banco de Occidente",
  "Nu Colombia",
  "Scotiabank Colpatria",
  "Banco Caja Social",
  "Banco Agrario",
  "Banco Falabella",
  "Banco Popular",
  "AV Villas",
  "Lulo Bank",
];

const ELECTRONIC_METHODS: Array<{
  id: Exclude<PaymentMethod, "whatsapp">;
  label: string;
  subtitle: string;
  icon: typeof CreditCard;
}> = [
  {
    id: "pse",
    label: "PSE",
    subtitle: "Cualquier banco en Colombia",
    icon: Landmark,
  },
  {
    id: "card",
    label: "Tarjeta",
    subtitle: "Crédito o débito",
    icon: CreditCard,
  },
  {
    id: "nequi",
    label: "Nequi",
    subtitle: "Notificación push",
    icon: Smartphone,
  },
  {
    id: "daviplata",
    label: "Daviplata",
    subtitle: "Pago móvil",
    icon: Smartphone,
  },
  {
    id: "bancolombia",
    label: "Bancolombia",
    subtitle: "Botón / QR",
    icon: QrCode,
  },
  {
    id: "wallet",
    label: "Apple / Google Pay",
    subtitle: "Billetera digital",
    icon: Wallet,
  },
];

export function ElectronicPaymentPanel({
  reservation,
  room,
  settings,
  onReservationUpdated,
  onReset,
}: {
  reservation: Reservation;
  room: Room;
  settings: HotelSettings;
  onReservationUpdated: (updated: Reservation) => void;
  onReset: () => void;
}) {
  const [paymentType, setPaymentType] = useState<PaymentType>("deposit_50");
  const [method, setMethod] = useState<Exclude<PaymentMethod, "whatsapp">>("pse");

  // Method fields
  const [bank, setBank] = useState("Bancolombia");
  const [personType, setPersonType] = useState<"natural" | "juridica">("natural");
  const [payerDocument, setPayerDocument] = useState("");
  const [payerName, setPayerName] = useState(reservation.guest_name || "");
  const [mobilePhone, setMobilePhone] = useState(reservation.guest_phone || "");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const [walletType, setWalletType] = useState<"apple_pay" | "google_pay">(
    "google_pay"
  );

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);

  const deposit50 = Math.round(reservation.total_price * 0.5);
  const remaining = Math.max(0, reservation.total_price - reservation.paid_amount);
  const isFullyPaid = remaining <= 0 || reservation.payment_status === "paid";

  const amountToPay =
    paymentType === "deposit_50" && reservation.paid_amount === 0
      ? deposit50
      : remaining;

  function formatCardInput(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  function formatExpiryInput(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    if (digits.length >= 3) {
      return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    return digits;
  }

  async function handleSubmitPayment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setProcessing(true);
    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reservation_code: reservation.code,
          method,
          payment_type:
            reservation.paid_amount > 0 ? "full_100" : paymentType,
          payer_name: payerName,
          payer_document: payerDocument,
          bank,
          person_type: personType,
          phone: mobilePhone,
          card_number: cardNumber,
          card_expiry: cardExpiry,
          card_cvc: cardCvc,
          wallet_type: walletType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo validar el pago electrónico.");
        return;
      }
      setReceipt(data.payment);
      onReservationUpdated(data.reservation);
    } catch {
      setError("Error de conexión con la pasarela electrónica.");
    } finally {
      setProcessing(false);
    }
  }

  // Confirmed receipt view
  if (receipt || isFullyPaid) {
    const balanceLeft = Math.max(
      0,
      reservation.total_price - reservation.paid_amount
    );
    return (
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-6 sm:p-10 max-w-4xl mx-auto space-y-6">
        <div className="flex items-start gap-4 bg-[#78BE52]/15 border border-[#78BE52]/45 rounded-lg p-5">
          <div className="w-10 h-10 rounded-full bg-[#78BE52] text-[#121814] flex items-center justify-center shrink-0">
            <Check className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide bg-[#78BE52] text-[#121814] px-2.5 py-0.5 rounded">
                Estado: {RESERVATION_STATUS_LABELS[reservation.status]}
              </span>
              <span className="text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-0.5 rounded">
                {PAYMENT_STATUS_LABELS[reservation.payment_status]}
              </span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold">
              ¡Pago validado y reserva confirmada!
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              Tu reserva <strong className="font-mono">{reservation.code}</strong>{" "}
              pasó automáticamente de <em>Pendiente</em> a{" "}
              <strong>Confirmada</strong> en el sistema y el CRM del hotel.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg p-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Comprobante de pago
            </p>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Referencia</span>
              <span className="font-mono font-medium">
                {receipt?.reference || reservation.payment_reference}
              </span>
            </div>
            {receipt?.transaction_id && (
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Transacción</span>
                <span className="font-mono">{receipt.transaction_id}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Medio usado</span>
              <span className="font-medium">
                {receipt?.bank_or_brand ||
                  PAYMENT_METHOD_LABELS[
                    reservation.payment_method as PaymentMethod
                  ] ||
                  reservation.payment_method}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Monto abonado</span>
              <span className="font-price text-lg text-[#24401E] dark:text-[#78BE52]">
                {formatCurrency(reservation.paid_amount, settings.currency)}
              </span>
            </div>
          </div>

          <div className="space-y-2 md:border-l md:border-[var(--border-subtle)] md:pl-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Resumen de estadía
            </p>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Alojamiento</span>
              <span className="font-medium">{room.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Fechas</span>
              <span className="font-medium">
                {formatShortDate(reservation.check_in)} →{" "}
                {formatShortDate(reservation.check_out)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Total estadía</span>
              <span className="font-price text-base">
                {formatCurrency(reservation.total_price, settings.currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Saldo pendiente</span>
              <span className="font-price text-base">
                {balanceLeft > 0
                  ? `${formatCurrency(balanceLeft, settings.currency)} (en check-in)`
                  : "$0 (Pagado 100%)"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={buildWhatsAppUrl(
                settings,
                `Hola ${settings.hotel_name}, acabo de confirmar y pagar mi reserva ${reservation.code} (${room.name}, ${formatShortDate(reservation.check_in)} al ${formatShortDate(reservation.check_out)}).\n• Referencia de pago: ${receipt?.reference || reservation.payment_reference}\n• Monto pagado: ${formatCurrency(reservation.paid_amount, settings.currency)}\n• Saldo pendiente: ${formatCurrency(balanceLeft, settings.currency)}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] font-semibold text-sm px-4 py-2.5 rounded-md transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Enviar comprobante por WhatsApp
            </a>
            {balanceLeft > 0 && (
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  setPaymentType("full_100");
                }}
                className="text-xs font-medium border border-[var(--border-subtle)] px-3.5 py-2.5 rounded-md hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                Pagar saldo restante (
                {formatCurrency(balanceLeft, settings.currency)})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onReset}
            className="text-sm font-medium text-[var(--accent-sky)] hover:underline cursor-pointer"
          >
            Hacer otra reserva
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 max-w-5xl mx-auto space-y-6">
      {/* Status Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold bg-[#FEF6E6] text-[#946113] border border-[#F4DFB4] px-2 py-0.5 rounded">
              Estado actual: {RESERVATION_STATUS_LABELS[reservation.status]}
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {reservation.code}
            </span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
            Completa tu pago electrónico para confirmar
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Al aprobarse el pago (anticipo 50% o 100%), tu reserva pasa
            automáticamente a estado <strong>Confirmada</strong>.
          </p>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <div className="text-xs text-[var(--text-muted)]">
            {room.name} · {reservation.nights}{" "}
            {reservation.nights === 1 ? "noche" : "noches"}
          </div>
          <div className="font-price text-2xl sm:text-3xl">
            {formatCurrency(reservation.total_price, settings.currency)}
          </div>
        </div>
      </div>

      {/* Amount Option: Deposit 50% vs Full 100% */}
      {reservation.paid_amount === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setPaymentType("deposit_50")}
            className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
              paymentType === "deposit_50"
                ? "border-[#78BE52] bg-[#78BE52]/10"
                : "border-[var(--border-subtle)] bg-[var(--bg-primary)]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">
                Anticipo 50% (Confirma reserva)
              </span>
              <span className="font-price text-lg">
                {formatCurrency(deposit50, settings.currency)}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              El 50% restante lo pagas al hacer check-in en el mirador.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setPaymentType("full_100")}
            className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
              paymentType === "full_100"
                ? "border-[#78BE52] bg-[#78BE52]/10"
                : "border-[var(--border-subtle)] bg-[var(--bg-primary)]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Pago total 100%</span>
              <span className="font-price text-lg">
                {formatCurrency(reservation.total_price, settings.currency)}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Check-in ágil sin saldo pendiente al llegar.
            </p>
          </button>
        </div>
      )}

      {/* Electronic Payment Method Selector */}
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Elige tu medio de pago electrónico
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {ELECTRONIC_METHODS.map((m) => {
            const Icon = m.icon;
            const active = method === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMethod(m.id);
                  setError(null);
                }}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[#6B4C3E] dark:border-[#78BE52] bg-[var(--bg-elevated)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[#78BE52]/60"
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-1.5 ${
                    active ? "text-[#78BE52]" : "text-[var(--text-muted)]"
                  }`}
                />
                <div className="text-xs font-semibold leading-tight">
                  {m.label}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-tight">
                  {m.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Method Form */}
      <form
        onSubmit={handleSubmitPayment}
        className="bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
      >
        {method === "pse" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Banco PSE *
              </label>
              <select
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm"
              >
                {COLOMBIAN_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Tipo de persona
              </label>
              <select
                value={personType}
                onChange={(e) =>
                  setPersonType(e.target.value as "natural" | "juridica")
                }
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm"
              >
                <option value="natural">Persona Natural</option>
                <option value="juridica">Persona Jurídica</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Cédula o NIT *
              </label>
              <input
                type="text"
                required
                value={payerDocument}
                onChange={(e) => setPayerDocument(e.target.value)}
                placeholder="Ej. 1053812445"
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {method === "card" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Número de tarjeta (Visa / Mastercard / Amex) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                placeholder="4532 1234 5678 9010"
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Nombre del titular *
              </label>
              <input
                type="text"
                required
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                placeholder="Como figura en la tarjeta"
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Vence (MM/AA) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={cardExpiry}
                  onChange={(e) =>
                    setCardExpiry(formatExpiryInput(e.target.value))
                  }
                  placeholder="12/29"
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  CVC *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={cardCvc}
                  onChange={(e) =>
                    setCardCvc(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="123"
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {(method === "nequi" || method === "daviplata") && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Número celular{" "}
                {method === "nequi" ? "Nequi" : "Daviplata"} (10 dígitos) *
              </label>
              <input
                type="tel"
                required
                value={mobilePhone}
                onChange={(e) => setMobilePhone(e.target.value)}
                placeholder="3001234567"
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Nombre del titular
              </label>
              <input
                type="text"
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {method === "bancolombia" && (
          <div className="flex items-start gap-3 text-xs sm:text-sm text-[var(--text-muted)]">
            <Building2 className="w-5 h-5 text-[#78BE52] shrink-0 mt-0.5" />
            <p>
              Transferencia instantánea con <strong>Botón Bancolombia / QR</strong>{" "}
              sin comisión adicional. Al validar, tu reserva{" "}
              <strong className="font-mono">{reservation.code}</strong> quedará
              confirmada inmediatamente.
            </p>
          </div>
        )}

        {method === "wallet" && (
          <div className="flex flex-wrap gap-3">
            {(
              [
                ["google_pay", "Google Pay"],
                ["apple_pay", "Apple Pay"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setWalletType(id)}
                className={`px-4 py-2 rounded-md border text-xs font-semibold cursor-pointer ${
                  walletType === id
                    ? "border-[#78BE52] bg-[#78BE52]/15"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className="text-xs sm:text-sm text-[#8B3A3A] bg-[#FDF1F1] border border-[#ECCACA] rounded-md px-3.5 py-2.5">
            {error}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <ShieldCheck className="w-4 h-4 text-[#78BE52]" />
            Validación en servidor + listo para webhook Wompi
          </div>

          <button
            type="submit"
            disabled={processing}
            className="inline-flex items-center justify-center gap-2 bg-[var(--cta-primary)] hover:bg-[var(--cta-hover)] disabled:opacity-60 text-[var(--cta-text)] text-sm font-semibold px-6 py-3 rounded-md transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {processing
              ? "Validando pago..."
              : `Pagar ${formatCurrency(
                  amountToPay,
                  settings.currency
                )} y confirmar`}
          </button>
        </div>
      </form>

      {/* Alternative manual WhatsApp coordination */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
        <span>¿Prefieres transferir manualmente y enviar el soporte?</span>
        <a
          href={buildWhatsAppUrl(
            settings,
            `Hola ${settings.hotel_name}, quiero coordinar el pago de mi reserva ${reservation.code} (${room.name}, ${formatShortDate(reservation.check_in)} al ${formatShortDate(reservation.check_out)}). Anticipo 50%: ${formatCurrency(deposit50, settings.currency)}.`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[#24401E] dark:text-[#78BE52] font-semibold hover:underline"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Coordinar anticipo por WhatsApp
        </a>
      </div>
    </div>
  );
}
