"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Plus, Search, X } from "lucide-react";
import {
  buildWhatsAppUrl,
  calculateNights,
  formatCurrency,
  formatShortDate,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  RESERVATION_SOURCE_LABELS,
  RESERVATION_STATUS_LABELS,
} from "@/lib/format";
import type {
  HotelSettings,
  PaymentMethod,
  PaymentStatus,
  Reservation,
  ReservationSource,
  ReservationStatus,
  Room,
} from "@/lib/types";

const PAYMENT_STYLE: Record<PaymentStatus, string> = {
  paid: "bg-[#EAF6F0] text-[#156E46] border-[#C1E4D1]",
  partial: "bg-[#E8F1F8] text-[#1E5485] border-[#C1D8EE]",
  unpaid: "bg-[#F2F0EC] text-[#626963] border-[#DFDAD0]",
  failed: "bg-[#FDF1F1] text-[#8B3A3A] border-[#ECCACA]",
  refunded: "bg-[#F2F0EC] text-[#555B56] border-[#DFDAD0]",
};

const STATUS_STYLE: Record<ReservationStatus, string> = {
  pending: "bg-[#FEF6E6] text-[#946113] border-[#F4DFB4]",
  confirmed: "bg-[#EAF6F0] text-[#156E46] border-[#C1E4D1]",
  checked_in: "bg-[#E8F1F8] text-[#1E5485] border-[#C1D8EE]",
  checked_out: "bg-[#F2F0EC] text-[#555B56] border-[#DFDAD0]",
  cancelled: "bg-[#FDF1F1] text-[#8B3A3A] border-[#ECCACA]",
};

