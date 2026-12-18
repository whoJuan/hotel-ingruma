import type {
  HotelSettings,
  ReservationStatus,
  GuestTier,
  ReservationSource,
  PaymentStatus,
  PaymentMethod,
} from "./types";

export function formatCurrency(amount: number, currency = "COP"): string {
  if (!Number.isFinite(amount)) return "$0";
  if (currency === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  }
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function calculateNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function buildWhatsAppUrl(
  settings: Pick<HotelSettings, "whatsapp_number" | "whatsapp_message">,
  customMessage?: string
): string {
  const digits = settings.whatsapp_number.replace(/\D/g, "") || "573001234567";
  const text = encodeURIComponent(customMessage || settings.whatsapp_message);
  return `https://wa.me/${digits}?text=${text}`;
}

export function formatWhatsAppDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("57") && digits.length === 12) {
    return `+57 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  return digits ? `+${digits}` : "+57 300 123 4567";
}

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  checked_in: "En estancia",
  checked_out: "Finalizada",
  cancelled: "Cancelada",
};

export const GUEST_TIER_LABELS: Record<GuestTier, string> = {
  standard: "Estándar",
  frequent: "Frecuente",
  vip: "VIP",
};

export const RESERVATION_SOURCE_LABELS: Record<ReservationSource, string> = {
  web: "Web directa",
  whatsapp: "WhatsApp",
  admin: "Recepción",
  walk_in: "Walk-in",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Sin pago",
  partial: "Anticipo 50%",
  paid: "Pagado 100%",
  failed: "Pago rechazado",
  refunded: "Reembolsado",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pse: "PSE",
  card: "Tarjeta Crédito / Débito",
  nequi: "Nequi",
  daviplata: "Daviplata",
  bancolombia: "Botón Bancolombia / QR",
  wallet: "Apple Pay / Google Pay",
  whatsapp: "Transferencia WhatsApp",
};
