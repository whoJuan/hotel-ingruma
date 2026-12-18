"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Search, X } from "lucide-react";
import {
  buildWhatsAppUrl,
  formatCurrency,
  formatShortDate,
  GUEST_TIER_LABELS,
  RESERVATION_STATUS_LABELS,
} from "@/lib/format";
import type {
  Guest,
  GuestTier,
  HotelSettings,
  Reservation,
} from "@/lib/types";

const TIER_STYLE: Record<GuestTier, string> = {
  vip: "bg-[#FDF3E3] text-[#8A5612] border-[#EED3A4]",
  frequent: "bg-[#EAF6F0] text-[#156E46] border-[#C1E4D1]",
  standard: "bg-[#F2F0EC] text-[#555B56] border-[#DFDAD0]",
};

export function CrmClient({
  initialGuests,
  settings,
}: {
  initialGuests: Guest[];
  settings: HotelSettings;
}) {
  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  // Selected guest drawer
  const [activeGuest, setActiveGuest] = useState<Guest | null>(null);
  const [guestHistory, setGuestHistory] = useState<Reservation[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [editTier, setEditTier] = useState<GuestTier>("standard");
  const [editTags, setEditTags] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editCity, setEditCity] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const filtered = useMemo(() => {
    return guests.filter((g) => {
      if (tierFilter !== "all" && g.tier !== tierFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hit =
          g.full_name.toLowerCase().includes(q) ||
          g.email.toLowerCase().includes(q) ||
          g.phone.toLowerCase().includes(q) ||
          g.city.toLowerCase().includes(q) ||
          g.tags.some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [guests, tierFilter, query]);

  async function openGuestDrawer(guest: Guest) {
    setActiveGuest(guest);
    setEditTier(guest.tier);
    setEditTags(guest.tags.join(", "));
    setEditNotes(guest.notes);
    setEditCity(guest.city);
    setSavedNotice(false);
    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/guests/${guest.id}`);
      if (res.ok) {
        const data = await res.json();
        setGuestHistory(data.reservations || []);
      }
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleSaveGuest(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGuest) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch(`/api/guests/${activeGuest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: editTier,
          city: editCity,
          tags: editTags
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          notes: editNotes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setGuests((prev) =>
          prev.map((g) => (g.id === data.guest.id ? data.guest : g))
        );
        setActiveGuest(data.guest);
        setSavedNotice(true);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[#192721]">CRM de Huéspedes</h1>
        <p className="text-sm text-[#626963]">
          Historial de estadías, consumo acumulado, preferencias y contacto directo
          por WhatsApp.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E3DED3] rounded-md p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Todos"],
              ["vip", "VIP"],
              ["frequent", "Frecuentes"],
              ["standard", "Estándar"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTierFilter(val)}
              className={`text-xs px-3 py-1.5 rounded border transition-colors cursor-pointer ${
                tierFilter === val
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
            placeholder="Buscar huésped, ciudad o etiqueta..."
            className="w-full border border-[#D8D0C2] rounded-md pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#192721]"
          />
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white border border-[#E3DED3] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E3DED3] text-left text-[#626963]">
                <th className="py-3 px-4 font-medium">Huésped</th>
                <th className="py-3 px-4 font-medium">Nivel</th>
                <th className="py-3 px-4 font-medium">Etiquetas / Preferencias</th>
                <th className="py-3 px-4 font-medium text-right">Estadías</th>
                <th className="py-3 px-4 font-medium text-right">Consumo total</th>
                <th className="py-3 px-4 font-medium">Última visita</th>
                <th className="py-3 px-4 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-[#626963]"
                  >
                    Sin huéspedes para este criterio.
                  </td>
                </tr>
              ) : (
                filtered.map((g) => (
                  <tr
                    key={g.id}
                    onClick={() => openGuestDrawer(g)}
                    className="border-b border-[#EFEAE0] last:border-b-0 hover:bg-[#FAF8F4] cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#192721]">
                        {g.full_name}
                      </div>
                      <div className="text-[11px] text-[#626963]">
                        {g.city ? `${g.city} · ` : ""}
                        {g.email}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                          TIER_STYLE[g.tier]
                        }`}
                      >
                        {GUEST_TIER_LABELS[g.tier]}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {g.tags.length === 0 ? (
                          <span className="text-[#9A9488]">—</span>
                        ) : (
                          g.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="bg-[#F5F3EE] border border-[#E3DED3] px-2 py-0.5 rounded text-[11px] text-[#434B45]"
                            >
                              {tag}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {g.total_stays ?? 0}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">
                      {formatCurrency(g.total_spent ?? 0, settings.currency)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#626963]">
                      {formatShortDate(g.last_stay)}
                    </td>
                    <td
                      className="py-3 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={buildWhatsAppUrl(
                            { ...settings, whatsapp_number: g.phone },
                            `Hola ${g.full_name}, te saludamos desde ${settings.hotel_name}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#156E46] border border-[#C1E4D1] bg-[#EAF6F0] px-2 py-1 rounded"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => openGuestDrawer(g)}
                          className="text-[11px] font-medium text-[#192721] border border-[#D8D0C2] px-2 py-1 rounded hover:bg-[#EFECE4] cursor-pointer"
                        >
                          Ficha CRM
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Guest Detail Drawer */}
      {activeGuest && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex justify-end"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto border-l border-[#E3DED3] p-6 space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEAE0] pb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#192721]">
                  {activeGuest.full_name}
                </h2>
                <p className="text-xs text-[#626963] mt-0.5">
                  {activeGuest.email} · {activeGuest.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveGuest(null)}
                className="p-1 text-[#626963] hover:text-[#192721] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#FAF8F4] border border-[#E3DED3] rounded p-3">
                <span className="text-[#626963] block">Total estadías</span>
                <span className="text-lg font-semibold tabular-nums">
                  {activeGuest.total_stays ?? 0}
                </span>
              </div>
              <div className="bg-[#FAF8F4] border border-[#E3DED3] rounded p-3">
                <span className="text-[#626963] block">Valor histórico</span>
                <span className="text-lg font-semibold tabular-nums">
                  {formatCurrency(
                    activeGuest.total_spent ?? 0,
                    settings.currency
                  )}
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveGuest} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Segmento CRM
                  </label>
                  <select
                    value={editTier}
                    onChange={(e) => setEditTier(e.target.value as GuestTier)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-xs"
                  >
                    <option value="standard">Estándar</option>
                    <option value="frequent">Frecuente</option>
                    <option value="vip">VIP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#434B45] mb-1">
                  Etiquetas de preferencia (separadas por coma)
                </label>
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  placeholder="Ej. Vegetariano, Piso alto, Aniversario"
                  className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#434B45] mb-1">
                  Notas internas del equipo
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Preferencias, detalles de facturación o comentarios..."
                  className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <a
                  href={buildWhatsAppUrl(
                    { ...settings, whatsapp_number: activeGuest.phone },
                    `Hola ${activeGuest.full_name}, te escribimos de ${settings.hotel_name}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#156E46] hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Abrir chat WhatsApp
                </a>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#192721] text-white text-xs font-medium px-4 py-2 rounded-md cursor-pointer"
                >
                  {saving ? "Guardando..." : "Guardar ficha CRM"}
                </button>
              </div>
              {savedNotice && (
                <p className="text-xs text-[#156E46]">
                  Ficha actualizada correctamente.
                </p>
              )}
            </form>

            {/* Reservation History */}
            <div className="border-t border-[#EFEAE0] pt-4">
              <h3 className="text-xs font-semibold text-[#192721] mb-3">
                Historial de reservas
              </h3>
              {loadingHistory ? (
                <p className="text-xs text-[#626963]">Cargando historial...</p>
              ) : guestHistory.length === 0 ? (
                <p className="text-xs text-[#626963]">Sin reservas registradas.</p>
              ) : (
                <div className="space-y-2">
                  {guestHistory.map((r) => (
                    <div
                      key={r.id}
                      className="border border-[#E3DED3] rounded p-3 text-xs flex justify-between items-center gap-2"
                    >
                      <div>
                        <div className="font-medium text-[#192721]">
                          {r.room_name} ·{" "}
                          <span className="font-mono">{r.code}</span>
                        </div>
                        <div className="text-[#626963] mt-0.5">
                          {formatShortDate(r.check_in)} →{" "}
                          {formatShortDate(r.check_out)} ({r.nights} noches)
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">
                          {formatCurrency(r.total_price, settings.currency)}
                        </div>
                        <div className="text-[11px] text-[#626963]">
                          {RESERVATION_STATUS_LABELS[r.status]}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
