import { INGRUMA_ACCOMMODATIONS } from "../../data/ingruma";
import { hashPassword, verifyPassword } from "./auth";
import { calculateNights } from "./format";
import { supabaseRest } from "./supabase-rest";
import type {
  DashboardMetrics,
  Guest,
  GuestTier,
  HotelSettings,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PaymentType,
  Reservation,
  ReservationSource,
  ReservationStatus,
  Room,
  RoomStatus,
} from "./types";

declare global {
  var __ingrumaSupabaseSeeded: boolean | undefined;
}

function getIsoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapRoom(row: Record<string, unknown>): Room {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    room_number: String(row.room_number),
    category: String(row.category),
    short_description: String(row.short_description),
    description: String(row.description),
    base_price: Number(row.base_price),
    high_season_price: Number(row.high_season_price),
    capacity: Number(row.capacity),
    beds: String(row.beds),
    size_sqm: Number(row.size_sqm),
    amenities: toStringArray(row.amenities),
    photos: toStringArray(row.photos),
    status: String(row.status) as RoomStatus,
    featured: Boolean(row.featured),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapSettings(row: Record<string, unknown>): HotelSettings {
  return {
    id: Number(row.id),
    hotel_name: String(row.hotel_name),
    tagline: String(row.tagline),
    whatsapp_number: String(row.whatsapp_number),
    whatsapp_message: String(row.whatsapp_message),
    seasonal_suspension: Boolean(row.seasonal_suspension),
    suspension_title: String(row.suspension_title),
    suspension_message: String(row.suspension_message),
    suspension_start: row.suspension_start ? String(row.suspension_start) : null,
    suspension_end: row.suspension_end ? String(row.suspension_end) : null,
    currency: String(row.currency),
    check_in_time: String(row.check_in_time),
    check_out_time: String(row.check_out_time),
    contact_email: String(row.contact_email),
    address: String(row.address),
    updated_at: String(row.updated_at),
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function ensureSupabaseSeeded(): Promise<void> {
  if (globalThis.__ingrumaSupabaseSeeded) return;
  const now = new Date().toISOString();

  // 1. Ensure settings row id=1
  const settingsRows = await supabaseRest<Record<string, unknown>[]>(
    "hotel_settings?id=eq.1&select=id"
  );
  if (settingsRows.length === 0) {
    await supabaseRest("hotel_settings", {
      method: "POST",
      body: {
        id: 1,
        hotel_name: "Cabañas Mirador Ingrumá",
        tagline:
          "Santuario ecológico de altura, bosque de niebla y café de origen sobre el Cerro Ingrumá",
        whatsapp_number: "573001234567",
        whatsapp_message:
          "Hola Cabañas Mirador Ingrumá, me gustaría consultar disponibilidad para una estadía.",
        seasonal_suspension: false,
        suspension_title: "Temporada alta — Reservas personalizadas por WhatsApp",
        suspension_message:
          "Durante esta temporada hemos suspendido temporalmente las reservas automáticas en la web para brindarte atención directa y disponibilidad en tiempo real por WhatsApp.",
        suspension_start: getIsoDateOffset(10),
        suspension_end: getIsoDateOffset(45),
        currency: "COP",
        check_in_time: "15:00",
        check_out_time: "12:00",
        contact_email: "reservas@miradoringruma.co",
        address: "Cerro Ingrumá, Km 4 Vereda Alto de Ingrumá, Riosucio, Caldas",
        updated_at: now,
      },
    });
  }

  // 2. Ensure admin user
  const adminRows = await supabaseRest<Record<string, unknown>[]>(
    "admin_users?select=id&limit=1"
  );
  if (adminRows.length === 0) {
    await supabaseRest("admin_users", {
      method: "POST",
      body: {
        email: "admin@hotelingruma.co",
        name: "Camila Restrepo (Gerencia)",
        role: "admin",
        password_hash: hashPassword("ingruma2026"),
        created_at: now,
      },
    });
  }

  // 3. Ensure accommodations from data/ingruma.ts
  const roomRows = await supabaseRest<Record<string, unknown>[]>(
    "rooms?select=id&limit=1"
  );
  if (roomRows.length === 0) {
    await supabaseRest("rooms", {
      method: "POST",
      body: INGRUMA_ACCOMMODATIONS.map((r) => ({
        slug: r.slug,
        name: r.name,
        room_number: r.room_number,
        category: r.category,
        short_description: r.short_description,
        description: r.description,
        base_price: r.base_price,
        high_season_price: r.high_season_price,
        capacity: r.capacity,
        beds: r.beds,
        size_sqm: r.size_sqm,
        amenities: r.amenities,
        photos: r.photos,
        status: r.status,
        featured: r.featured,
        created_at: now,
        updated_at: now,
      })),
    });
  }

  globalThis.__ingrumaSupabaseSeeded = true;
}

export async function getSettings(): Promise<HotelSettings> {
  await ensureSupabaseSeeded();
  const rows = await supabaseRest<Record<string, unknown>[]>(
    "hotel_settings?id=eq.1&select=*"
  );
  return mapSettings(rows[0]);
}

export async function updateSettings(
  input: Partial<HotelSettings>
): Promise<HotelSettings> {
  const current = await getSettings();
  const now = new Date().toISOString();
  const payload = {
    hotel_name: input.hotel_name ?? current.hotel_name,
    tagline: input.tagline ?? current.tagline,
    whatsapp_number: (input.whatsapp_number ?? current.whatsapp_number).replace(
      /\D/g,
      ""
    ),
    whatsapp_message: input.whatsapp_message ?? current.whatsapp_message,
    seasonal_suspension:
      input.seasonal_suspension !== undefined
        ? Boolean(input.seasonal_suspension)
        : current.seasonal_suspension,
    suspension_title: input.suspension_title ?? current.suspension_title,
    suspension_message: input.suspension_message ?? current.suspension_message,
    suspension_start:
      input.suspension_start !== undefined
        ? input.suspension_start || null
        : current.suspension_start,
    suspension_end:
      input.suspension_end !== undefined
        ? input.suspension_end || null
        : current.suspension_end,
    currency: input.currency ?? current.currency,
    check_in_time: input.check_in_time ?? current.check_in_time,
    check_out_time: input.check_out_time ?? current.check_out_time,
    contact_email: input.contact_email ?? current.contact_email,
    address: input.address ?? current.address,
    updated_at: now,
  };

  const rows = await supabaseRest<Record<string, unknown>[]>(
    "hotel_settings?id=eq.1",
    {
      method: "PATCH",
      body: payload,
      prefer: "return=representation",
    }
  );
  return mapSettings(rows[0]);
}

export async function listRooms(options?: {
  includeHidden?: boolean;
}): Promise<Room[]> {
  await ensureSupabaseSeeded();
  const filter = options?.includeHidden ? "" : "&status=neq.hidden";
  const rows = await supabaseRest<Record<string, unknown>[]>(
    `rooms?select=*${filter}&order=featured.desc,id.asc`
  );
  return rows.map(mapRoom);
}

export async function getRoomById(id: number): Promise<Room | null> {
  await ensureSupabaseSeeded();
  const rows = await supabaseRest<Record<string, unknown>[]>(
    `rooms?id=eq.${id}&select=*`
  );
  return rows[0] ? mapRoom(rows[0]) : null;
}

export async function isRoomAvailableForDates(
  roomId: number,
  checkIn: string,
  checkOut: string,
  excludeReservationId?: number
): Promise<boolean> {
  const exclude = excludeReservationId
    ? `&id=neq.${excludeReservationId}`
    : "";
  const rows = await supabaseRest<Record<string, unknown>[]>(
    `reservations?select=id&room_id=eq.${roomId}${exclude}&status=in.(pending,confirmed,checked_in)&check_in=lt.${encodeURIComponent(
      checkOut
    )}&check_out=gt.${encodeURIComponent(checkIn)}&limit=1`
  );
  return rows.length === 0;
}

export async function listAvailableRoomIds(
  checkIn: string,
  checkOut: string
): Promise<number[]> {
  const rooms = await listRooms();
  const conflicts = await supabaseRest<Array<{ room_id: number }>>(
    `reservations?select=room_id&status=in.(pending,confirmed,checked_in)&check_in=lt.${encodeURIComponent(
      checkOut
    )}&check_out=gt.${encodeURIComponent(checkIn)}`
  );
  const blocked = new Set(conflicts.map((c) => Number(c.room_id)));
  return rooms
    .filter((r) => r.status === "available" && !blocked.has(r.id))
    .map((r) => r.id);
}

export async function createRoom(input: {
  name: string;
  room_number: string;
  category: string;
  short_description: string;
  description: string;
  base_price: number;
  high_season_price?: number;
  capacity: number;
  beds: string;
  size_sqm: number;
  amenities: string[];
  photos: string[];
  status?: RoomStatus;
  featured?: boolean;
}): Promise<Room> {
  await ensureSupabaseSeeded();
  const now = new Date().toISOString();
  const baseSlug = slugify(input.name) || "habitacion";
  const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

  const rows = await supabaseRest<Record<string, unknown>[]>("rooms", {
    method: "POST",
    prefer: "return=representation",
    body: {
      slug,
      name: input.name.trim(),
      room_number: input.room_number.trim(),
      category: input.category.trim(),
      short_description: input.short_description.trim(),
      description: input.description.trim(),
      base_price: Math.max(0, Math.round(input.base_price)),
      high_season_price: Math.max(
        0,
        Math.round(input.high_season_price ?? input.base_price * 1.2)
      ),
      capacity: Math.max(1, Math.round(input.capacity)),
      beds: input.beds.trim(),
      size_sqm: Math.max(8, Math.round(input.size_sqm)),
      amenities: input.amenities,
      photos: input.photos,
      status: input.status ?? "available",
      featured: Boolean(input.featured),
      created_at: now,
      updated_at: now,
    },
  });
  return mapRoom(rows[0]);
}

export async function updateRoom(
  id: number,
  input: Partial<{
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
    amenities: string[];
    photos: string[];
    status: RoomStatus;
    featured: boolean;
  }>
): Promise<Room | null> {
  const current = await getRoomById(id);
  if (!current) return null;
  const rows = await supabaseRest<Record<string, unknown>[]>(
    `rooms?id=eq.${id}`,
    {
      method: "PATCH",
      prefer: "return=representation",
      body: {
        name: input.name !== undefined ? input.name.trim() : current.name,
        room_number:
          input.room_number !== undefined
            ? input.room_number.trim()
            : current.room_number,
        category:
          input.category !== undefined ? input.category.trim() : current.category,
        short_description:
          input.short_description !== undefined
            ? input.short_description.trim()
            : current.short_description,
        description:
          input.description !== undefined
            ? input.description.trim()
            : current.description,
        base_price:
          input.base_price !== undefined
            ? Math.max(0, Math.round(input.base_price))
            : current.base_price,
        high_season_price:
          input.high_season_price !== undefined
            ? Math.max(0, Math.round(input.high_season_price))
            : current.high_season_price,
        capacity:
          input.capacity !== undefined
            ? Math.max(1, Math.round(input.capacity))
            : current.capacity,
        beds: input.beds !== undefined ? input.beds.trim() : current.beds,
        size_sqm:
          input.size_sqm !== undefined
            ? Math.max(8, Math.round(input.size_sqm))
            : current.size_sqm,
        amenities: input.amenities ?? current.amenities,
        photos: input.photos ?? current.photos,
        status: input.status ?? current.status,
        featured:
          input.featured !== undefined
            ? Boolean(input.featured)
            : current.featured,
        updated_at: new Date().toISOString(),
      },
    }
  );
  return rows[0] ? mapRoom(rows[0]) : null;
}

export async function deleteRoom(id: number): Promise<boolean> {
  const existing = await getRoomById(id);
  if (!existing) return false;
  await supabaseRest(`rooms?id=eq.${id}`, { method: "DELETE" });
  return true;
}

export async function listGuests(): Promise<Guest[]> {
  await ensureSupabaseSeeded();
  const [guestRows, resRows] = await Promise.all([
    supabaseRest<Record<string, unknown>[]>("guests?select=*&order=id.desc"),
    supabaseRest<
      Array<{
        guest_id: number;
        status: string;
        total_price: number;
        check_in: string;
      }>
    >("reservations?select=guest_id,status,total_price,check_in"),
  ]);

  const statsMap = new Map<
    number,
    { stays: number; spent: number; lastStay: string | null }
  >();
  for (const r of resRows) {
    if (r.status === "cancelled") continue;
    const gid = Number(r.guest_id);
    const cur = statsMap.get(gid) || { stays: 0, spent: 0, lastStay: null };
    cur.stays += 1;
    cur.spent += Number(r.total_price || 0);
    if (!cur.lastStay || r.check_in > cur.lastStay) {
      cur.lastStay = r.check_in;
    }
    statsMap.set(gid, cur);
  }

  return guestRows
    .map((row) => {
      const id = Number(row.id);
      const st = statsMap.get(id) || { stays: 0, spent: 0, lastStay: null };
      return {
        id,
        full_name: String(row.full_name),
        email: String(row.email),
        phone: String(row.phone),
        document_id: String(row.document_id || ""),
        city: String(row.city || ""),
        tier: String(row.tier) as GuestTier,
        tags: toStringArray(row.tags),
        notes: String(row.notes || ""),
        created_at: String(row.created_at),
        updated_at: String(row.updated_at),
        total_stays: st.stays,
        total_spent: st.spent,
        last_stay: st.lastStay,
      };
    })
    .sort((a, b) => (b.total_spent ?? 0) - (a.total_spent ?? 0));
}

export async function getGuestById(id: number): Promise<Guest | null> {
  const guests = await listGuests();
  return guests.find((g) => g.id === id) ?? null;
}

export async function upsertGuestByEmail(input: {
  full_name: string;
  email: string;
  phone: string;
  document_id?: string;
  city?: string;
}): Promise<Guest> {
  await ensureSupabaseSeeded();
  const now = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await supabaseRest<Record<string, unknown>[]>(
    `guests?email=eq.${encodeURIComponent(normalizedEmail)}&select=*&limit=1`
  );

  if (existing[0]) {
    const id = Number(existing[0].id);
    await supabaseRest(`guests?id=eq.${id}`, {
      method: "PATCH",
      body: {
        full_name: input.full_name.trim(),
        phone: input.phone.trim(),
        document_id: input.document_id?.trim() || String(existing[0].document_id || ""),
        city: input.city?.trim() || String(existing[0].city || ""),
        updated_at: now,
      },
    });
    return (await getGuestById(id))!;
  }

  const created = await supabaseRest<Record<string, unknown>[]>("guests", {
    method: "POST",
    prefer: "return=representation",
    body: {
      full_name: input.full_name.trim(),
      email: normalizedEmail,
      phone: input.phone.trim(),
      document_id: input.document_id?.trim() ?? "",
      city: input.city?.trim() ?? "",
      tier: "standard",
      tags: [],
      notes: "",
      created_at: now,
      updated_at: now,
    },
  });
  return (await getGuestById(Number(created[0].id)))!;
}

export async function updateGuest(
  id: number,
  input: Partial<{
    full_name: string;
    email: string;
    phone: string;
    document_id: string;
    city: string;
    tier: GuestTier;
    tags: string[];
    notes: string;
  }>
): Promise<Guest | null> {
  const current = await getGuestById(id);
  if (!current) return null;
  await supabaseRest(`guests?id=eq.${id}`, {
    method: "PATCH",
    body: {
      full_name:
        input.full_name !== undefined ? input.full_name.trim() : current.full_name,
      email:
        input.email !== undefined
          ? input.email.trim().toLowerCase()
          : current.email,
      phone: input.phone !== undefined ? input.phone.trim() : current.phone,
      document_id:
        input.document_id !== undefined
          ? input.document_id.trim()
          : current.document_id,
      city: input.city !== undefined ? input.city.trim() : current.city,
      tier: input.tier ?? current.tier,
      tags: input.tags ?? current.tags,
      notes: input.notes !== undefined ? input.notes : current.notes,
      updated_at: new Date().toISOString(),
    },
  });
  return getGuestById(id);
}

export async function listReservations(filters?: {
  status?: string;
  guestId?: number;
}): Promise<Reservation[]> {
  await ensureSupabaseSeeded();
  const params: string[] = [
    "select=*,rooms(name,room_number,category),guests(full_name,email,phone,tier)",
    "order=check_in.desc,id.desc",
  ];
  if (filters?.status && filters.status !== "all") {
    params.push(`status=eq.${encodeURIComponent(filters.status)}`);
  }
  if (filters?.guestId) {
    params.push(`guest_id=eq.${filters.guestId}`);
  }

  const rows = await supabaseRest<Record<string, unknown>[]>(
    `reservations?${params.join("&")}`
  );

  return rows.map((row) => {
    const rm = (row.rooms || {}) as Record<string, unknown>;
    const g = (row.guests || {}) as Record<string, unknown>;
    return {
      id: Number(row.id),
      code: String(row.code),
      room_id: Number(row.room_id),
      guest_id: Number(row.guest_id),
      check_in: String(row.check_in),
      check_out: String(row.check_out),
      nights: Number(row.nights),
      guests_count: Number(row.guests_count),
      nightly_rate: Number(row.nightly_rate),
      total_price: Number(row.total_price),
      status: String(row.status) as ReservationStatus,
      payment_status: (String(row.payment_status || "unpaid") as PaymentStatus),
      paid_amount: Number(row.paid_amount || 0),
      payment_method: String(row.payment_method || ""),
      payment_reference: String(row.payment_reference || ""),
      paid_at: row.paid_at ? String(row.paid_at) : null,
      source: String(row.source) as ReservationSource,
      special_requests: String(row.special_requests || ""),
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
      room_name: String(rm.name || ""),
      room_number: String(rm.room_number || ""),
      room_category: String(rm.category || ""),
      guest_name: String(g.full_name || ""),
      guest_email: String(g.email || ""),
      guest_phone: String(g.phone || ""),
      guest_tier: (String(g.tier || "standard") as GuestTier),
    };
  });
}

export async function createReservation(input: {
  room_id: number;
  full_name: string;
  email: string;
  phone: string;
  document_id?: string;
  city?: string;
  check_in: string;
  check_out: string;
  guests_count: number;
  special_requests?: string;
  source?: ReservationSource;
  status?: ReservationStatus;
  use_high_season?: boolean;
}): Promise<Reservation> {
  const room = await getRoomById(input.room_id);
  if (!room) throw new Error("Habitación no encontrada");
  if (room.status !== "available") {
    throw new Error("La habitación seleccionada no está disponible para reservas");
  }

  const nights = calculateNights(input.check_in, input.check_out);
  if (nights <= 0) {
    throw new Error("La fecha de salida debe ser posterior a la de llegada");
  }
  if (input.guests_count < 1 || input.guests_count > room.capacity) {
    throw new Error(`Esta habitación admite máximo ${room.capacity} huéspedes`);
  }
  if (!(await isRoomAvailableForDates(room.id, input.check_in, input.check_out))) {
    throw new Error("La habitación ya tiene una reserva activa en esas fechas");
  }

  const guest = await upsertGuestByEmail({
    full_name: input.full_name,
    email: input.email,
    phone: input.phone,
    document_id: input.document_id,
    city: input.city,
  });

  const nightlyRate = input.use_high_season
    ? room.high_season_price
    : room.base_price;
  const totalPrice = nights * nightlyRate;
  const now = new Date().toISOString();
  const ym = input.check_in.slice(2, 7).replace("-", "");
  const suffix = Math.floor(100 + Math.random() * 900);
  const code = `ING-${ym}-${suffix}${Date.now().toString().slice(-2)}`;

  const created = await supabaseRest<Record<string, unknown>[]>("reservations", {
    method: "POST",
    prefer: "return=representation",
    body: {
      code,
      room_id: room.id,
      guest_id: guest.id,
      check_in: input.check_in,
      check_out: input.check_out,
      nights,
      guests_count: input.guests_count,
      nightly_rate: nightlyRate,
      total_price: totalPrice,
      status: input.status ?? "pending",
      payment_status: "unpaid",
      paid_amount: 0,
      payment_method: "",
      payment_reference: "",
      paid_at: null,
      source: input.source ?? "web",
      special_requests: input.special_requests?.trim() ?? "",
      created_at: now,
      updated_at: now,
    },
  });

  const insertedId = Number(created[0].id);
  const guestBookings = await listReservations({ guestId: guest.id });
  const activeCount = guestBookings.filter((r) => r.status !== "cancelled").length;
  if (activeCount >= 3 && guest.tier === "standard") {
    await updateGuest(guest.id, { tier: "frequent" });
  }

  const all = await listReservations();
  return all.find((r) => r.id === insertedId)!;
}

export async function getReservationByCode(
  code: string
): Promise<Reservation | null> {
  const all = await listReservations();
  return all.find((r) => r.code.toUpperCase() === code.trim().toUpperCase()) ?? null;
}

export async function listPaymentsForReservation(
  reservationId: number
): Promise<PaymentRecord[]> {
  const rows = await supabaseRest<Record<string, unknown>[]>(
    `payments?reservation_id=eq.${reservationId}&select=*&order=id.desc`
  );
  return rows.map((row) => ({
    id: Number(row.id),
    reservation_id: Number(row.reservation_id),
    reference: String(row.reference),
    amount: Number(row.amount),
    currency: String(row.currency),
    payment_type: String(row.payment_type) as PaymentType,
    method: String(row.method) as PaymentMethod,
    provider: String(row.provider),
    status: String(row.status) as PaymentRecord["status"],
    payer_name: String(row.payer_name || ""),
    payer_document: String(row.payer_document || ""),
    bank_or_brand: String(row.bank_or_brand || ""),
    transaction_id: String(row.transaction_id || ""),
    validated_at: row.validated_at ? String(row.validated_at) : null,
    created_at: String(row.created_at),
  }));
}

function detectCardBrand(digits: string): string {
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "American Express";
  return "Tarjeta";
}

function isCardExpiryValid(expiry: string): boolean {
  const match = expiry.trim().match(/^(\d{2})\s*\/\s*(\d{2,4})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const rawYear = Number(match[2]);
  const year = rawYear < 100 ? 2000 + rawYear : rawYear;
  if (month < 1 || month > 12) return false;
  const now = new Date();
  return (
    year > now.getFullYear() ||
    (year === now.getFullYear() && month >= now.getMonth() + 1)
  );
}

export async function processReservationPayment(input: {
  reservation_code: string;
  method: PaymentMethod;
  payment_type: PaymentType;
  provider?: string;
  external_transaction_id?: string;
  payer_name?: string;
  payer_document?: string;
  bank?: string;
  person_type?: string;
  phone?: string;
  card_number?: string;
  card_expiry?: string;
  card_cvc?: string;
  wallet_type?: string;
}): Promise<{ reservation: Reservation; payment: PaymentRecord }> {
  const settings = await getSettings();
  const reservation = await getReservationByCode(input.reservation_code);
  if (!reservation) {
    throw new Error("No se encontró una reserva con ese código.");
  }
  if (reservation.status === "cancelled") {
    throw new Error("No se puede pagar una reserva cancelada.");
  }
  if (reservation.status === "checked_out") {
    throw new Error("Esta reserva ya fue finalizada.");
  }

  const remaining = Math.max(0, reservation.total_price - reservation.paid_amount);
  if (remaining <= 0) {
    throw new Error("Esta reserva ya se encuentra pagada al 100%.");
  }

  const amount =
    input.payment_type === "deposit_50" && reservation.paid_amount === 0
      ? Math.round(reservation.total_price * 0.5)
      : remaining;

  let bankOrBrand = "";
  const payerName = (input.payer_name || reservation.guest_name || "").trim();
  const payerDoc = (input.payer_document || "").trim();

  if (input.provider === "wompi") {
    bankOrBrand = `Wompi · ${input.bank || input.method.toUpperCase()}`;
  } else if (input.method === "card") {
    const digits = (input.card_number || "").replace(/\D/g, "");
    if (digits.length < 13 || digits.length > 19) {
      throw new Error("Número de tarjeta inválido (debe tener entre 13 y 19 dígitos).");
    }
    if (!isCardExpiryValid(input.card_expiry || "")) {
      throw new Error("Fecha de vencimiento inválida o vencida (usa formato MM/AA).");
    }
    const cvc = (input.card_cvc || "").replace(/\D/g, "");
    if (cvc.length < 3 || cvc.length > 4) {
      throw new Error("Código CVC/CVV inválido (3 o 4 dígitos).");
    }
    if (payerName.length < 3) {
      throw new Error("Ingresa el nombre del titular de la tarjeta.");
    }
    bankOrBrand = `${detectCardBrand(digits)} •••• ${digits.slice(-4)}`;
  } else if (input.method === "pse") {
    if (!input.bank || input.bank.trim().length < 2) {
      throw new Error("Selecciona tu banco para continuar con PSE.");
    }
    if (payerDoc.replace(/\D/g, "").length < 5) {
      throw new Error("Ingresa un número de documento válido para PSE.");
    }
    bankOrBrand = `PSE · ${input.bank.trim()}`;
  } else if (input.method === "nequi" || input.method === "daviplata") {
    const digits = (input.phone || "").replace(/\D/g, "");
    const normalized =
      digits.startsWith("57") && digits.length === 12 ? digits.slice(2) : digits;
    if (!/^3\d{9}$/.test(normalized)) {
      throw new Error(
        `Ingresa un número celular colombiano válido de 10 dígitos para ${
          input.method === "nequi" ? "Nequi" : "Daviplata"
        }.`
      );
    }
    bankOrBrand = `${input.method === "nequi" ? "Nequi" : "Daviplata"} (${normalized.slice(0, 3)}***${normalized.slice(-2)})`;
  } else if (input.method === "bancolombia") {
    bankOrBrand = "Botón Bancolombia / QR";
  } else if (input.method === "wallet") {
    bankOrBrand = input.wallet_type === "apple_pay" ? "Apple Pay" : "Google Pay";
  } else if (input.method === "whatsapp") {
    bankOrBrand = "Transferencia verificada";
  } else {
    throw new Error("Medio de pago electrónico no soportado.");
  }

  const now = new Date().toISOString();
  const suffix = `${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(
    10 + Math.random() * 89
  )}`;
  const reference = `PAY-${reservation.code.replace("ING-", "")}-${suffix}`;
  const transactionId =
    input.external_transaction_id || `TX-${Date.now().toString(36).toUpperCase()}`;

  const createdPayments = await supabaseRest<Record<string, unknown>[]>(
    "payments",
    {
      method: "POST",
      prefer: "return=representation",
      body: {
        reservation_id: reservation.id,
        reference,
        amount,
        currency: settings.currency,
        payment_type: input.payment_type,
        method: input.method,
        provider: input.provider || "electronic_gateway",
        status: "approved",
        payer_name: payerName,
        payer_document: payerDoc,
        bank_or_brand: bankOrBrand,
        transaction_id: transactionId,
        validated_at: now,
        created_at: now,
      },
    }
  );

  const newPaidAmount = reservation.paid_amount + amount;
  const newPaymentStatus: PaymentStatus =
    newPaidAmount >= reservation.total_price ? "paid" : "partial";
  const nextStatus: ReservationStatus =
    reservation.status === "pending" ? "confirmed" : reservation.status;

  await supabaseRest(`reservations?id=eq.${reservation.id}`, {
    method: "PATCH",
    body: {
      status: nextStatus,
      payment_status: newPaymentStatus,
      paid_amount: newPaidAmount,
      payment_method: input.method,
      payment_reference: reference,
      paid_at: now,
      updated_at: now,
    },
  });

  const updatedReservation = (await getReservationByCode(reservation.code))!;
  const pRow = createdPayments[0];
  const payment: PaymentRecord = {
    id: Number(pRow.id),
    reservation_id: Number(pRow.reservation_id),
    reference: String(pRow.reference),
    amount: Number(pRow.amount),
    currency: String(pRow.currency),
    payment_type: String(pRow.payment_type) as PaymentType,
    method: String(pRow.method) as PaymentMethod,
    provider: String(pRow.provider),
    status: String(pRow.status) as PaymentRecord["status"],
    payer_name: String(pRow.payer_name || ""),
    payer_document: String(pRow.payer_document || ""),
    bank_or_brand: String(pRow.bank_or_brand || ""),
    transaction_id: String(pRow.transaction_id || ""),
    validated_at: pRow.validated_at ? String(pRow.validated_at) : null,
    created_at: String(pRow.created_at),
  };

  return { reservation: updatedReservation, payment };
}

export async function updateReservationStatus(
  id: number,
  status: ReservationStatus
): Promise<Reservation | null> {
  await supabaseRest(`reservations?id=eq.${id}`, {
    method: "PATCH",
    body: { status, updated_at: new Date().toISOString() },
  });
  const all = await listReservations();
  return all.find((r) => r.id === id) ?? null;
}

export async function verifyAdminCredentials(
  email: string,
  password: string
): Promise<{ id: number; email: string; name: string; role: string } | null> {
  await ensureSupabaseSeeded();
  const rows = await supabaseRest<Record<string, unknown>[]>(
    `admin_users?email=eq.${encodeURIComponent(
      email.trim().toLowerCase()
    )}&select=*&limit=1`
  );
  const row = rows[0];
  if (!row) return null;
  if (!verifyPassword(password, String(row.password_hash))) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    name: String(row.name),
    role: String(row.role),
  };
}

export async function subscribeWhatsApp(phone: string): Promise<{
  ok: boolean;
  alreadySubscribed: boolean;
}> {
  const clean = phone.replace(/[^\d+]/g, "").trim();
  if (clean.replace(/\D/g, "").length < 7) {
    throw new Error("Ingresa un número de WhatsApp válido.");
  }
  const existing = await supabaseRest<Record<string, unknown>[]>(
    `whatsapp_subscribers?phone=eq.${encodeURIComponent(clean)}&select=id&limit=1`
  );
  if (existing.length > 0) {
    return { ok: true, alreadySubscribed: true };
  }
  await supabaseRest("whatsapp_subscribers", {
    method: "POST",
    body: { phone: clean, created_at: new Date().toISOString() },
  });
  return { ok: true, alreadySubscribed: false };
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const today = getIsoDateOffset(0);
  const currentMonth = today.slice(0, 7);

  const [rooms, allReservations, guests] = await Promise.all([
    listRooms({ includeHidden: false }),
    listReservations(),
    listGuests(),
  ]);

  const totalActiveRooms =
    rooms.filter((r) => r.status === "available").length || 1;
  const nonCancelled = allReservations.filter((r) => r.status !== "cancelled");

  const occupiedRoomIds = new Set(
    allReservations
      .filter(
        (r) =>
          (r.status === "confirmed" || r.status === "checked_in") &&
          r.check_in <= today &&
          r.check_out > today
      )
      .map((r) => r.room_id)
  );
  const occupiedRoomsToday = occupiedRoomIds.size;
  const occupancyRate = Math.min(
    100,
    Math.round((occupiedRoomsToday / totalActiveRooms) * 100)
  );

  const totalRevenue = nonCancelled.reduce((sum, r) => sum + r.total_price, 0);
  const totalNights = nonCancelled.reduce((sum, r) => sum + r.nights, 0);
  const monthlyRevenue = nonCancelled
    .filter((r) => r.check_in.startsWith(currentMonth))
    .reduce((sum, r) => sum + r.total_price, 0);

  const adr = totalNights > 0 ? Math.round(totalRevenue / totalNights) : 0;
  const revpar = Math.round((adr * occupancyRate) / 100);

  const monthlySeries: DashboardMetrics["monthlySeries"] = [];
  const nowDate = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}`;
    const label = new Intl.DateTimeFormat("es-CO", { month: "short" })
      .format(d)
      .replace(".", "");
    const monthBookings = nonCancelled.filter((r) => r.check_in.startsWith(key));
    monthlySeries.push({
      month: key,
      label: label.charAt(0).toUpperCase() + label.slice(1),
      revenue: monthBookings.reduce((s, r) => s + r.total_price, 0),
      bookings: monthBookings.length,
      nights: monthBookings.reduce((s, r) => s + r.nights, 0),
    });
  }

  const statuses: ReservationStatus[] = [
    "pending",
    "confirmed",
    "checked_in",
    "checked_out",
    "cancelled",
  ];
  const statusBreakdown = statuses.map((status) => {
    const subset = allReservations.filter((r) => r.status === status);
    return {
      status,
      count: subset.length,
      revenue: subset.reduce((s, r) => s + r.total_price, 0),
    };
  });

  const sources: ReservationSource[] = ["web", "whatsapp", "admin", "walk_in"];
  const sourceBreakdown = sources.map((source) => ({
    source,
    count: allReservations.filter((r) => r.source === source).length,
  }));

  const roomPerformance = rooms.map((room) => {
    const subset = nonCancelled.filter((r) => r.room_id === room.id);
    return {
      room_id: room.id,
      name: room.name,
      room_number: room.room_number,
      category: room.category,
      bookings: subset.length,
      nights: subset.reduce((s, r) => s + r.nights, 0),
      revenue: subset.reduce((s, r) => s + r.total_price, 0),
    };
  });

  const checkIns = allReservations.filter(
    (r) =>
      r.check_in === today &&
      (r.status === "confirmed" || r.status === "pending")
  );
  const checkOuts = allReservations.filter(
    (r) => r.check_out === today && r.status === "checked_in"
  );

  return {
    kpis: {
      occupancyRate,
      occupiedRoomsToday,
      totalActiveRooms,
      monthlyRevenue,
      totalRevenue,
      adr,
      revpar,
      pendingCount: allReservations.filter((r) => r.status === "pending").length,
      confirmedCount: allReservations.filter((r) => r.status === "confirmed")
        .length,
      checkedInCount: allReservations.filter((r) => r.status === "checked_in")
        .length,
      totalGuests: guests.length,
      vipGuests: guests.filter((g) => g.tier === "vip").length,
    },
    monthlySeries,
    statusBreakdown,
    sourceBreakdown,
    roomPerformance,
    todayMovements: {
      checkIns,
      checkOuts,
    },
  };
}
