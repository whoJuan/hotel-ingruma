import fs from "node:fs";
import path from "node:path";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import { INGRUMA_ACCOMMODATIONS } from "../../data/ingruma";
import { hashPassword, verifyPassword } from "./auth";
import { calculateNights } from "./format";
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

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "ingruma.db");

declare global {
  var __ingrumaSqlDbPromise: Promise<Database> | undefined;
  var __ingrumaSqlDb: Database | undefined;
}

function getIsoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function persistDb(db: Database): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const data = db.export();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(data));
  fs.renameSync(tmpPath, DB_PATH);
}

function queryAll(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): Record<string, unknown>[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: Record<string, unknown>[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as Record<string, unknown>);
  }
  stmt.free();
  return rows;
}

function queryOne(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): Record<string, unknown> | undefined {
  const rows = queryAll(db, sql, params);
  return rows[0];
}

function execute(db: Database, sql: string, params: SqlValue[] = []): void {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
}

function lastInsertId(db: Database): number {
  const row = queryOne(db, "SELECT last_insert_rowid() as id");
  return Number(row?.id ?? 0);
}

function createSchema(db: Database): void {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS hotel_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      hotel_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      whatsapp_message TEXT NOT NULL,
      seasonal_suspension INTEGER NOT NULL DEFAULT 0,
      suspension_title TEXT NOT NULL,
      suspension_message TEXT NOT NULL,
      suspension_start TEXT,
      suspension_end TEXT,
      currency TEXT NOT NULL DEFAULT 'COP',
      check_in_time TEXT NOT NULL DEFAULT '15:00',
      check_out_time TEXT NOT NULL DEFAULT '12:00',
      contact_email TEXT NOT NULL,
      address TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      room_number TEXT NOT NULL,
      category TEXT NOT NULL,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      base_price INTEGER NOT NULL,
      high_season_price INTEGER NOT NULL,
      capacity INTEGER NOT NULL,
      beds TEXT NOT NULL,
      size_sqm INTEGER NOT NULL,
      amenities TEXT NOT NULL DEFAULT '[]',
      photos TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'available',
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      document_id TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      tier TEXT NOT NULL DEFAULT 'standard',
      tags TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      guest_id INTEGER NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      nights INTEGER NOT NULL,
      guests_count INTEGER NOT NULL DEFAULT 2,
      nightly_rate INTEGER NOT NULL,
      total_price INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      paid_amount INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT '',
      payment_reference TEXT NOT NULL DEFAULT '',
      paid_at TEXT,
      source TEXT NOT NULL DEFAULT 'web',
      special_requests TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
      reference TEXT UNIQUE NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'COP',
      payment_type TEXT NOT NULL DEFAULT 'deposit_50',
      method TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'electronic_gateway',
      status TEXT NOT NULL DEFAULT 'approved',
      payer_name TEXT NOT NULL DEFAULT '',
      payer_document TEXT NOT NULL DEFAULT '',
      bank_or_brand TEXT NOT NULL DEFAULT '',
      transaction_id TEXT NOT NULL DEFAULT '',
      validated_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS whatsapp_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reservations_dates ON reservations(room_id, check_in, check_out);
    CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
    CREATE INDEX IF NOT EXISTS idx_payments_reservation ON payments(reservation_id);
  `);

  // Safe migration for existing databases created before payment columns
  const cols = queryAll(db, "PRAGMA table_info(reservations)").map((c) =>
    String(c.name)
  );
  if (!cols.includes("payment_status")) {
    db.run("ALTER TABLE reservations ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid'");
  }
  if (!cols.includes("paid_amount")) {
    db.run("ALTER TABLE reservations ADD COLUMN paid_amount INTEGER NOT NULL DEFAULT 0");
  }
  if (!cols.includes("payment_method")) {
    db.run("ALTER TABLE reservations ADD COLUMN payment_method TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes("payment_reference")) {
    db.run("ALTER TABLE reservations ADD COLUMN payment_reference TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes("paid_at")) {
    db.run("ALTER TABLE reservations ADD COLUMN paid_at TEXT");
  }
}

function seedDatabase(db: Database): boolean {
  const now = new Date().toISOString();
  let modified = false;

  const existingSettings = queryOne(
    db,
    "SELECT id FROM hotel_settings WHERE id = 1"
  );
  if (!existingSettings) {
    modified = true;
    execute(
      db,
      `
      INSERT INTO hotel_settings (
        id, hotel_name, tagline, whatsapp_number, whatsapp_message,
        seasonal_suspension, suspension_title, suspension_message,
        suspension_start, suspension_end, currency, check_in_time,
        check_out_time, contact_email, address, updated_at
      ) VALUES (
        1, ?, ?, ?, ?,
        0, ?, ?,
        ?, ?, 'COP', '15:00',
        '12:00', ?, ?, ?
      )
    `,
      [
        "Cabañas Mirador Ingrumá",
        "Santuario ecológico de altura, bosque de niebla y café de origen sobre el Cerro Ingrumá",
        "573001234567",
        "Hola Cabañas Mirador Ingrumá, me gustaría consultar disponibilidad para una estadía.",
        "Temporada alta — Reservas personalizadas por WhatsApp",
        "Durante esta temporada hemos suspendido temporalmente las reservas automáticas en la web para brindarte atención directa y disponibilidad en tiempo real por WhatsApp.",
        getIsoDateOffset(10),
        getIsoDateOffset(45),
        "reservas@miradoringruma.co",
        "Cerro Ingrumá, Km 4 Vereda Alto de Ingrumá, Riosucio, Caldas",
        now,
      ]
    );
  }

  const adminCount = queryOne(db, "SELECT COUNT(*) as c FROM admin_users");
  if (Number(adminCount?.c ?? 0) === 0) {
    modified = true;
    execute(
      db,
      `
      INSERT INTO admin_users (email, name, role, password_hash, created_at)
      VALUES (?, ?, 'admin', ?, ?)
    `,
      [
        "admin@hotelingruma.co",
        "Camila Restrepo (Gerencia)",
        hashPassword("ingruma2026"),
        now,
      ]
    );
  }

  const roomCount = queryOne(db, "SELECT COUNT(*) as c FROM rooms");
  if (Number(roomCount?.c ?? 0) === 0) {
    modified = true;
    for (const r of INGRUMA_ACCOMMODATIONS) {
      execute(
        db,
        `
        INSERT INTO rooms (
          slug, name, room_number, category, short_description, description,
          base_price, high_season_price, capacity, beds, size_sqm,
          amenities, photos, status, featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        [
          r.slug,
          r.name,
          r.room_number,
          r.category,
          r.short_description,
          r.description,
          r.base_price,
          r.high_season_price,
          r.capacity,
          r.beds,
          r.size_sqm,
          JSON.stringify(r.amenities),
          JSON.stringify(r.photos),
          r.status,
          r.featured ? 1 : 0,
          now,
          now,
        ]
      );
    }
  }

  const guestCount = queryOne(db, "SELECT COUNT(*) as c FROM guests");
  if (Number(guestCount?.c ?? 0) === 0) {
    modified = true;
    const seedGuests = [
      {
        full_name: "Valentina Morales Ospina",
        email: "valentina.morales@correo.co",
        phone: "573114567890",
        document_id: "1053812445",
        city: "Medellín",
        tier: "vip",
        tags: ["Café sin azúcar", "Almohadas firmes", "Aniversario"],
        notes: "Prefiere piso alto con vista al oriente. Ha reservado 3 veces este año.",
      },
      {
        full_name: "Santiago Mejía Arango",
        email: "santiago.mejia@estudio.co",
        phone: "573158892341",
        document_id: "75098321",
        city: "Manizales",
        tier: "frequent",
        tags: ["Avistamiento de aves", "Check-in temprano"],
        notes: "Viaja frecuentemente por trabajo creativo; solicita escritorio y buena luz.",
      },
      {
        full_name: "Laura Gómez Londoño",
        email: "laura.gomez@gmail.com",
        phone: "573014429182",
        document_id: "1088234910",
        city: "Pereira",
        tier: "vip",
        tags: ["Vegetariana", "Tina botánica"],
        notes: "Siempre solicita menú vegetariano para el desayuno y decoración floral sencilla.",
      },
      {
        full_name: "Andrés Felipe Castaño",
        email: "afcastano@empresa.com",
        phone: "573207713309",
        document_id: "79941200",
        city: "Bogotá",
        tier: "frequent",
        tags: ["Factura electrónica", "Traslado aeropuerto"],
        notes: "Requiere factura a nombre de Constructora Andina SAS.",
      },
      {
        full_name: "Claire Dubois",
        email: "claire.dubois@atelier.fr",
        phone: "33612449081",
        document_id: "FR9823411",
        city: "Lyon / Bogotá",
        tier: "standard",
        tags: ["Tour de café", "Inglés / Francés"],
        notes: "Interesada en caminata guiada al cerro Ingrumá.",
      },
      {
        full_name: "Mateo Valencia Zuluaga",
        email: "mateo.valencia@outlook.com",
        phone: "573186504120",
        document_id: "1054991823",
        city: "Cali",
        tier: "standard",
        tags: ["Mascota pequeña"],
        notes: "Consulta disponibilidad en cabañas pet-friendly.",
      },
      {
        full_name: "Juliana Echeverri",
        email: "juliana.echeverri@medios.co",
        phone: "573129041155",
        document_id: "43876120",
        city: "Medellín",
        tier: "vip",
        tags: ["Prensa / Fotografía", "Desayuno en habitación"],
        notes: "Creadora de contenido de arquitectura; excelente relación con el hotel.",
      },
    ];

    for (const g of seedGuests) {
      execute(
        db,
        `
        INSERT INTO guests (
          full_name, email, phone, document_id, city, tier, tags, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        [
          g.full_name,
          g.email,
          g.phone,
          g.document_id,
          g.city,
          g.tier,
          JSON.stringify(g.tags),
          g.notes,
          now,
          now,
        ]
      );
    }
  }

  const resCount = queryOne(db, "SELECT COUNT(*) as c FROM reservations");
  if (Number(resCount?.c ?? 0) === 0) {
    modified = true;
    const rooms = queryAll(db, "SELECT id, base_price FROM rooms ORDER BY id ASC");
    const guests = queryAll(db, "SELECT id FROM guests ORDER BY id ASC");

    const seedReservations: Array<{
      code: string;
      roomIdx: number;
      guestIdx: number;
      startOffset: number;
      endOffset: number;
      guests_count: number;
      status: ReservationStatus;
      source: ReservationSource;
      notes: string;
    }> = [
      {
        code: "ING-2608-001",
        roomIdx: 0,
        guestIdx: 0,
        startOffset: -108,
        endOffset: -105,
        guests_count: 2,
        status: "checked_out",
        source: "web",
        notes: "Aniversario, café de cortesía.",
      },
      {
        code: "ING-2609-002",
        roomIdx: 1,
        guestIdx: 3,
        startOffset: -82,
        endOffset: -79,
        guests_count: 3,
        status: "checked_out",
        source: "whatsapp",
        notes: "Factura electrónica enviada.",
      },
      {
        code: "ING-2609-003",
        roomIdx: 2,
        guestIdx: 2,
        startOffset: -64,
        endOffset: -61,
        guests_count: 2,
        status: "checked_out",
        source: "web",
        notes: "Menú vegetariano.",
      },
      {
        code: "ING-2610-004",
        roomIdx: 4,
        guestIdx: 6,
        startOffset: -45,
        endOffset: -41,
        guests_count: 2,
        status: "checked_out",
        source: "admin",
        notes: "Sesión editorial.",
      },
      {
        code: "ING-2610-005",
        roomIdx: 3,
        guestIdx: 1,
        startOffset: -36,
        endOffset: -34,
        guests_count: 2,
        status: "checked_out",
        source: "web",
        notes: "Salida temprano 07:00 AM.",
      },
      {
        code: "ING-2611-006",
        roomIdx: 0,
        guestIdx: 0,
        startOffset: -20,
        endOffset: -17,
        guests_count: 2,
        status: "checked_out",
        source: "whatsapp",
        notes: "Cliente frecuente.",
      },
      {
        code: "ING-2611-007",
        roomIdx: 1,
        guestIdx: 5,
        startOffset: -12,
        endOffset: -9,
        guests_count: 4,
        status: "cancelled",
        source: "web",
        notes: "Reprogramada por clima.",
      },
      {
        code: "ING-2611-008",
        roomIdx: 2,
        guestIdx: 4,
        startOffset: -6,
        endOffset: -3,
        guests_count: 2,
        status: "checked_out",
        source: "web",
        notes: "Tour cafetero incluido.",
      },
      {
        code: "ING-2612-009",
        roomIdx: 0,
        guestIdx: 2,
        startOffset: -2,
        endOffset: 0,
        guests_count: 2,
        status: "checked_in",
        source: "web",
        notes: "Check-out hoy al mediodía.",
      },
      {
        code: "ING-2612-010",
        roomIdx: 1,
        guestIdx: 3,
        startOffset: -1,
        endOffset: 2,
        guests_count: 3,
        status: "checked_in",
        source: "whatsapp",
        notes: "Chimenea encendida al llegar.",
      },
      {
        code: "ING-2612-011",
        roomIdx: 2,
        guestIdx: 1,
        startOffset: 0,
        endOffset: 3,
        guests_count: 2,
        status: "confirmed",
        source: "web",
        notes: "Llega hacia las 16:00.",
      },
      {
        code: "ING-2612-012",
        roomIdx: 4,
        guestIdx: 0,
        startOffset: 2,
        endOffset: 5,
        guests_count: 2,
        status: "confirmed",
        source: "whatsapp",
        notes: "Solicita binoculares.",
      },
      {
        code: "ING-2612-013",
        roomIdx: 3,
        guestIdx: 5,
        startOffset: 4,
        endOffset: 7,
        guests_count: 3,
        status: "pending",
        source: "web",
        notes: "Pendiente confirmación de abono.",
      },
      {
        code: "ING-2612-014",
        roomIdx: 0,
        guestIdx: 6,
        startOffset: 7,
        endOffset: 10,
        guests_count: 2,
        status: "pending",
        source: "web",
        notes: "Desayuno en balcón.",
      },
    ];

    for (const item of seedReservations) {
      const room = rooms[item.roomIdx];
      const guest = guests[item.guestIdx];
      if (!room || !guest) continue;
      const checkIn = getIsoDateOffset(item.startOffset);
      const checkOut = getIsoDateOffset(item.endOffset);
      const nights = calculateNights(checkIn, checkOut);
      const rate = Number(room.base_price);
      const total = nights * rate;
      const seededPaymentStatus: PaymentStatus =
        item.status === "checked_out" || item.status === "checked_in"
          ? "paid"
          : item.status === "confirmed"
            ? "partial"
            : "unpaid";
      const seededPaidAmount =
        seededPaymentStatus === "paid"
          ? total
          : seededPaymentStatus === "partial"
            ? Math.round(total * 0.5)
            : 0;
      const seededMethod =
        seededPaymentStatus === "unpaid"
          ? ""
          : item.source === "whatsapp"
            ? "nequi"
            : "pse";
      const seededRef =
        seededPaymentStatus === "unpaid" ? "" : `PAY-${item.code.replace("ING-", "")}`;
      execute(
        db,
        `
        INSERT INTO reservations (
          code, room_id, guest_id, check_in, check_out, nights,
          guests_count, nightly_rate, total_price, status,
          payment_status, paid_amount, payment_method, payment_reference, paid_at,
          source, special_requests, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        [
          item.code,
          Number(room.id),
          Number(guest.id),
          checkIn,
          checkOut,
          nights,
          item.guests_count,
          rate,
          total,
          item.status,
          seededPaymentStatus,
          seededPaidAmount,
          seededMethod,
          seededRef,
          seededPaymentStatus === "unpaid" ? null : now,
          item.source,
          item.notes,
          now,
          now,
        ]
      );
    }
  }

  return modified;
}

