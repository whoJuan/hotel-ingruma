export type RoomStatus = "available" | "maintenance" | "hidden";
export type GuestTier = "standard" | "frequent" | "vip";
export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "checked_out"
  | "cancelled";
export type ReservationSource = "web" | "whatsapp" | "admin" | "walk_in";
export type PaymentStatus = "unpaid" | "partial" | "paid" | "failed" | "refunded";
export type PaymentMethod =
  | "pse"
  | "card"
  | "nequi"
  | "daviplata"
  | "bancolombia"
  | "wallet"
  | "whatsapp";
export type PaymentType = "deposit_50" | "full_100";

export interface PaymentRecord {
  id: number;
  reservation_id: number;
  reference: string;
  amount: number;
  currency: string;
  payment_type: PaymentType;
  method: PaymentMethod;
  provider: string;
  status: "pending" | "approved" | "declined" | "error";
  payer_name: string;
  payer_document: string;
  bank_or_brand: string;
  transaction_id: string;
  validated_at: string | null;
  created_at: string;
}

export interface HotelSettings {
  id: number;
  hotel_name: string;
  tagline: string;
  whatsapp_number: string;
  whatsapp_message: string;
  seasonal_suspension: boolean;
  suspension_title: string;
  suspension_message: string;
  suspension_start: string | null;
  suspension_end: string | null;
  currency: string;
  check_in_time: string;
  check_out_time: string;
  contact_email: string;
  address: string;
  updated_at: string;
}

export interface Room {
  id: number;
  slug: string;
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
  created_at: string;
  updated_at: string;
}

export interface Guest {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  document_id: string;
  city: string;
  tier: GuestTier;
  tags: string[];
  notes: string;
  created_at: string;
  updated_at: string;
  total_stays?: number;
  total_spent?: number;
  last_stay?: string | null;
}

export interface Reservation {
  id: number;
  code: string;
  room_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  nights: number;
  guests_count: number;
  nightly_rate: number;
  total_price: number;
  status: ReservationStatus;
  payment_status: PaymentStatus;
  paid_amount: number;
  payment_method: string;
  payment_reference: string;
  paid_at: string | null;
  source: ReservationSource;
  special_requests: string;
  created_at: string;
  updated_at: string;
  room_name?: string;
  room_number?: string;
  room_category?: string;
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  guest_tier?: GuestTier;
}

export interface DashboardMetrics {
  kpis: {
    occupancyRate: number;
    occupiedRoomsToday: number;
    totalActiveRooms: number;
    monthlyRevenue: number;
    totalRevenue: number;
    adr: number;
    revpar: number;
    pendingCount: number;
    confirmedCount: number;
    checkedInCount: number;
    totalGuests: number;
    vipGuests: number;
  };
  monthlySeries: Array<{
    month: string;
    label: string;
    revenue: number;
    bookings: number;
    nights: number;
  }>;
  statusBreakdown: Array<{
    status: ReservationStatus;
    count: number;
    revenue: number;
  }>;
  sourceBreakdown: Array<{
    source: ReservationSource;
    count: number;
  }>;
  roomPerformance: Array<{
    room_id: number;
    name: string;
    room_number: string;
    category: string;
    bookings: number;
    nights: number;
    revenue: number;
  }>;
  todayMovements: {
    checkIns: Reservation[];
    checkOuts: Reservation[];
  };
}