export function ReservationsClient({
  initialReservations,
  rooms,
  settings,
}: {
  initialReservations: Reservation[];
  rooms: Room[];
  settings: HotelSettings;
}) {
  const [reservations, setReservations] =
    useState<Reservation[]>(initialReservations);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Manual reservation modal
  const [modalOpen, setModalOpen] = useState(false);
  const [roomId, setRoomId] = useState<number>(rooms[0]?.id ?? 0);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [checkIn, setCheckIn] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [checkOut, setCheckOut] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [guestsCount, setGuestsCount] = useState(2);
  const [source, setSource] = useState<ReservationSource>("whatsapp");
  const [initialStatus, setInitialStatus] =
    useState<ReservationStatus>("confirmed");
  const [useHighSeason, setUseHighSeason] = useState(false);
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return reservations.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hit =
          r.code.toLowerCase().includes(q) ||
          (r.guest_name || "").toLowerCase().includes(q) ||
          (r.guest_email || "").toLowerCase().includes(q) ||
          (r.room_name || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [reservations, statusFilter, query]);

  async function handleStatusChange(id: number, status: ReservationStatus) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/reservations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = await res.json();
        setReservations((prev) =>
          prev.map((r) => (r.id === id ? data.reservation : r))
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  const selectedRoom = rooms.find((r) => r.id === roomId);
  const previewNights = calculateNights(checkIn, checkOut);
  const previewRate = selectedRoom
    ? useHighSeason
      ? selectedRoom.high_season_price
      : selectedRoom.base_price
    : 0;

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: roomId,
          full_name: fullName,
          email,
          phone,
          city,
          check_in: checkIn,
          check_out: checkOut,
          guests_count: guestsCount,
          source,
          status: initialStatus,
          use_high_season: useHighSeason,
          special_requests: notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "No se pudo crear la reserva.");
        return;
      }
      setReservations((prev) => [data.reservation, ...prev]);
      setModalOpen(false);
      setFullName("");
      setEmail("");
      setPhone("");
      setCity("");
      setNotes("");
    } catch {
      setFormError("Error de conexión al guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#192721]">Reservas</h1>
          <p className="text-sm text-[#626963]">
            Control de llegadas, estados y registro de reservas por WhatsApp o
            recepción.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 bg-[#192721] hover:bg-[#273B32] text-white text-xs font-medium px-4 py-2.5 rounded-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Registrar reserva manual
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E3DED3] rounded-md p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Todas"],
              ["pending", "Pendientes"],
              ["confirmed", "Confirmadas"],
              ["checked_in", "En estancia"],
              ["checked_out", "Finalizadas"],
              ["cancelled", "Canceladas"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`text-xs px-3 py-1.5 rounded border transition-colors cursor-pointer ${
                statusFilter === val
                  ? "bg-[#192721] text-white border-[#192721]"
                  : "bg-[#FAF8F4] text-[#434B45] border-[#E3DED3] hover:border-[#9A6B3F]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#626963] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar código, huésped o habitación..."
            className="w-full border border-[#D8D0C2] rounded-md pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#192721]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E3DED3] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E3DED3] text-left text-[#626963]">
                <th className="py-3 px-4 font-medium">Código / Canal</th>
                <th className="py-3 px-4 font-medium">Huésped</th>
                <th className="py-3 px-4 font-medium">Habitación</th>
                <th className="py-3 px-4 font-medium">Fechas</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium">Pago</th>
                <th className="py-3 px-4 font-medium">Estado</th>
                <th className="py-3 px-4 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-sm text-[#626963]"
                  >
                    No hay reservas que coincidan con el filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((res) => (
                  <tr
                    key={res.id}
                    className="border-b border-[#EFEAE0] last:border-b-0 hover:bg-[#FAF8F4]/70"
                  >
                    <td className="py-3 px-4 align-top">
                      <div className="font-mono font-medium text-[#192721]">
                        {res.code}
                      </div>
                      <div className="text-[11px] text-[#626963] mt-0.5">
                        {RESERVATION_SOURCE_LABELS[res.source]}
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="font-medium text-[#192721]">
                        {res.guest_name}
                      </div>
                      <div className="text-[11px] text-[#626963]">
                        {res.guest_phone} · {res.guest_email}
                      </div>
                      {res.special_requests && (
                        <div className="text-[11px] text-[#9A6B3F] mt-0.5 max-w-xs truncate">
                          “{res.special_requests}”
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="font-medium text-[#192721]">
                        {res.room_name}
                      </div>
                      <div className="text-[11px] text-[#626963]">
                        Hab. {res.room_number} · {res.guests_count} huésp.
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <div>{formatShortDate(res.check_in)}</div>
                      <div className="text-[11px] text-[#626963]">
                        → {formatShortDate(res.check_out)} ({res.nights} n.)
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top text-right tabular-nums font-semibold text-[#192721] whitespace-nowrap">
                      {formatCurrency(res.total_price, settings.currency)}
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${
                          PAYMENT_STYLE[res.payment_status]
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[res.payment_status]}
                      </span>
                      {res.paid_amount > 0 && (
                        <div className="text-[11px] text-[#626963] mt-0.5 tabular-nums">
                          {formatCurrency(res.paid_amount, settings.currency)}
                          {res.payment_method
                            ? ` · ${
                                PAYMENT_METHOD_LABELS[
                                  res.payment_method as PaymentMethod
                                ] || res.payment_method
                              }`
                            : ""}
                        </div>
                      )}
                      {res.payment_reference && (
                        <div className="text-[10px] font-mono text-[#8A8479]">
                          {res.payment_reference}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <select
                        value={res.status}
                        disabled={updatingId === res.id}
                        onChange={(e) =>
                          handleStatusChange(
                            res.id,
                            e.target.value as ReservationStatus
                          )
                        }
                        className={`text-[11px] font-medium px-2 py-1 rounded border cursor-pointer ${
                          STATUS_STYLE[res.status]
                        }`}
                      >
                        {(
                          Object.keys(
                            RESERVATION_STATUS_LABELS
                          ) as ReservationStatus[]
                        ).map((st) => (
                          <option key={st} value={st}>
                            {RESERVATION_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 align-top text-right">
                      {res.guest_phone && (
                        <a
                          href={buildWhatsAppUrl(
                            { ...settings, whatsapp_number: res.guest_phone },
                            `Hola ${res.guest_name}, te contactamos de ${settings.hotel_name} por tu reserva ${res.code} (${formatShortDate(res.check_in)} - ${formatShortDate(res.check_out)}).`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#156E46] border border-[#C1E4D1] bg-[#EAF6F0] hover:bg-[#DCF0E6] px-2.5 py-1 rounded"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Reservation Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E3DED3] rounded-lg w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFEAE0]">
              <h2 className="text-base font-semibold">
                Nueva reserva manual (Recepción / WhatsApp)
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#626963] hover:text-[#192721] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManual} className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Habitación
                  </label>
                  <select
                    value={roomId}
                    onChange={(e) => setRoomId(Number(e.target.value))}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} (Hab. {r.room_number}) —{" "}
                        {formatCurrency(r.base_price, settings.currency)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Llegada
                  </label>
                  <input
                    type="date"
                    required
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Salida
                  </label>
                  <input
                    type="date"
                    required
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Nombre del huésped *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    WhatsApp / Teléfono *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Correo electrónico *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Canal de origen
                  </label>
                  <select
                    value={source}
                    onChange={(e) =>
                      setSource(e.target.value as ReservationSource)
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="admin">Recepción directa</option>
                    <option value="walk_in">Walk-in</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Estado inicial
                  </label>
                  <select
                    value={initialStatus}
                    onChange={(e) =>
                      setInitialStatus(e.target.value as ReservationStatus)
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  >
                    <option value="confirmed">Confirmada</option>
                    <option value="pending">Pendiente</option>
                    <option value="checked_in">En estancia</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Huéspedes
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedRoom?.capacity ?? 6}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useHighSeason}
                      onChange={(e) => setUseHighSeason(e.target.checked)}
                    />
                    Aplicar tarifa temporada alta (
                    {formatCurrency(
                      selectedRoom?.high_season_price ?? 0,
                      settings.currency
                    )}
                    )
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Notas / Solicitudes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="bg-[#FAF8F4] border border-[#E3DED3] rounded p-3 flex justify-between items-center text-xs">
                <span>
                  {previewNights} noches ×{" "}
                  {formatCurrency(previewRate, settings.currency)}
                </span>
                <span className="font-semibold text-sm">
                  Total:{" "}
                  {formatCurrency(
                    previewNights * previewRate,
                    settings.currency
                  )}
                </span>
              </div>

              {formError && (
                <p className="text-xs text-[#8B3A3A] bg-[#FDF1F1] border border-[#ECCACA] rounded px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#626963] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#192721] text-white text-xs font-medium px-4 py-2.5 rounded-md cursor-pointer"
                >
                  {saving ? "Guardando..." : "Guardar reserva"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
