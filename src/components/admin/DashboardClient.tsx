"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, MessageCircle } from "lucide-react";
import {
  buildWhatsAppUrl,
  formatCurrency,
  formatShortDate,
  RESERVATION_SOURCE_LABELS,
  RESERVATION_STATUS_LABELS,
} from "@/lib/format";
import type {
  DashboardMetrics,
  HotelSettings,
  Reservation,
  ReservationStatus,
} from "@/lib/types";

const STATUS_STYLE: Record<ReservationStatus, string> = {
  pending: "bg-[#FEF6E6] text-[#946113] border-[#F4DFB4]",
  confirmed: "bg-[#EAF6F0] text-[#156E46] border-[#C1E4D1]",
  checked_in: "bg-[#E8F1F8] text-[#1E5485] border-[#C1D8EE]",
  checked_out: "bg-[#F2F0EC] text-[#555B56] border-[#DFDAD0]",
  cancelled: "bg-[#FDF1F1] text-[#8B3A3A] border-[#ECCACA]",
};

export function DashboardClient({
  initialMetrics,
  settings,
}: {
  initialMetrics: DashboardMetrics;
  settings: HotelSettings;
}) {
  const [metrics, setMetrics] = useState<DashboardMetrics>(initialMetrics);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const maxRevenue = Math.max(
    1,
    ...metrics.monthlySeries.map((m) => m.revenue)
  );
  const maxRoomRevenue = Math.max(
    1,
    ...metrics.roomPerformance.map((r) => r.revenue)
  );
  const totalBookingsCount = Math.max(
    1,
    metrics.sourceBreakdown.reduce((acc, s) => acc + s.count, 0)
  );

  async function quickStatusChange(id: number, status: ReservationStatus) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/reservations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const refreshed = await fetch("/api/metrics");
        if (refreshed.ok) {
          const data = await refreshed.json();
          setMetrics(data.metrics);
        }
      }
    } finally {
      setUpdatingId(null);
    }
  }

  function renderMovementRow(item: Reservation, kind: "in" | "out") {
    return (
      <div
        key={item.id}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-b border-[#EFEAE0] last:border-b-0"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-[#192721] truncate">
              {item.guest_name}
            </span>
            <span className="text-[11px] font-mono text-[#626963]">
              {item.code}
            </span>
          </div>
          <p className="text-xs text-[#626963] mt-0.5">
            Hab. {item.room_number} ({item.room_name}) · {item.nights}{" "}
            {item.nights === 1 ? "noche" : "noches"} ·{" "}
            {formatCurrency(item.total_price, settings.currency)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {item.guest_phone && (
            <a
              href={buildWhatsAppUrl(
                { ...settings, whatsapp_number: item.guest_phone },
                `Hola ${item.guest_name}, te escribimos desde ${settings.hotel_name} respecto a tu reserva ${item.code}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              title="Escribir por WhatsApp"
              className="p-1.5 rounded border border-[#D8D0C2] text-[#156E46] hover:bg-[#EAF6F0]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            disabled={updatingId === item.id}
            onClick={() =>
              quickStatusChange(
                item.id,
                kind === "in" ? "checked_in" : "checked_out"
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded bg-[#192721] text-white hover:bg-[#273B32] disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            {kind === "in" ? "Registrar ingreso" : "Registrar salida"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#192721]">
            Métricas y Operación Diaria
          </h1>
          <p className="text-sm text-[#626963]">
            Panorama financiero, ocupación en tiempo real y movimientos de recepción.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/settings"
            className={`text-xs font-medium px-3 py-2 rounded-md border transition-colors ${
              settings.seasonal_suspension
                ? "bg-[#EAF6F0] border-[#BFE3CF] text-[#156E46]"
                : "bg-white border-[#D8D0C2] text-[#192721] hover:bg-[#FAF8F4]"
            }`}
          >
            {settings.seasonal_suspension
              ? "Modo Temporada Activo (WhatsApp)"
              : "Reservas web activas"}
          </Link>
          <Link
            href="/admin/reservations"
            className="text-xs font-medium px-3.5 py-2 rounded-md bg-[#192721] text-white hover:bg-[#273B32] inline-flex items-center gap-1.5"
          >
            Gestionar reservas
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Strip — typographic, flat 1px bordered surfaces */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E3DED3] rounded-md p-4">
          <p className="text-xs text-[#626963]">Ocupación hoy</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#192721]">
            {metrics.kpis.occupancyRate}%
          </p>
          <p className="mt-1 text-xs text-[#626963] tabular-nums">
            {metrics.kpis.occupiedRoomsToday} de {metrics.kpis.totalActiveRooms}{" "}
            habitaciones
          </p>
        </div>

        <div className="bg-white border border-[#E3DED3] rounded-md p-4">
          <p className="text-xs text-[#626963]">Ingresos del mes</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#192721]">
            {formatCurrency(metrics.kpis.monthlyRevenue, settings.currency)}
          </p>
          <p className="mt-1 text-xs text-[#626963]">
            Acumulado: {formatCurrency(metrics.kpis.totalRevenue, settings.currency)}
          </p>
        </div>

        <div className="bg-white border border-[#E3DED3] rounded-md p-4">
          <p className="text-xs text-[#626963]">Tarifa promedio (ADR)</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#192721]">
            {formatCurrency(metrics.kpis.adr, settings.currency)}
          </p>
          <p className="mt-1 text-xs text-[#626963]">
            RevPAR: {formatCurrency(metrics.kpis.revpar, settings.currency)}
          </p>
        </div>

        <div className="bg-white border border-[#E3DED3] rounded-md p-4">
          <p className="text-xs text-[#626963]">Reservas por atender</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#9A6B3F]">
            {metrics.kpis.pendingCount}
          </p>
          <p className="mt-1 text-xs text-[#626963]">
            {metrics.kpis.confirmedCount} confirmadas · {metrics.kpis.checkedInCount}{" "}
            en casa
          </p>
        </div>

        <div className="bg-white border border-[#E3DED3] rounded-md p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-[#626963]">Base CRM Huéspedes</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#192721]">
            {metrics.kpis.totalGuests}
          </p>
          <p className="mt-1 text-xs text-[#626963]">
            {metrics.kpis.vipGuests} clientes VIP registrados
          </p>
        </div>
      </section>

      {/* Main Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 6-Month Revenue Bar Chart */}
        <div className="lg:col-span-2 bg-white border border-[#E3DED3] rounded-md p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#192721]">
                Ingresos mensuales por hospedaje (últimos 6 meses)
              </h2>
              <p className="text-xs text-[#626963]">
                Reservas activas y finalizadas según fecha de llegada
              </p>
            </div>
            {hoveredMonth !== null && metrics.monthlySeries[hoveredMonth] && (
              <div className="text-right text-xs">
                <span className="font-semibold text-[#192721]">
                  {formatCurrency(
                    metrics.monthlySeries[hoveredMonth].revenue,
                    settings.currency
                  )}
                </span>{" "}
                <span className="text-[#626963]">
                  ({metrics.monthlySeries[hoveredMonth].nights} noches)
                </span>
              </div>
            )}
          </div>

          <div className="h-56 flex items-end gap-3 pt-6 pb-2 border-b border-[#EFEAE0]">
            {metrics.monthlySeries.map((m, idx) => {
              const pct = Math.max(4, Math.round((m.revenue / maxRevenue) * 100));
              const isCurrent = idx === metrics.monthlySeries.length - 1;
              return (
                <div
                  key={m.month}
                  onMouseEnter={() => setHoveredMonth(idx)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                >
                  <span className="text-[11px] tabular-nums text-[#626963] mb-1.5 opacity-85 group-hover:opacity-100">
                    {m.revenue > 0
                      ? `${Math.round(m.revenue / 1000).toLocaleString("es-CO")}k`
                      : "0"}
                  </span>
                  <div className="w-full max-w-[54px] flex items-end justify-center h-[150px]">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-t transition-colors ${
                        isCurrent
                          ? "bg-[#9A6B3F]"
                          : "bg-[#192721]/80 group-hover:bg-[#192721]"
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex gap-3 pt-2">
            {metrics.monthlySeries.map((m) => (
              <div
                key={m.month}
                className="flex-1 text-center text-xs text-[#626963]"
              >
                <div className="font-medium text-[#192721]">{m.label}</div>
                <div className="text-[11px]">
                  {m.bookings} {m.bookings === 1 ? "res." : "res."}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Status & Source Breakdown */}
        <div className="bg-white border border-[#E3DED3] rounded-md p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-sm font-semibold text-[#192721] mb-3">
              Reservas por estado
            </h2>
            <div className="space-y-2">
              {metrics.statusBreakdown.map((item) => (
                <div
                  key={item.status}
                  className="flex items-center justify-between text-xs py-1"
                >
                  <span
                    className={`px-2 py-0.5 rounded border font-medium ${
                      STATUS_STYLE[item.status]
                    }`}
                  >
                    {RESERVATION_STATUS_LABELS[item.status]}
                  </span>
                  <div className="text-right tabular-nums">
                    <span className="font-semibold text-[#192721]">
                      {item.count}
                    </span>{" "}
                    <span className="text-[#626963]">
                      · {formatCurrency(item.revenue, settings.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFEAE0]">
            <h3 className="text-xs font-semibold text-[#192721] mb-2.5">
              Canales de origen
            </h3>
            <div className="space-y-2">
              {metrics.sourceBreakdown.map((src) => {
                const pct = Math.round((src.count / totalBookingsCount) * 100);
                return (
                  <div key={src.source} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#434B45]">
                        {RESERVATION_SOURCE_LABELS[src.source]}
                      </span>
                      <span className="tabular-nums text-[#626963]">
                        {src.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#EFEAE0] rounded-full overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[#192721]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Today's Operational Queue + Room Performance */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Today Check-ins / Check-outs */}
        <div className="bg-white border border-[#E3DED3] rounded-md p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#192721]">
              Movimientos de hoy ({formatShortDate(new Date().toISOString().slice(0, 10))})
            </h2>
            <Link
              href="/admin/reservations"
              className="text-xs text-[#9A6B3F] hover:underline"
            >
              Ver todas
            </Link>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-[#626963] mb-1">
                Llegadas programadas ({metrics.todayMovements.checkIns.length})
              </p>
              {metrics.todayMovements.checkIns.length === 0 ? (
                <p className="text-xs text-[#8A8479] py-2 border-b border-[#EFEAE0]">
                  Sin llegadas pendientes para hoy.
                </p>
              ) : (
                metrics.todayMovements.checkIns.map((r) =>
                  renderMovementRow(r, "in")
                )
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-[#626963] mb-1">
                Salidas programadas ({metrics.todayMovements.checkOuts.length})
              </p>
              {metrics.todayMovements.checkOuts.length === 0 ? (
                <p className="text-xs text-[#8A8479] py-2">
                  Sin salidas activas para hoy.
                </p>
              ) : (
                metrics.todayMovements.checkOuts.map((r) =>
                  renderMovementRow(r, "out")
                )
              )}
            </div>
          </div>
        </div>

        {/* Room Revenue Table */}
        <div className="bg-white border border-[#E3DED3] rounded-md p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#192721]">
              Rendimiento por habitación
            </h2>
            <Link
              href="/admin/rooms"
              className="text-xs text-[#9A6B3F] hover:underline"
            >
              Editar precios y fotos
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E3DED3] text-[#626963] text-left">
                  <th className="py-2 font-medium">Habitación</th>
                  <th className="py-2 font-medium text-right">Reservas</th>
                  <th className="py-2 font-medium text-right">Noches</th>
                  <th className="py-2 font-medium text-right">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                {metrics.roomPerformance.map((room) => {
                  const pct = Math.round((room.revenue / maxRoomRevenue) * 100);
                  return (
                    <tr
                      key={room.room_id}
                      className="border-b border-[#EFEAE0] last:border-b-0"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#192721]">
                          {room.name}
                        </div>
                        <div className="mt-1 h-1 w-28 bg-[#EFEAE0] rounded-full overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full bg-[#9A6B3F]"
                          />
                        </div>
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {room.bookings}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {room.nights}
                      </td>
                      <td className="py-2.5 text-right font-medium tabular-nums">
                        {formatCurrency(room.revenue, settings.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
