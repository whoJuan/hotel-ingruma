"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";
import type { HotelSettings, Room, RoomStatus } from "@/lib/types";

interface RoomFormState {
  id: number | null;
  name: string;
  room_number: string;
  category: string;
  short_description: string;
  description: string;
  base_price: number;
  high_season_price: number;
  capacity: number;
  beds: string;
  size_sqm: number;
  amenitiesText: string;
  photos: string[];
  status: RoomStatus;
  featured: boolean;
}

const EMPTY_FORM: RoomFormState = {
  id: null,
  name: "",
  room_number: "",
  category: "Cabañas Mirador",
  short_description: "",
  description: "",
  base_price: 450000,
  high_season_price: 550000,
  capacity: 2,
  beds: "1 Cama King",
  size_sqm: 40,
  amenitiesText: "Desayuno incluido, Wi-Fi fibra óptica, Vista a la montaña",
  photos: [],
  status: "available",
  featured: false,
};

export function RoomsClient({
  initialRooms,
  settings,
}: {
  initialRooms: Room[];
  settings: HotelSettings;
}) {
  const [rooms, setRooms] = useState<Room[]>(initialRooms);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | RoomStatus>("all");
  const [editing, setEditing] = useState<RoomFormState | null>(null);
  const [photoUrlInput, setPhotoUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(rooms.map((r) => r.category)));
    return unique;
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (categoryFilter !== "all" && r.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "all" && r.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.room_number.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.short_description.toLowerCase().includes(q) ||
        r.amenities.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [rooms, searchQuery, categoryFilter, statusFilter]);

  function openEdit(room: Room) {
    setError(null);
    setPhotoUrlInput("");
    setEditing({
      id: room.id,
      name: room.name,
      room_number: room.room_number,
      category: room.category,
      short_description: room.short_description,
      description: room.description,
      base_price: room.base_price,
      high_season_price: room.high_season_price,
      capacity: room.capacity,
      beds: room.beds,
      size_sqm: room.size_sqm,
      amenitiesText: room.amenities.join(", "),
      photos: [...room.photos],
      status: room.status,
      featured: room.featured,
    });
  }

  function openNew() {
    setError(null);
    setPhotoUrlInput("");
    setEditing({ ...EMPTY_FORM });
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || !editing) return;
    setUploading(true);
    setError(null);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "No se pudo subir una imagen.");
        } else if (data.url) {
          uploadedUrls.push(data.url);
        }
      }
      if (uploadedUrls.length > 0) {
        setEditing((prev) =>
          prev ? { ...prev, photos: [...prev.photos, ...uploadedUrls] } : prev
        );
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function addPhotoUrl() {
    if (!editing || !photoUrlInput.trim()) return;
    setEditing({
      ...editing,
      photos: [...editing.photos, photoUrlInput.trim()],
    });
    setPhotoUrlInput("");
  }

  function removePhoto(index: number) {
    if (!editing) return;
    setEditing({
      ...editing,
      photos: editing.photos.filter((_, i) => i !== index),
    });
  }

  function makeCoverPhoto(index: number) {
    if (!editing || index === 0) return;
    const copy = [...editing.photos];
    const [picked] = copy.splice(index, 1);
    copy.unshift(picked);
    setEditing({ ...editing, photos: copy });
  }

  function movePhoto(index: number, delta: -1 | 1) {
    if (!editing) return;
    const target = index + delta;
    if (target < 0 || target >= editing.photos.length) return;
    const copy = [...editing.photos];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    setEditing({ ...editing, photos: copy });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);

    const payload = {
      name: editing.name,
      room_number: editing.room_number,
      category: editing.category,
      short_description: editing.short_description,
      description: editing.description || editing.short_description,
      base_price: Number(editing.base_price),
      high_season_price: Number(editing.high_season_price),
      capacity: Number(editing.capacity),
      beds: editing.beds,
      size_sqm: Number(editing.size_sqm),
      amenities: editing.amenitiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      photos: editing.photos,
      status: editing.status,
      featured: editing.featured,
    };

    try {
      const isNew = editing.id === null;
      const res = await fetch(
        isNew ? "/api/rooms" : `/api/rooms/${editing.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error guardando la habitación.");
        return;
      }
      if (isNew) {
        setRooms((prev) => [...prev, data.room]);
      } else {
        setRooms((prev) =>
          prev.map((r) => (r.id === data.room.id ? data.room : r))
        );
      }
      setEditing(null);
    } catch {
      setError("Error de conexión al guardar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(room: Room) {
    if (
      !window.confirm(
        `¿Eliminar la habitación "${room.name}" y sus reservas asociadas?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/rooms/${room.id}`, { method: "DELETE" });
    if (res.ok) {
      setRooms((prev) => prev.filter((r) => r.id !== room.id));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#192721]">
            Habitaciones, Fotos y Tarifas
          </h1>
          <p className="text-sm text-[#626963]">
            Administra precios regulares y de temporada, estado de disponibilidad y
            galería fotográfica.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 bg-[#192721] hover:bg-[#273B32] text-white text-xs font-medium px-4 py-2.5 rounded-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nueva habitación
        </button>
      </div>

      {/* Search & Filters */}
      <div className="bg-white border border-[#E3DED3] rounded-md p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`text-xs px-3 py-1.5 rounded border transition-colors cursor-pointer ${
              categoryFilter === "all"
                ? "bg-[#192721] text-white border-[#192721]"
                : "bg-[#FAF8F4] text-[#434B45] border-[#E3DED3] hover:border-[#9A6B3F]"
            }`}
          >
            Todas ({rooms.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`text-xs px-3 py-1.5 rounded border transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? "bg-[#192721] text-white border-[#192721]"
                  : "bg-[#FAF8F4] text-[#434B45] border-[#E3DED3] hover:border-[#9A6B3F]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | RoomStatus)
            }
            aria-label="Filtrar por estado"
            className="border border-[#D8D0C2] rounded-md px-2.5 py-1.5 text-xs bg-white text-[#192721] focus:outline-none focus:border-[#192721]"
          >
            <option value="all">Todos los estados</option>
            <option value="available">Activas</option>
            <option value="maintenance">Mantenimiento</option>
            <option value="hidden">Ocultas</option>
          </select>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#626963] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cabaña, número o amenidad..."
              className="w-full border border-[#D8D0C2] rounded-md pl-9 pr-8 py-1.5 text-xs focus:outline-none focus:border-[#192721]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#626963] hover:text-[#192721] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Rooms List */}
      {filteredRooms.length === 0 ? (
        <div className="bg-white border border-[#E3DED3] rounded-md p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#192721]">
            No se encontraron habitaciones para tu búsqueda.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setCategoryFilter("all");
              setStatusFilter("all");
            }}
            className="text-xs font-medium text-[#9A6B3F] underline cursor-pointer"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredRooms.map((room) => {
          const cover = room.photos[0] || "/images/hero-ingruma.jpg";
          return (
            <div
              key={room.id}
              className="bg-white border border-[#E3DED3] rounded-md overflow-hidden flex flex-col"
            >
              <div className="relative w-full aspect-[16/10] shrink-0 bg-[#EAE4D8] overflow-hidden">
                <img
                  src={cover}
                  alt={room.name}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className="bg-[#192721]/85 text-white text-[11px] font-medium px-2 py-0.5 rounded">
                    Hab. {room.room_number} · {room.category}
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                      room.status === "available"
                        ? "bg-[#156E46] text-white"
                        : room.status === "maintenance"
                          ? "bg-[#9A6B3F] text-white"
                          : "bg-[#555B56] text-white"
                    }`}
                  >
                    {room.status === "available"
                      ? "Activa"
                      : room.status === "maintenance"
                        ? "Mantenimiento"
                        : "Oculta"}
                  </span>
                </div>
                <span className="absolute bottom-2.5 right-2.5 bg-black/65 text-white text-[11px] px-2 py-0.5 rounded">
                  {room.photos.length}{" "}
                  {room.photos.length === 1 ? "foto" : "fotos"}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-semibold text-base text-[#192721]">
                    {room.name}
                  </h2>
                  <p className="text-xs text-[#626963] mt-1 line-clamp-2">
                    {room.short_description}
                  </p>

                  <div className="mt-3 pt-3 border-t border-[#EFEAE0] grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[#626963] block">Tarifa base</span>
                      <span className="font-semibold text-[#192721] tabular-nums">
                        {formatCurrency(room.base_price, settings.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#626963] block">
                        Temporada alta
                      </span>
                      <span className="font-semibold text-[#9A6B3F] tabular-nums">
                        {formatCurrency(
                          room.high_season_price,
                          settings.currency
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFEAE0]">
                  <button
                    type="button"
                    onClick={() => openEdit(room)}
                    className="flex-1 bg-[#FAF8F4] hover:bg-[#EFECE4] border border-[#D8D0C2] text-xs font-medium py-2 rounded cursor-pointer"
                  >
                    Editar fotos y precios
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(room)}
                    title="Eliminar habitación"
                    className="p-2 rounded border border-[#ECCACA] text-[#8B3A3A] hover:bg-[#FDF1F1] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Room Editor Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E3DED3] rounded-lg w-full max-w-3xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEAE0] sticky top-0 bg-white z-10">
              <h2 className="text-base font-semibold">
                {editing.id
                  ? `Editar: ${editing.name}`
                  : "Crear nueva habitación"}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-[#626963] hover:text-[#192721] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-6 text-sm">
              {/* Photo Manager */}
              <div className="bg-[#FAF8F4] border border-[#E3DED3] rounded-md p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#192721]">
                      Galería de fotografías
                    </h3>
                    <p className="text-[11px] text-[#626963]">
                      La primera foto es la portada en la web pública. Puedes
                      subir archivos locales o pegar URLs.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 bg-[#192721] text-white text-xs font-medium px-3 py-1.5 rounded cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? "Subiendo..." : "Subir foto local"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      multiple
                      disabled={uploading}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Add by URL */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="O pegar URL externa (https://...) o ruta (/images/...)"
                    className="flex-1 bg-white border border-[#D8D0C2] rounded px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addPhotoUrl}
                    className="inline-flex items-center gap-1 bg-white border border-[#D8D0C2] hover:bg-[#EFECE4] text-xs font-medium px-3 py-1.5 rounded cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Añadir URL
                  </button>
                </div>

                {editing.photos.length === 0 ? (
                  <p className="text-xs text-[#626963] py-4 text-center border border-dashed border-[#D8D0C2] rounded">
                    Sin fotos todavía. Sube una imagen o añade una URL.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {editing.photos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="bg-white border border-[#D8D0C2] rounded overflow-hidden"
                      >
                        <div className="relative w-full aspect-[16/10] shrink-0 bg-[#EAE4D8] overflow-hidden">
                          <img
                            src={url}
                            alt={`Foto ${idx + 1}`}
                            className="absolute inset-0 w-full h-full object-cover object-center"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1.5 left-1.5 bg-[#192721] text-white text-[10px] font-medium px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                              <Star className="w-2.5 h-2.5 fill-current" />
                              Portada
                            </span>
                          )}
                        </div>
                        <div className="p-1.5 flex items-center justify-between gap-1 text-[11px]">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => movePhoto(idx, -1)}
                              title="Mover izquierda"
                              className="p-1 rounded hover:bg-[#F5F3EE] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === editing.photos.length - 1}
                              onClick={() => movePhoto(idx, 1)}
                              title="Mover derecha"
                              className="p-1 rounded hover:bg-[#F5F3EE] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            {idx !== 0 && (
                              <button
                                type="button"
                                onClick={() => makeCoverPhoto(idx)}
                                className="px-1.5 py-0.5 rounded bg-[#FAF8F4] border border-[#E3DED3] hover:border-[#9A6B3F] cursor-pointer"
                              >
                                Portada
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removePhoto(idx)}
                            title="Quitar foto"
                            className="p-1 text-[#8B3A3A] hover:bg-[#FDF1F1] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Room Data & Pricing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Nombre de la habitación *
                  </label>
                  <input
                    type="text"
                    required
                    value={editing.name}
                    onChange={(e) =>
                      setEditing({ ...editing, name: e.target.value })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Número / Código *
                  </label>
                  <input
                    type="text"
                    required
                    value={editing.room_number}
                    onChange={(e) =>
                      setEditing({ ...editing, room_number: e.target.value })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Categoría
                  </label>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  >
                    <option value="Cabañas Mirador">Cabañas Mirador</option>
                    <option value="Glamping & Domos">Glamping & Domos</option>
                    <option value="Habitaciones de Montaña">
                      Habitaciones de Montaña
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Precio base / noche ({settings.currency}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    value={editing.base_price}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        base_price: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Precio temporada alta ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={editing.high_season_price}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        high_season_price: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Capacidad máxima
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={editing.capacity}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        capacity: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Camas
                  </label>
                  <input
                    type="text"
                    value={editing.beds}
                    onChange={(e) =>
                      setEditing({ ...editing, beds: e.target.value })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Área (m²)
                  </label>
                  <input
                    type="number"
                    min={8}
                    value={editing.size_sqm}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        size_sqm: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Descripción breve (catálogo)
                  </label>
                  <input
                    type="text"
                    required
                    value={editing.short_description}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        short_description: e.target.value,
                      })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Estado operativo
                  </label>
                  <select
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        status: e.target.value as RoomStatus,
                      })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  >
                    <option value="available">Activa y visible</option>
                    <option value="maintenance">En mantenimiento</option>
                    <option value="hidden">Oculta en catálogo</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-[#434B45] mb-1">
                    Amenidades (separadas por coma)
                  </label>
                  <input
                    type="text"
                    value={editing.amenitiesText}
                    onChange={(e) =>
                      setEditing({ ...editing, amenitiesText: e.target.value })
                    }
                    className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-[#8B3A3A] bg-[#FDF1F1] border border-[#ECCACA] rounded px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEAE0]">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-xs text-[#626963] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#192721] text-white text-xs font-medium px-5 py-2.5 rounded-md cursor-pointer"
                >
                  {saving ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
