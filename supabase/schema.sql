-- ============================================================================
-- Cabañas Mirador Ingrumá — Esquema PostgreSQL para Supabase
-- Pega y ejecuta este script completo una sola vez en Supabase -> SQL Editor
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.hotel_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  hotel_name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  whatsapp_message TEXT NOT NULL,
  seasonal_suspension BOOLEAN NOT NULL DEFAULT FALSE,
  suspension_title TEXT NOT NULL,
  suspension_message TEXT NOT NULL,
  suspension_start TEXT,
  suspension_end TEXT,
  currency TEXT NOT NULL DEFAULT 'COP',
  check_in_time TEXT NOT NULL DEFAULT '15:00',
  check_out_time TEXT NOT NULL DEFAULT '12:00',
  contact_email TEXT NOT NULL,
  address TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rooms (
  id BIGSERIAL PRIMARY KEY,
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
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'available',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.guests (
  id BIGSERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  document_id TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  tier TEXT NOT NULL DEFAULT 'standard',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reservations (
  id BIGSERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  room_id BIGINT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  guest_id BIGINT NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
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
  paid_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'web',
  special_requests TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id BIGSERIAL PRIMARY KEY,
  reservation_id BIGINT NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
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
  validated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.whatsapp_subscribers (
  id BIGSERIAL PRIMARY KEY,
  phone TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservations_dates ON public.reservations(room_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON public.reservations(status);
CREATE INDEX IF NOT EXISTS idx_payments_reservation ON public.payments(reservation_id);

-- Seguridad: activar RLS (el backend usa SUPABASE_SERVICE_ROLE_KEY que opera de forma segura)
ALTER TABLE public.hotel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_subscribers ENABLE ROW LEVEL SECURITY;

-- Bucket público en Supabase Storage para fotos de habitaciones subidas desde /admin/rooms
INSERT INTO storage.buckets (id, name, public)
VALUES ('room-photos', 'room-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read room-photos'
  ) THEN
    CREATE POLICY "Public read room-photos"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'room-photos');
  END IF;
END $$;

-- Nota: La configuración inicial, los 7 alojamientos y el usuario administrador
-- (admin@hotelingruma.co / ingruma2026) se crean automáticamente al abrir la app por primera vez.