export async function getDb(): Promise<Database> {
  if (globalThis.__ingrumaSqlDb) {
    return globalThis.__ingrumaSqlDb;
  }
  if (!globalThis.__ingrumaSqlDbPromise) {
    globalThis.__ingrumaSqlDbPromise = (async () => {
      const SQL = await initSqlJs({
        locateFile: (file) =>
          path.join(process.cwd(), "node_modules", "sql.js", "dist", file),
      });
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const fileExists = fs.existsSync(DB_PATH);
      const db = fileExists
        ? new SQL.Database(fs.readFileSync(DB_PATH))
        : new SQL.Database();
      createSchema(db);
      const seeded = seedDatabase(db);
      if (!fileExists || seeded) {
        persistDb(db);
      }
      globalThis.__ingrumaSqlDb = db;
      return db;
    })();
  }
  return globalThis.__ingrumaSqlDbPromise;
}

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapRoomRow(row: Record<string, unknown>): Room {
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
    amenities: parseJsonArray(String(row.amenities || "[]")),
    photos: parseJsonArray(String(row.photos || "[]")),
    status: String(row.status) as RoomStatus,
    featured: Boolean(row.featured),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function getSettings(): Promise<HotelSettings> {
  const db = await getDb();
  const row = queryOne(db, "SELECT * FROM hotel_settings WHERE id = 1")!;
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

export async function updateSettings(
  input: Partial<HotelSettings>
): Promise<HotelSettings> {
  const db = await getDb();
  const current = await getSettings();
  const now = new Date().toISOString();
  const merged = {
    hotel_name: input.hotel_name ?? current.hotel_name,
    tagline: input.tagline ?? current.tagline,
    whatsapp_number: (input.whatsapp_number ?? current.whatsapp_number).replace(
      /\D/g,
      ""
    ),
    whatsapp_message: input.whatsapp_message ?? current.whatsapp_message,
    seasonal_suspension:
      input.seasonal_suspension !== undefined
        ? input.seasonal_suspension
          ? 1
          : 0
        : current.seasonal_suspension
          ? 1
          : 0,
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
  };

  execute(
    db,
    `
    UPDATE hotel_settings SET
      hotel_name = ?,
      tagline = ?,
      whatsapp_number = ?,
      whatsapp_message = ?,
      seasonal_suspension = ?,
      suspension_title = ?,
      suspension_message = ?,
      suspension_start = ?,
      suspension_end = ?,
      currency = ?,
      check_in_time = ?,
      check_out_time = ?,
      contact_email = ?,
      address = ?,
      updated_at = ?
    WHERE id = 1
  `,
    [
      merged.hotel_name,
      merged.tagline,
      merged.whatsapp_number,
      merged.whatsapp_message,
      merged.seasonal_suspension,
      merged.suspension_title,
      merged.suspension_message,
      merged.suspension_start,
      merged.suspension_end,
      merged.currency,
      merged.check_in_time,
      merged.check_out_time,
      merged.contact_email,
      merged.address,
      now,
    ]
  );

  persistDb(db);
  return getSettings();
}

export async function listRooms(options?: {
  includeHidden?: boolean;
}): Promise<Room[]> {
  const db = await getDb();
  const rows = options?.includeHidden
    ? queryAll(db, "SELECT * FROM rooms ORDER BY featured DESC, id ASC")
    : queryAll(
        db,
        "SELECT * FROM rooms WHERE status != 'hidden' ORDER BY featured DESC, id ASC"
      );
  return rows.map(mapRoomRow);
}

export async function getRoomById(id: number): Promise<Room | null> {
  const db = await getDb();
  const row = queryOne(db, "SELECT * FROM rooms WHERE id = ?", [id]);
  return row ? mapRoomRow(row) : null;
}

export async function isRoomAvailableForDates(
  roomId: number,
  checkIn: string,
  checkOut: string,
  excludeReservationId?: number
): Promise<boolean> {
  const db = await getDb();
  const conflict = excludeReservationId
    ? queryOne(
        db,
        `
        SELECT id FROM reservations
        WHERE room_id = ?
          AND id != ?
          AND status IN ('pending', 'confirmed', 'checked_in')
          AND check_in < ?
          AND check_out > ?
        LIMIT 1
      `,
        [roomId, excludeReservationId, checkOut, checkIn]
      )
    : queryOne(
        db,
        `
        SELECT id FROM reservations
        WHERE room_id = ?
          AND status IN ('pending', 'confirmed', 'checked_in')
          AND check_in < ?
          AND check_out > ?
        LIMIT 1
      `,
        [roomId, checkOut, checkIn]
      );
  return !conflict;
}

export async function listAvailableRoomIds(
  checkIn: string,
  checkOut: string
): Promise<number[]> {
  const rooms = await listRooms();
  const availableIds: number[] = [];
  for (const r of rooms) {
    if (
      r.status === "available" &&
      (await isRoomAvailableForDates(r.id, checkIn, checkOut))
    ) {
      availableIds.push(r.id);
    }
  }
  return availableIds;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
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
  const db = await getDb();
  const now = new Date().toISOString();
  const baseSlug = slugify(input.name) || "habitacion";
  const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

  execute(
    db,
    `
      INSERT INTO rooms (
        slug, name, room_number, category, short_description, description,
        base_price, high_season_price, capacity, beds, size_sqm,
        amenities, photos, status, featured, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      slug,
      input.name.trim(),
      input.room_number.trim(),
      input.category.trim(),
      input.short_description.trim(),
      input.description.trim(),
      Math.max(0, Math.round(input.base_price)),
      Math.max(0, Math.round(input.high_season_price ?? input.base_price * 1.2)),
      Math.max(1, Math.round(input.capacity)),
      input.beds.trim(),
      Math.max(8, Math.round(input.size_sqm)),
      JSON.stringify(input.amenities),
      JSON.stringify(input.photos),
      input.status ?? "available",
      input.featured ? 1 : 0,
      now,
      now,
    ]
  );

  const id = lastInsertId(db);
  persistDb(db);
  return (await getRoomById(id))!;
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
  const db = await getDb();
  const now = new Date().toISOString();

  execute(
    db,
    `
    UPDATE rooms SET
      name = ?,
      room_number = ?,
      category = ?,
      short_description = ?,
      description = ?,
      base_price = ?,
      high_season_price = ?,
      capacity = ?,
      beds = ?,
      size_sqm = ?,
      amenities = ?,
      photos = ?,
      status = ?,
      featured = ?,
      updated_at = ?
    WHERE id = ?
  `,
    [
      input.name !== undefined ? input.name.trim() : current.name,
      input.room_number !== undefined
        ? input.room_number.trim()
        : current.room_number,
      input.category !== undefined ? input.category.trim() : current.category,
      input.short_description !== undefined
        ? input.short_description.trim()
        : current.short_description,
      input.description !== undefined
        ? input.description.trim()
        : current.description,
      input.base_price !== undefined
        ? Math.max(0, Math.round(input.base_price))
        : current.base_price,
      input.high_season_price !== undefined
        ? Math.max(0, Math.round(input.high_season_price))
        : current.high_season_price,
      input.capacity !== undefined
        ? Math.max(1, Math.round(input.capacity))
        : current.capacity,
      input.beds !== undefined ? input.beds.trim() : current.beds,
      input.size_sqm !== undefined
        ? Math.max(8, Math.round(input.size_sqm))
        : current.size_sqm,
      JSON.stringify(input.amenities ?? current.amenities),
      JSON.stringify(input.photos ?? current.photos),
      input.status ?? current.status,
      input.featured !== undefined
        ? input.featured
          ? 1
          : 0
        : current.featured
          ? 1
          : 0,
      now,
      id,
    ]
  );

  persistDb(db);
  return getRoomById(id);
}

export async function deleteRoom(id: number): Promise<boolean> {
  const existing = await getRoomById(id);
  if (!existing) return false;
  const db = await getDb();
  execute(db, "DELETE FROM rooms WHERE id = ?", [id]);
  persistDb(db);
  return true;
}

export async function listGuests(): Promise<Guest[]> {
  const db = await getDb();
  const rows = queryAll(
    db,
    `
      SELECT
        g.*,
        COUNT(CASE WHEN r.status != 'cancelled' THEN r.id END) as total_stays,
        COALESCE(SUM(CASE WHEN r.status != 'cancelled' THEN r.total_price ELSE 0 END), 0) as total_spent,
        MAX(CASE WHEN r.status != 'cancelled' THEN r.check_in END) as last_stay
      FROM guests g
      LEFT JOIN reservations r ON r.guest_id = g.id
      GROUP BY g.id
      ORDER BY total_spent DESC, g.id DESC
    `
  );

  return rows.map((row) => ({
    id: Number(row.id),
    full_name: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    document_id: String(row.document_id || ""),
    city: String(row.city || ""),
    tier: String(row.tier) as GuestTier,
    tags: parseJsonArray(String(row.tags || "[]")),
    notes: String(row.notes || ""),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    total_stays: Number(row.total_stays || 0),
    total_spent: Number(row.total_spent || 0),
    last_stay: row.last_stay ? String(row.last_stay) : null,
  }));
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
  const db = await getDb();
  const now = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = queryOne(
    db,
    "SELECT id FROM guests WHERE lower(email) = ?",
    [normalizedEmail]
  );

  if (existing) {
    const id = Number(existing.id);
    execute(
      db,
      `
      UPDATE guests SET
        full_name = ?,
        phone = ?,
        document_id = COALESCE(NULLIF(?, ''), document_id),
        city = COALESCE(NULLIF(?, ''), city),
        updated_at = ?
      WHERE id = ?
    `,
      [
        input.full_name.trim(),
        input.phone.trim(),
        input.document_id?.trim() ?? "",
        input.city?.trim() ?? "",
        now,
        id,
      ]
    );
    persistDb(db);
    return (await getGuestById(id))!;
  }

  execute(
    db,
    `
      INSERT INTO guests (
        full_name, email, phone, document_id, city, tier, tags, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'standard', '[]', '', ?, ?)
    `,
    [
      input.full_name.trim(),
      normalizedEmail,
      input.phone.trim(),
      input.document_id?.trim() ?? "",
      input.city?.trim() ?? "",
      now,
      now,
    ]
  );

  const id = lastInsertId(db);
  persistDb(db);
  return (await getGuestById(id))!;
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
  const db = await getDb();
  const now = new Date().toISOString();

  execute(
    db,
    `
    UPDATE guests SET
      full_name = ?,
      email = ?,
      phone = ?,
      document_id = ?,
      city = ?,
      tier = ?,
      tags = ?,
      notes = ?,
      updated_at = ?
    WHERE id = ?
  `,
    [
      input.full_name !== undefined ? input.full_name.trim() : current.full_name,
      input.email !== undefined
        ? input.email.trim().toLowerCase()
        : current.email,
      input.phone !== undefined ? input.phone.trim() : current.phone,
      input.document_id !== undefined
        ? input.document_id.trim()
        : current.document_id,
      input.city !== undefined ? input.city.trim() : current.city,
      input.tier ?? current.tier,
      JSON.stringify(input.tags ?? current.tags),
      input.notes !== undefined ? input.notes : current.notes,
      now,
      id,
    ]
  );

  persistDb(db);
  return getGuestById(id);
}

export async function listReservations(filters?: {
  status?: string;
  guestId?: number;
}): Promise<Reservation[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const params: SqlValue[] = [];

  if (filters?.status && filters.status !== "all") {
    clauses.push("r.status = ?");
    params.push(filters.status);
  }
  if (filters?.guestId) {
    clauses.push("r.guest_id = ?");
    params.push(filters.guestId);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = queryAll(
    db,
    `
      SELECT
        r.*,
        rm.name as room_name,
        rm.room_number as room_number,
        rm.category as room_category,
        g.full_name as guest_name,
        g.email as guest_email,
        g.phone as guest_phone,
        g.tier as guest_tier
      FROM reservations r
      JOIN rooms rm ON rm.id = r.room_id
      JOIN guests g ON g.id = r.guest_id
      ${where}
      ORDER BY r.check_in DESC, r.id DESC
    `,
    params
  );

  return rows.map((row) => ({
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
    room_name: String(row.room_name),
    room_number: String(row.room_number),
    room_category: String(row.room_category),
    guest_name: String(row.guest_name),
    guest_email: String(row.guest_email),
    guest_phone: String(row.guest_phone),
    guest_tier: String(row.guest_tier) as GuestTier,
  }));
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
  const db = await getDb();
  const room = await getRoomById(input.room_id);
  if (!room) {
    throw new Error("Habitación no encontrada");
  }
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

  execute(
    db,
    `
      INSERT INTO reservations (
        code, room_id, guest_id, check_in, check_out, nights,
        guests_count, nightly_rate, total_price, status, source,
        special_requests, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      code,
      room.id,
      guest.id,
      input.check_in,
      input.check_out,
      nights,
      input.guests_count,
      nightlyRate,
      totalPrice,
      input.status ?? "pending",
      input.source ?? "web",
      input.special_requests?.trim() ?? "",
      now,
      now,
    ]
  );

  const insertedId = lastInsertId(db);

  const staysRow = queryOne(
    db,
    "SELECT COUNT(*) as c FROM reservations WHERE guest_id = ? AND status != 'cancelled'",
    [guest.id]
  );
  if (Number(staysRow?.c ?? 0) >= 3 && guest.tier === "standard") {
    await updateGuest(guest.id, { tier: "frequent" });
  } else {
    persistDb(db);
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
  const db = await getDb();
  const rows = queryAll(
    db,
    "SELECT * FROM payments WHERE reservation_id = ? ORDER BY id DESC",
    [reservationId]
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
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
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
  const db = await getDb();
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

  // Server-side validation per electronic payment method (skipped for verified external Wompi webhooks)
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
    const normalized = digits.startsWith("57") && digits.length === 12 ? digits.slice(2) : digits;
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
  const suffix = `${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;
  const reference = `PAY-${reservation.code.replace("ING-", "")}-${suffix}`;
  const transactionId =
    input.external_transaction_id || `TX-${Date.now().toString(36).toUpperCase()}`;

  execute(
    db,
    `
      INSERT INTO payments (
        reservation_id, reference, amount, currency, payment_type,
        method, provider, status, payer_name, payer_document,
        bank_or_brand, transaction_id, validated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?, ?, ?)
    `,
    [
      reservation.id,
      reference,
      amount,
      settings.currency,
      input.payment_type,
      input.method,
      input.provider || "electronic_gateway",
      payerName,
      payerDoc,
      bankOrBrand,
      transactionId,
      now,
      now,
    ]
  );

  const paymentId = lastInsertId(db);
  const newPaidAmount = reservation.paid_amount + amount;
  const newPaymentStatus: PaymentStatus =
    newPaidAmount >= reservation.total_price ? "paid" : "partial";
  // Automatic reservation state transition: pending -> confirmed upon approved payment!
  const nextStatus: ReservationStatus =
    reservation.status === "pending" ? "confirmed" : reservation.status;

  execute(
    db,
    `
      UPDATE reservations SET
        status = ?,
        payment_status = ?,
        paid_amount = ?,
        payment_method = ?,
        payment_reference = ?,
        paid_at = ?,
        updated_at = ?
      WHERE id = ?
    `,
    [
      nextStatus,
      newPaymentStatus,
      newPaidAmount,
      input.method,
      reference,
      now,
      now,
      reservation.id,
    ]
  );

  persistDb(db);

  const updatedReservation = (await getReservationByCode(reservation.code))!;
  const payments = await listPaymentsForReservation(reservation.id);
  const payment = payments.find((p) => p.id === paymentId) || payments[0];

  return { reservation: updatedReservation, payment };
}

export async function updateReservationStatus(
  id: number,
  status: ReservationStatus
): Promise<Reservation | null> {
  const db = await getDb();
  const existing = queryOne(db, "SELECT id FROM reservations WHERE id = ?", [id]);
  if (!existing) return null;

  const now = new Date().toISOString();
  execute(
    db,
    "UPDATE reservations SET status = ?, updated_at = ? WHERE id = ?",
    [status, now, id]
  );
  persistDb(db);
  const all = await listReservations();
  return all.find((r) => r.id === id) ?? null;
}

export async function verifyAdminCredentials(
  email: string,
  password: string
): Promise<{ id: number; email: string; name: string; role: string } | null> {
  const db = await getDb();
  const row = queryOne(
    db,
    "SELECT * FROM admin_users WHERE lower(email) = ?",
    [email.trim().toLowerCase()]
  );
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
  const db = await getDb();
  const clean = phone.replace(/[^\d+]/g, "").trim();
  if (clean.replace(/\D/g, "").length < 7) {
    throw new Error("Ingresa un número de WhatsApp válido.");
  }
  const existing = queryOne(
    db,
    "SELECT id FROM whatsapp_subscribers WHERE phone = ?",
    [clean]
  );
  if (existing) {
    return { ok: true, alreadySubscribed: true };
  }
  execute(
    db,
    "INSERT INTO whatsapp_subscribers (phone, created_at) VALUES (?, ?)",
    [clean, new Date().toISOString()]
  );
  persistDb(db);
  return { ok: true, alreadySubscribed: false };
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const db = await getDb();
  const today = getIsoDateOffset(0);
  const currentMonth = today.slice(0, 7);

  const rooms = await listRooms({ includeHidden: false });
  const totalActiveRooms =
    rooms.filter((r) => r.status === "available").length || 1;
  const allReservations = await listReservations();
  const nonCancelled = allReservations.filter((r) => r.status !== "cancelled");

  const occupiedTodayRow = queryOne(
    db,
    `
      SELECT COUNT(DISTINCT room_id) as c
      FROM reservations
      WHERE status IN ('confirmed', 'checked_in')
        AND check_in <= ?
        AND check_out > ?
    `,
    [today, today]
  );

  const occupiedRoomsToday = Number(occupiedTodayRow?.c || 0);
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

  const guests = await listGuests();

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
