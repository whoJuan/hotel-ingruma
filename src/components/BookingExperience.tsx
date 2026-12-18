"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  MessageCircle,
  Minus,
  Plus,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { ElectronicPaymentPanel } from "./ElectronicPaymentPanel";
import {
  ACCOMMODATION_CATEGORIES,
  DEFAULT_PRIVACY_NOTE,
  INGRUMA_ACCOMMODATIONS,
} from "../../data/ingruma";
import {
  buildWhatsAppUrl,
  calculateNights,
  formatCurrency,
  formatShortDate,
} from "@/lib/format";
import type { HotelSettings, Reservation, Room } from "@/lib/types";

export type RoomWithAvailability = Room & {
  available_for_dates?: boolean;
};

function getDefaultDates(): { checkIn: string; checkOut: string } {
  const today = new Date();
  const ci = new Date(today);
  ci.setDate(today.getDate() + 3);
  const co = new Date(today);
  co.setDate(today.getDate() + 5);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  return { checkIn: fmt(ci), checkOut: fmt(co) };
}

function addDaysIso(isoDate: string, days: number): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

export function BookingExperience({
  settings,
  initialRooms,
}: {
  settings: HotelSettings;
  initialRooms: Room[];
}) {
  const defaults = useMemo(() => getDefaultDates(), []);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Availability search state
  const [rooms, setRooms] = useState<RoomWithAvailability[]>(initialRooms);
  const [checkIn, setCheckIn] = useState(defaults.checkIn);
  const [checkOut, setCheckOut] = useState(defaults.checkOut);
  const [guestsCount, setGuestsCount] = useState(2);
  const [categoryFilter, setCategoryFilter] = useState<string>("Todos");
  const [datesChecked, setDatesChecked] = useState(false);
  const [checkingDates, setCheckingDates] = useState(false);

  // Detail drawer state
  const [detailRoom, setDetailRoom] = useState<RoomWithAvailability | null>(
    null
  );
  const [detailPhotoIdx, setDetailPhotoIdx] = useState(0);

  // Lock background page scroll and support Escape key while detail drawer is open
  useEffect(() => {
    if (!detailRoom) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailRoom(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [detailRoom]);

  // Step 2 & 3 booking state
  const [selectedRoom, setSelectedRoom] = useState<RoomWithAvailability | null>(
    null
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedReservation, setConfirmedReservation] =
    useState<Reservation | null>(null);

  // Exclusive WhatsApp Discounts subscription
  const [subPhone, setSubPhone] = useState("");
  const [subLoading, setSubLoading] = useState(false);
  const [subToast, setSubToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const nights = useMemo(
    () => calculateNights(checkIn, checkOut),
    [checkIn, checkOut]
  );

  function handleCheckInChange(nextCheckIn: string) {
    setCheckIn(nextCheckIn);
    setDatesChecked(false);
    if (calculateNights(nextCheckIn, checkOut) <= 0) {
      setCheckOut(addDaysIso(nextCheckIn, 1));
    }
  }

  function handleCheckOutChange(nextCheckOut: string) {
    if (calculateNights(checkIn, nextCheckOut) <= 0) {
      setCheckOut(addDaysIso(checkIn, 1));
    } else {
      setCheckOut(nextCheckOut);
    }
    setDatesChecked(false);
  }

  async function handleCheckAvailability(e: React.FormEvent) {
    e.preventDefault();
    if (nights <= 0) return;
    setCheckingDates(true);
    try {
      const res = await fetch(
        `/api/rooms?checkIn=${encodeURIComponent(
          checkIn
        )}&checkOut=${encodeURIComponent(checkOut)}&guests=${guestsCount}`
      );
      if (res.ok) {
        const data = await res.json();
        setRooms(data.rooms);
        setDatesChecked(true);
      }
    } finally {
      setCheckingDates(false);
    }
  }

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (categoryFilter !== "Todos" && r.category !== categoryFilter) {
        return false;
      }
      if (guestsCount > 0 && r.capacity < guestsCount) {
        return false;
      }
      return true;
    });
  }, [rooms, categoryFilter, guestsCount]);

  // Group filtered rooms by category order from data/ingruma.ts
  const groupedSections = useMemo(() => {
    const sections = ACCOMMODATION_CATEGORIES.map((cat) => ({
      ...cat,
      items: filteredRooms.filter((r) => r.category === cat.id),
    })).filter((s) => s.items.length > 0);

    // Include any custom admin-created categories not in the 3 presets
    const knownIds = new Set(ACCOMMODATION_CATEGORIES.map((c) => c.id));
    const extras = filteredRooms.filter((r) => !knownIds.has(r.category));
    if (extras.length > 0) {
      sections.push({
        id: "Otros Refugios",
        filterLabel: "Otros",
        title: "Otros Refugios",
        subtitle: "Opciones adicionales disponibles en el mirador",
        items: extras,
      });
    }
    return sections;
  }, [filteredRooms]);

  function getRoomPrivacyNote(room: Room): string {
    const match = INGRUMA_ACCOMMODATIONS.find(
      (s) => s.slug === room.slug || s.name === room.name
    );
    return match?.privacy_notes || DEFAULT_PRIVACY_NOTE;
  }

  function getRoomWhatsAppUrl(room: Room) {
    const dateNote =
      nights > 0
        ? ` del ${formatShortDate(checkIn)} al ${formatShortDate(
            checkOut
          )} (${nights} ${nights === 1 ? "noche" : "noches"}) para ${guestsCount} ${
            guestsCount === 1 ? "huésped" : "huéspedes"
          }`
        : "";
    const est =
      nights > 0
        ? ` · Total estimado: ${formatCurrency(
            room.base_price * nights,
            settings.currency
          )}`
        : "";
    const msg = `Hola ${settings.hotel_name}, deseo consultar disponibilidad para "${room.name}" (Hab. ${room.room_number})${dateNote}${est}.`;
    return buildWhatsAppUrl(settings, msg);
  }

  function handleSelectRoom(room: RoomWithAvailability) {
    if (settings.seasonal_suspension) return;
    setSelectedRoom(room);
    setBookingError(null);
    setConfirmedReservation(null);
    setDetailRoom(null);
    setStep(2);
    document
      .getElementById("reservar")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleConfirmGuestForm(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoom || nights <= 0) return;
    setBookingError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: selectedRoom.id,
          full_name: fullName,
          email,
          phone,
          city,
          check_in: checkIn,
          check_out: checkOut,
          guests_count: Math.min(guestsCount, selectedRoom.capacity),
          special_requests: specialRequests,
          source: "web",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || "No se pudo registrar la reserva.");
        return;
      }
      setConfirmedReservation(data.reservation);
      setStep(3);
    } catch {
      setBookingError("Error de conexión al registrar tu reserva.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    setSubLoading(true);
    setSubToast(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: subPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubToast({
          type: "err",
          text: data.error || "Verifica el número ingresado.",
        });
        return;
      }
      setSubToast({
        type: "ok",
        text: data.alreadySubscribed
          ? "Este número ya está suscrito a nuestras tarifas exclusivas."
          : "¡Listo! Recibirás promociones y tarifas de temporada en tu WhatsApp.",
      });
      setSubPhone("");
    } catch {
      setSubToast({
        type: "err",
        text: "Error de conexión. Intenta nuevamente.",
      });
    } finally {
      setSubLoading(false);
    }
  }

  function resetBookingFlow() {
    setStep(1);
    setSelectedRoom(null);
    setConfirmedReservation(null);
    setBookingError(null);
  }

  return (
    <section
      id="reservar"
      className="max-w-7xl mx-auto w-full px-5 sm:px-8 py-14 sm:py-20 space-y-10"
    >
      {/* 1. HEADER & 3-STEP PROGRESS STEPPER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[var(--border-subtle)] pb-8">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[var(--accent-sky)] mb-2">
            2.240 m s. n. m. · Cerro Ingrumá
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-medium tracking-tight">
            Reserva tu Estadía
          </h2>
        </div>

        <nav
          aria-label="Pasos de reserva"
          className="flex flex-wrap items-center gap-2 sm:gap-3"
        >
          {(
            [
              { num: 1, label: "1. Alojamiento" },
              { num: 2, label: "2. Datos" },
              { num: 3, label: "3. Confirmación / Pago" },
            ] as const
          ).map((item, idx) => {
            const isActive = step === item.num;
            const isCompleted = step > item.num;
            const isClickable = item.num < step && !(step === 3 && item.num === 2 && confirmedReservation);
            return (
              <div key={item.num} className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  disabled={!isClickable && !isActive}
                  onClick={() => {
                    if (isClickable) setStep(item.num);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium border transition-colors ${
                    isActive
                      ? "bg-[#6B4C3E] dark:bg-[#78BE52] text-[#F6F3EC] dark:text-[#121814] border-transparent"
                      : isCompleted
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[#78BE52] cursor-pointer hover:bg-[var(--bg-elevated)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] opacity-65 cursor-default"
                  }`}
                >
                  {isCompleted && <Check className="w-3.5 h-3.5 text-[#78BE52]" />}
                  <span>{item.label}</span>
                </button>
                {idx < 2 && (
                  <span
                    className="hidden sm:inline-block w-5 h-[1px] bg-[var(--border-subtle)]"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* STEP 1: ACCOMMODATION SELECTION */}
      {step === 1 && (
        <div className="space-y-10">
          {/* 2. AVAILABILITY SEARCH BAR */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 sm:p-6 transition-colors">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="font-display text-2xl font-semibold">
                  Encuentra tu alojamiento ideal
                </h3>
                <p className="text-sm text-[var(--text-muted)] mt-0.5">
                  Selecciona tus fechas de visita y te mostraremos las cabañas
                  disponibles para ese período exacto.
                </p>
              </div>
              {nights > 0 && (
                <span className="inline-flex items-center gap-1.5 self-start md:self-auto text-xs font-medium bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-1.5 rounded-md">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-sky)]" />
                  {nights} {nights === 1 ? "noche" : "noches"} seleccionadas
                </span>
              )}
            </div>

            {settings.seasonal_suspension && (
              <div className="mb-5 rounded-lg bg-[#24401E] text-[#F6F3EC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm">
                  <span className="font-semibold text-[#78BE52]">
                    Temporada especial:
                  </span>{" "}
                  Las reservas web automáticas están pausadas. Selecciona tus
                  fechas abajo para consultar el valor estimado y confirma
                  directamente por WhatsApp.
                </div>
                <a
                  href={buildWhatsAppUrl(
                    settings,
                    `${settings.whatsapp_message} Fechas: ${formatShortDate(
                      checkIn
                    )} al ${formatShortDate(checkOut)} (${guestsCount} huéspedes).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 shrink-0 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] font-semibold text-xs px-3.5 py-2 rounded-md"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp directo
                </a>
              </div>
            )}

            <form
              onSubmit={handleCheckAvailability}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end"
            >
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                  Llegada (Check-in {settings.check_in_time})
                </label>
                <div className="flex items-center gap-2 border border-[var(--border-subtle)] rounded-md px-3 py-2.5 bg-[var(--bg-primary)]">
                  <Calendar className="w-4 h-4 text-[var(--accent-sky)] shrink-0" />
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => handleCheckInChange(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                  Salida (Check-out {settings.check_out_time})
                </label>
                <div className="flex items-center gap-2 border border-[var(--border-subtle)] rounded-md px-3 py-2.5 bg-[var(--bg-primary)]">
                  <Calendar className="w-4 h-4 text-[var(--accent-sky)] shrink-0" />
                  <input
                    type="date"
                    value={checkOut}
                    min={addDaysIso(checkIn, 1)}
                    onChange={(e) => handleCheckOutChange(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                  Huéspedes
                </label>
                <div className="flex items-center justify-between border border-[var(--border-subtle)] rounded-md px-2.5 py-1.5 bg-[var(--bg-primary)] h-[42px]">
                  <button
                    type="button"
                    onClick={() => setGuestsCount((g) => Math.max(1, g - 1))}
                    aria-label="Disminuir huéspedes"
                    className="w-7 h-7 rounded flex items-center justify-center hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-medium inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#78BE52]" />
                    {guestsCount} {guestsCount === 1 ? "huésped" : "huéspedes"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuestsCount((g) => Math.min(6, g + 1))}
                    aria-label="Aumentar huéspedes"
                    className="w-7 h-7 rounded flex items-center justify-center hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={checkingDates || nights <= 0}
                className="h-[42px] bg-[var(--cta-primary)] hover:bg-[var(--cta-hover)] disabled:opacity-50 text-[var(--cta-text)] text-sm font-medium rounded-md px-5 transition-colors cursor-pointer"
              >
                {checkingDates ? "Consultando..." : "Ver disponibilidad"}
              </button>
            </form>
          </div>

          {/* 3. CATEGORIZED ACCOMMODATIONS GRID */}
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-3xl font-medium">
                  Nuestros Alojamientos ({filteredRooms.length}{" "}
                  {filteredRooms.length === 1 ? "opción" : "opciones"})
                </h3>
                {datesChecked && (
                  <p className="text-xs text-[#78BE52] font-medium mt-1">
                    Mostrando disponibilidad verificada del{" "}
                    {formatShortDate(checkIn)} al {formatShortDate(checkOut)}
                  </p>
                )}
              </div>

              {/* Quick category pills */}
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "Todos", label: "Todos" },
                  ...ACCOMMODATION_CATEGORIES.map((c) => ({
                    id: c.id,
                    label: c.filterLabel,
                  })),
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setCategoryFilter(pill.id)}
                    className={`text-xs sm:text-sm px-3.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
                      categoryFilter === pill.id
                        ? "bg-[var(--cta-primary)] text-[var(--cta-text)] border-transparent font-medium"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:border-[#78BE52]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {groupedSections.length === 0 ? (
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-10 text-center space-y-3">
                <p className="text-base font-medium">
                  No hay alojamientos con capacidad para {guestsCount} huéspedes
                  en esta categoría.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter("Todos");
                    setGuestsCount(2);
                  }}
                  className="text-sm font-medium text-[var(--accent-sky)] underline cursor-pointer"
                >
                  Restablecer filtros
                </button>
              </div>
            ) : (
              <div className="space-y-12">
                {groupedSections.map((group) => (
                  <div key={group.id} className="space-y-5">
                    <div className="border-l-2 border-[#78BE52] pl-4">
                      <h4 className="font-display text-2xl sm:text-3xl font-semibold">
                        {group.title}
                      </h4>
                      <p className="text-sm text-[var(--text-muted)]">
                        {group.subtitle}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {group.items.map((room) => {
                        const cover =
                          room.photos[0] || "/images/hero-ingruma.jpg";
                        const visibleAmenities = room.amenities.slice(0, 3);
                        const extraCount = Math.max(
                          0,
                          room.amenities.length - 3
                        );
                        const isMaintenance = room.status === "maintenance";
                        const isOccupied =
                          datesChecked && room.available_for_dates === false;
                        const canSelect =
                          !settings.seasonal_suspension &&
                          !isMaintenance &&
                          !isOccupied;

                        return (
                          <article
                            key={room.id}
                            onClick={() => {
                              setDetailRoom(room);
                              setDetailPhotoIdx(0);
                            }}
                            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#78BE52]/70 rounded-xl overflow-hidden flex flex-col group transition-colors cursor-pointer"
                          >
                            {/* Top Image + Floating Badges */}
                            <div className="relative w-full aspect-[16/10] shrink-0 bg-[var(--bg-elevated)] overflow-hidden">
                              <img
                                src={cover}
                                alt={room.name}
                                className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15 pointer-events-none" />

                              {/* Capacity Pill */}
                              <span className="absolute top-3 right-3 inline-flex items-center gap-1 bg-[#121814]/80 backdrop-blur-sm text-[#F6F3EC] text-xs font-medium px-2.5 py-1 rounded-full">
                                <Users className="w-3 h-3 text-[#78BE52]" />
                                {room.capacity}
                              </span>

                              {/* Status badge if checked */}
                              {(isMaintenance || datesChecked) && (
                                <span
                                  className={`absolute top-3 left-3 text-[11px] font-medium px-2.5 py-1 rounded-full ${
                                    isMaintenance
                                      ? "bg-[#6B4C3E] text-white"
                                      : room.available_for_dates
                                        ? "bg-[#78BE52] text-[#121814]"
                                        : "bg-[#8B3A3A] text-white"
                                  }`}
                                >
                                  {isMaintenance
                                    ? "Mantenimiento"
                                    : room.available_for_dates
                                      ? "Disponible"
                                      : "Ocupada"}
                                </span>
                              )}

                              {/* Price Pill */}
                              <div className="absolute bottom-3 left-3 bg-[#F6F3EC]/95 text-[#261C17] text-xs font-medium px-3.5 py-1 rounded-full shadow-xs">
                                desde{" "}
                                <span className="font-price text-sm">
                                  {formatCurrency(
                                    room.base_price,
                                    settings.currency
                                  )}
                                </span>{" "}
                                / noche
                              </div>
                            </div>

                            {/* Body */}
                            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                              <div>
                                <div className="flex items-baseline justify-between gap-2">
                                  <h5 className="font-display text-2xl font-semibold leading-tight">
                                    {room.name}
                                  </h5>
                                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                                    {room.size_sqm} m²
                                  </span>
                                </div>
                                <p className="mt-2 text-sm text-[var(--text-muted)] leading-relaxed line-clamp-3">
                                  {room.short_description}
                                </p>

                                {/* Compact Amenity Pills (max 3 + overflow) */}
                                <div className="mt-4 flex flex-wrap gap-1.5">
                                  {visibleAmenities.map((am) => (
                                    <span
                                      key={am}
                                      className="text-[11px] bg-[var(--bg-primary)] text-[var(--text-muted)] border border-[var(--border-subtle)] px-2.5 py-1 rounded-md"
                                    >
                                      {am}
                                    </span>
                                  ))}
                                  {extraCount > 0 && (
                                    <span className="text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] px-2 py-1 rounded-md">
                                      +{extraCount}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                                {nights > 0 && (
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-[var(--text-muted)]">
                                      Total {nights}{" "}
                                      {nights === 1 ? "noche" : "noches"}
                                    </span>
                                    <span className="font-price text-lg text-[var(--text-primary)]">
                                      {formatCurrency(
                                        room.base_price * nights,
                                        settings.currency
                                      )}
                                    </span>
                                  </div>
                                )}

                                <div className="flex items-center gap-2.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDetailRoom(room);
                                      setDetailPhotoIdx(0);
                                    }}
                                    className="px-3 py-2 text-xs font-medium rounded-md border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[#6B4C3E] transition-colors cursor-pointer"
                                  >
                                    Ver detalles
                                  </button>

                                  {settings.seasonal_suspension ? (
                                    <a
                                      href={getRoomWhatsAppUrl(room)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] text-xs font-semibold py-2 px-3 rounded-md transition-colors"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      WhatsApp
                                    </a>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={!canSelect}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelectRoom(room);
                                      }}
                                      className="flex-1 bg-[var(--cta-primary)] hover:bg-[var(--cta-hover)] disabled:opacity-45 text-[var(--cta-text)] text-xs font-medium py-2 px-3 rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      {isMaintenance
                                        ? "Mantenimiento"
                                        : isOccupied
                                          ? "No disponible"
                                          : "Seleccionar"}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: GUEST DETAILS + STICKY SUMMARY */}
      {step === 2 && selectedRoom && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleConfirmGuestForm}
            className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold">
                  Tus datos de reserva
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                  Completa tus datos para bloquear las fechas de{" "}
                  <strong>{selectedRoom.name}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Cambiar cabaña
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. Valentina Morales Ospina"
                  className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-md px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#78BE52]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@correo.com"
                  className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-md px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#78BE52]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="300 123 4567"
                  className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-md px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#78BE52]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Ciudad de procedencia
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ej. Manizales, Medellín, Bogotá..."
                  className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-md px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#78BE52]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Comentarios o decoración especial
                </label>
                <textarea
                  rows={3}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Aniversario, desayuno vegetariano, hora estimada de llegada..."
                  className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-md px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#78BE52]"
                />
              </div>
            </div>

            {bookingError && (
              <p className="text-xs sm:text-sm text-[#8B3A3A] bg-[#FDF1F1] border border-[#ECCACA] rounded-md px-3.5 py-2.5">
                {bookingError}
              </p>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                ← Volver
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="bg-[var(--cta-primary)] hover:bg-[var(--cta-hover)] disabled:opacity-60 text-[var(--cta-text)] text-sm font-medium px-6 py-2.5 rounded-md cursor-pointer"
              >
                {submitting
                  ? "Registrando solicitud..."
                  : "Continuar a Confirmación"}
              </button>
            </div>
          </form>

          {/* Sticky Stay Summary */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="relative w-full aspect-[16/9] shrink-0 bg-[var(--bg-elevated)] overflow-hidden">
              <img
                src={selectedRoom.photos[0] || "/images/hero-ingruma.jpg"}
                alt={selectedRoom.name}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            </div>
            <div className="p-6 space-y-4">
              <div>
                <span className="text-xs font-medium text-[var(--accent-sky)]">
                  {selectedRoom.category} · Hab. {selectedRoom.room_number}
                </span>
                <h4 className="font-display text-2xl font-semibold mt-0.5">
                  Resumen de Estadía
                </h4>
                <p className="text-sm text-[var(--text-muted)]">
                  {selectedRoom.name}
                </p>
              </div>

              <div className="space-y-2.5 text-sm border-y border-[var(--border-subtle)] py-4">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Llegada</span>
                  <span className="font-medium">
                    {formatShortDate(checkIn)} ({settings.check_in_time})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Salida</span>
                  <span className="font-medium">
                    {formatShortDate(checkOut)} ({settings.check_out_time})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Huéspedes</span>
                  <span className="font-medium">
                    {Math.min(guestsCount, selectedRoom.capacity)} huéspedes
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">
                    {nights} {nights === 1 ? "noche" : "noches"} ×{" "}
                    {formatCurrency(selectedRoom.base_price, settings.currency)}
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatCurrency(
                      selectedRoom.base_price * nights,
                      settings.currency
                    )}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-baseline">
                <span className="text-sm font-semibold">Total COP</span>
                <span className="font-display text-3xl font-semibold tabular-nums">
                  {formatCurrency(
                    selectedRoom.base_price * nights,
                    settings.currency
                  )}
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* STEP 3: ELECTRONIC PAYMENT & CONFIRMATION */}
      {step === 3 && selectedRoom && confirmedReservation && (
        <ElectronicPaymentPanel
          reservation={confirmedReservation}
          room={selectedRoom}
          settings={settings}
          onReservationUpdated={(updated) => setConfirmedReservation(updated)}
          onReset={resetBookingFlow}
        />
      )}

      {/* 5. EXCLUSIVE WHATSAPP DISCOUNTS BANNER */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[#24401E] text-[#F6F3EC] p-6 sm:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#78BE52]">
              <Sparkles className="w-4 h-4" />
              Comunidad del Mirador
            </span>
            <h3 className="font-display text-3xl sm:text-4xl font-medium">
              ¡Recibe descuentos exclusivos!
            </h3>
            <p className="text-sm text-[#D6E1D3] leading-relaxed">
              Suscríbete y recibe promociones especiales y tarifas de temporada
              directamente en tu WhatsApp.
            </p>
          </div>

          <div className="lg:col-span-6 space-y-2.5">
            <form
              onSubmit={handleSubscribe}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="tel"
                required
                value={subPhone}
                onChange={(e) => setSubPhone(e.target.value)}
                placeholder="Tu número de WhatsApp (ej. +57 300 123 4567)"
                className="flex-1 bg-[#F6F3EC] text-[#261C17] placeholder:text-[#6B5B53] rounded-md px-4 py-3 text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={subLoading}
                className="bg-[#78BE52] hover:bg-[#65A842] disabled:opacity-60 text-[#121814] font-semibold text-sm px-6 py-3 rounded-md transition-colors cursor-pointer shrink-0"
              >
                {subLoading ? "Enviando..." : "Suscribirme"}
              </button>
            </form>
            <p className="text-[11px] text-[#C0CEC0]">
              Solo enviamos tarifas preferenciales de temporada baja y cupos de
              última hora. Puedes darte de baja cuando quieras.
            </p>
            {subToast && (
              <p
                role="status"
                className={`text-xs font-medium px-3 py-2 rounded ${
                  subToast.type === "ok"
                    ? "bg-[#78BE52]/20 text-[#D7F5C7]"
                    : "bg-[#8B3A3A] text-white"
                }`}
              >
                {subToast.text}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* SLIDE-OVER DETAIL DRAWER ("Ver detalles") */}
      {detailRoom && (
        <div
          data-lenis-prevent
          onClick={() => setDetailRoom(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalles de ${detailRoom.name}`}
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-surface)] text-[var(--text-primary)] w-full max-w-xl h-full border-l border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            {/* Always-visible top bar with high-contrast Close button */}
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--accent-sky)] block">
                  {detailRoom.category} · Hab. {detailRoom.room_number}
                </span>
                <h4 className="font-display text-xl sm:text-2xl leading-tight truncate">
                  {detailRoom.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setDetailRoom(null)}
                aria-label="Cerrar detalles"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
                Cerrar
              </button>
            </div>

            {/* Independently scrollable content area (isolated from Lenis) */}
            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto overscroll-contain"
            >
              {/* Photo Carousel */}
              <div className="relative w-full aspect-[16/10] shrink-0 bg-[var(--bg-elevated)] overflow-hidden">
                <img
                  src={
                    detailRoom.photos[detailPhotoIdx] ||
                    "/images/hero-ingruma.jpg"
                  }
                  alt={detailRoom.name}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                {detailRoom.photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setDetailPhotoIdx(
                          (i) =>
                            (i - 1 + detailRoom.photos.length) %
                            detailRoom.photos.length
                        )
                      }
                      aria-label="Foto anterior"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#F6F3EC]/95 text-[#261C17] shadow flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDetailPhotoIdx(
                          (i) => (i + 1) % detailRoom.photos.length
                        )
                      }
                      aria-label="Foto siguiente"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#F6F3EC]/95 text-[#261C17] shadow flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="p-6 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-medium text-[var(--accent-sky)]">
                      {detailRoom.category} · Hab. {detailRoom.room_number}
                    </span>
                    <h4 className="font-display text-3xl font-semibold mt-0.5">
                      {detailRoom.name}
                    </h4>
                  </div>
                  <div className="text-right">
                    <div className="font-price text-2xl">
                      {formatCurrency(detailRoom.base_price, settings.currency)}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Temporada alta:{" "}
                      <span className="font-price text-sm">
                        {formatCurrency(
                          detailRoom.high_season_price,
                          settings.currency
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)] py-3 border-y border-[var(--border-subtle)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#78BE52]" />
                    Capacidad: {detailRoom.capacity} huéspedes
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Maximize2 className="w-4 h-4 text-[var(--accent-sky)]" />
                    {detailRoom.size_sqm} m²
                  </span>
                  <span>{detailRoom.beds}</span>
                </div>

                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {detailRoom.description}
                </p>

                <div>
                  <h5 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                    Incluye y amenidades
                  </h5>
                  <div className="flex flex-wrap gap-2">
                    {detailRoom.amenities.map((am) => (
                      <span
                        key={am}
                        className="text-xs bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-1 rounded-md"
                      >
                        {am}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg p-4 flex items-start gap-3">
                  <ShieldAlert className="w-4 h-4 text-[#78BE52] shrink-0 mt-0.5" />
                  <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                    <strong className="text-[var(--text-primary)] block mb-0.5">
                      Privacidad y convivencia en el santuario
                    </strong>
                    {getRoomPrivacyNote(detailRoom)}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 sticky bottom-0">
              <div className="text-xs text-[var(--text-muted)]">
                {nights > 0 && (
                  <span>
                    {nights} {nights === 1 ? "noche" : "noches"}:{" "}
                    <strong className="font-price text-[var(--text-primary)] text-lg font-normal">
                      {formatCurrency(
                        detailRoom.base_price * nights,
                        settings.currency
                      )}
                    </strong>
                  </span>
                )}
              </div>

              {settings.seasonal_suspension ? (
                <a
                  href={getRoomWhatsAppUrl(detailRoom)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-[#78BE52] hover:bg-[#65A842] text-[#121814] font-semibold text-sm px-5 py-2.5 rounded-md"
                >
                  <MessageCircle className="w-4 h-4" />
                  Reservar por WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  disabled={
                    detailRoom.status !== "available" ||
                    (datesChecked && detailRoom.available_for_dates === false)
                  }
                  onClick={() => handleSelectRoom(detailRoom)}
                  className="bg-[var(--cta-primary)] hover:bg-[var(--cta-hover)] disabled:opacity-45 text-[var(--cta-text)] text-sm font-medium px-6 py-2.5 rounded-md cursor-pointer"
                >
                  Seleccionar alojamiento
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
