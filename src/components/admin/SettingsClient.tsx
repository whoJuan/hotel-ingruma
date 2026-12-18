"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, MessageCircle } from "lucide-react";
import { buildWhatsAppUrl, formatWhatsAppDisplay } from "@/lib/format";
import type { HotelSettings } from "@/lib/types";

export function SettingsClient({
  initialSettings,
}: {
  initialSettings: HotelSettings;
}) {
  const router = useRouter();
  const [form, setForm] = useState<HotelSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const testWhatsAppUrl = buildWhatsAppUrl(form);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar la configuración.");
        return;
      }
      setForm(data.settings);
      setSavedOk(true);
      router.refresh();
    } catch {
      setError("Error de conexión al guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-[#192721]">
          Control de Temporada, WhatsApp y Sitio Web
        </h1>
        <p className="text-sm text-[#626963]">
          Activa o desactiva las reservas online por temporada y define el número
          de WhatsApp al que se redirigirá a los visitantes.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Seasonal Suspension Master Control */}
        <section
          className={`border rounded-lg p-5 transition-colors ${
            form.seasonal_suspension
              ? "bg-[#EAF6F0] border-[#9FD4B6]"
              : "bg-white border-[#E3DED3]"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <MessageCircle
                  className={`w-5 h-5 ${
                    form.seasonal_suspension
                      ? "text-[#156E46]"
                      : "text-[#626963]"
                  }`}
                />
                <h2 className="text-base font-semibold text-[#192721]">
                  Suspender reservas en la web por temporada
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#434B45] max-w-2xl">
                {form.seasonal_suspension
                  ? "ACTIVO: El catálogo y precios siguen visibles, pero el formulario web está bloqueado y todos los botones redirigen directamente a WhatsApp."
                  : "INACTIVO: Los huéspedes pueden reservar habitaciones directamente desde la web pública."}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={form.seasonal_suspension}
              onClick={() =>
                setForm({
                  ...form,
                  seasonal_suspension: !form.seasonal_suspension,
                })
              }
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                form.seasonal_suspension ? "bg-[#156E46]" : "bg-[#C9C2B5]"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                  form.seasonal_suspension ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="mt-5 pt-5 border-t border-black/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-[#192721] mb-1">
                Número de WhatsApp (con código de país) *
              </label>
              <input
                type="text"
                required
                value={form.whatsapp_number}
                onChange={(e) =>
                  setForm({ ...form, whatsapp_number: e.target.value })
                }
                placeholder="573001234567"
                className="w-full bg-white border border-[#D8D0C2] rounded-md px-3 py-2 text-sm font-mono"
              />
              <p className="text-[11px] text-[#626963] mt-1">
                Vista previa: {formatWhatsAppDisplay(form.whatsapp_number)} ·{" "}
                <a
                  href={testWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#156E46] underline inline-flex items-center gap-0.5"
                >
                  Probar enlace <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#192721] mb-1">
                  Inicio de temporada
                </label>
                <input
                  type="date"
                  value={form.suspension_start || ""}
                  onChange={(e) =>
                    setForm({ ...form, suspension_start: e.target.value || null })
                  }
                  className="w-full bg-white border border-[#D8D0C2] rounded-md px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#192721] mb-1">
                  Fin estimado
                </label>
                <input
                  type="date"
                  value={form.suspension_end || ""}
                  onChange={(e) =>
                    setForm({ ...form, suspension_end: e.target.value || null })
                  }
                  className="w-full bg-white border border-[#D8D0C2] rounded-md px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#192721] mb-1">
                Título del aviso en la web pública
              </label>
              <input
                type="text"
                value={form.suspension_title}
                onChange={(e) =>
                  setForm({ ...form, suspension_title: e.target.value })
                }
                className="w-full bg-white border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#192721] mb-1">
                Mensaje explicativo para los huéspedes
              </label>
              <textarea
                rows={2}
                value={form.suspension_message}
                onChange={(e) =>
                  setForm({ ...form, suspension_message: e.target.value })
                }
                className="w-full bg-white border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#192721] mb-1">
                Mensaje predeterminado al abrir WhatsApp
              </label>
              <input
                type="text"
                value={form.whatsapp_message}
                onChange={(e) =>
                  setForm({ ...form, whatsapp_message: e.target.value })
                }
                className="w-full bg-white border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        {/* General Hotel Settings */}
        <section className="bg-white border border-[#E3DED3] rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#192721]">
            Información general del hotel
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-[#434B45] mb-1">
                Nombre del hotel
              </label>
              <input
                type="text"
                required
                value={form.hotel_name}
                onChange={(e) =>
                  setForm({ ...form, hotel_name: e.target.value })
                }
                className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#434B45] mb-1">
                Moneda principal
              </label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              >
                <option value="COP">COP — Peso colombiano</option>
                <option value="USD">USD — Dólar estadounidense</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#434B45] mb-1">
                Subtítulo / Eslogan
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#434B45] mb-1">
                Correo de contacto
              </label>
              <input
                type="email"
                value={form.contact_email}
                onChange={(e) =>
                  setForm({ ...form, contact_email: e.target.value })
                }
                className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#434B45] mb-1">
                  Check-in
                </label>
                <input
                  type="text"
                  value={form.check_in_time}
                  onChange={(e) =>
                    setForm({ ...form, check_in_time: e.target.value })
                  }
                  className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#434B45] mb-1">
                  Check-out
                </label>
                <input
                  type="text"
                  value={form.check_out_time}
                  onChange={(e) =>
                    setForm({ ...form, check_out_time: e.target.value })
                  }
                  className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#434B45] mb-1">
                Dirección
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        {error && (
          <p className="text-xs text-[#8B3A3A] bg-[#FDF1F1] border border-[#ECCACA] rounded px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-4">
          <div className="text-xs">
            {savedOk && (
              <span className="inline-flex items-center gap-1.5 text-[#156E46] font-medium">
                <Check className="w-4 h-4" />
                Configuración guardada y aplicada en la web pública.
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="bg-[#192721] hover:bg-[#273B32] disabled:opacity-60 text-white text-sm font-medium px-6 py-2.5 rounded-md cursor-pointer"
          >
            {saving ? "Guardando..." : "Guardar configuración"}
          </button>
        </div>
      </form>
    </div>
  );
}
