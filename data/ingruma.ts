import type { RoomStatus } from "../src/lib/types";

export interface AccommodationCategoryMeta {
  id: string;
  filterLabel: string;
  title: string;
  subtitle: string;
}

export interface IngrumaAccommodationSeed {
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
  privacy_notes?: string;
}

export const ACCOMMODATION_CATEGORIES: AccommodationCategoryMeta[] = [
  {
    id: "Cabañas Mirador",
    filterLabel: "Cabañas Mirador",
    title: "Cabañas Mirador",
    subtitle: "Privacidad total y vista panorámica al Cerro Ingrumá",
  },
  {
    id: "Glamping & Domos",
    filterLabel: "Glamping",
    title: "Glamping & Domos",
    subtitle: "Experiencia inmersiva bajo las estrellas",
  },
  {
    id: "Habitaciones de Montaña",
    filterLabel: "Habitaciones",
    title: "Habitaciones de Montaña",
    subtitle: "Confort práctico para escapadas cortas",
  },
];

export const INGRUMA_ACCOMMODATIONS: IngrumaAccommodationSeed[] = [
  {
    slug: "cabana-cumbre",
    name: "Cabaña Cumbre",
    room_number: "C-01",
    category: "Cabañas Mirador",
    short_description:
      "Refugio insignia en cedro y piedra suspendido frente al cerro con jacuzzi climatizado y balcón privado al amanecer.",
    description:
      "Ubicada en la cota más alta del santuario, Cabaña Cumbre combina arquitectura en cedro nativo, ventanales piso-techo de 180° y un deck privado con jacuzzi climatizado sobre el mar de nubes. Incluye desayuno campesino de autor y café de especialidad de Riosucio.",
    base_price: 580000,
    high_season_price: 720000,
    capacity: 2,
    beds: "1 Cama King",
    size_sqm: 54,
    amenities: [
      "Jacuzzi privado",
      "Vista al Ingrumá",
      "Chimenea",
      "Desayuno incluido",
      "Cafetera pour-over",
      "Wi-Fi fibra óptica",
    ],
    photos: ["/images/room-suite-mirador.jpg", "/images/hero-ingruma.jpg"],
    status: "available",
    featured: true,
    privacy_notes:
      "Sendero de acceso exclusivo sin vecinos colindantes. Horas de silencio desde las 22:00.",
  },
  {
    slug: "cabana-mirador",
    name: "Cabaña Mirador",
    room_number: "C-02",
    category: "Cabañas Mirador",
    short_description:
      "Cabaña familiar entre guaduales con chimenea de piedra, terraza amplia y vista abierta al valle cafetero.",
    description:
      "Diseñada para estadías prolongadas en pareja o en familia pequeña. Su sala con chimenea a leña se abre hacia una terraza panorámica rodeada de bosque de niebla, con lencería orgánica de 400 hilos y minibar artesanal.",
    base_price: 620000,
    high_season_price: 760000,
    capacity: 4,
    beds: "1 Cama Queen + 1 Sofá cama doble",
    size_sqm: 64,
    amenities: [
      "Vista al Ingrumá",
      "Chimenea",
      "Terraza panorámica",
      "Desayuno incluido",
      "Minibar artesanal",
      "Parqueadero privado",
    ],
    photos: ["/images/room-cabana-cedro.jpg", "/images/hero-ingruma.jpg"],
    status: "available",
    featured: true,
    privacy_notes:
      "Cabaña independiente rodeada de cercos vivos. Ideal para descanso profundo y avistamiento de aves.",
  },
  {
    slug: "cabana-niebla",
    name: "Cabaña Niebla",
    room_number: "C-03",
    category: "Cabañas Mirador",
    short_description:
      "Tina artesanal en piedra tallada frente al bosque de niebla y diseño minimalista en roble para desconexión total.",
    description:
      "Un santuario íntimo pensado en torno al baño ritual y la contemplación. Su tina de inmersión en piedra natural recibe la brisa de la cordillera acompañada de sales botánicas de la región y calefacción regulable.",
    base_price: 510000,
    high_season_price: 630000,
    capacity: 2,
    beds: "1 Cama King",
    size_sqm: 44,
    amenities: [
      "Tina en piedra",
      "Vista al Ingrumá",
      "Sales botánicas",
      "Desayuno incluido",
      "Wi-Fi fibra óptica",
    ],
    photos: ["/images/room-junior-neblina.jpg", "/images/room-suite-mirador.jpg"],
    status: "available",
    featured: true,
    privacy_notes:
      "Orientación noroccidental hacia la neblina matinal. Acceso restringido solo a huéspedes.",
  },
  {
    slug: "domo-estelar",
    name: "Domo Estelar",
    room_number: "G-01",
    category: "Glamping & Domos",
    short_description:
      "Domo geodésico con ventanal cenital para observar la bóveda celeste y deck privado con hidromasaje exterior.",
    description:
      "Experiencia glamping de alta montaña con aislamiento térmico, cama King vestida en plumas y algodón orgánico, telescopio refractor y deck en madera inmunizada con jacuzzi bajo las estrellas del Ingrumá.",
    base_price: 490000,
    high_season_price: 610000,
    capacity: 2,
    beds: "1 Cama King",
    size_sqm: 38,
    amenities: [
      "Jacuzzi privado",
      "Techo estelar",
      "Telescopio",
      "Desayuno incluido",
      "Calefacción",
      "Malla catamarán",
    ],
    photos: ["/images/room-domo-estelar.jpg", "/images/hero-ingruma.jpg"],
    status: "available",
    featured: true,
    privacy_notes:
      "Iluminación exterior cálida tenue para preservar el cielo nocturno y la fauna local.",
  },
  {
    slug: "domo-bosque",
    name: "Domo Bosque",
    room_number: "G-02",
    category: "Glamping & Domos",
    short_description:
      "Refugio geodésico inmerso entre helechos arbóreos y orquídeas nativas con terraza privada y calefactor.",
    description:
      "Envuelto por el dosel del bosque húmedo montano, Domo Bosque ofrece privacidad absoluta a pocos metros del sendero ecológico. Perfecto para parejas que buscan contacto directo con el sonido del bosque.",
    base_price: 450000,
    high_season_price: 560000,
    capacity: 2,
    beds: "1 Cama Queen",
    size_sqm: 34,
    amenities: [
      "Inmersión en bosque",
      "Malla catamarán",
      "Calefactor",
      "Desayuno incluido",
      "Cafetera de especialidad",
    ],
    photos: ["/images/room-cabana-cedro.jpg", "/images/room-domo-estelar.jpg"],
    status: "available",
    featured: false,
    privacy_notes:
      "Rodeado de reserva natural protegida. Se solicita respetar el silencio del bosque después de las 22:00.",
  },
  {
    slug: "habitacion-sendero-1",
    name: "Habitación Sendero 1",
    room_number: "H-101",
    category: "Habitaciones de Montaña",
    short_description:
      "Dos camas artesanales en roble, muro en piedra vista y terraza tranquila rodeada de cafetales orgánicos.",
    description:
      "Ubicada en la casa principal del mirador, combina practicidad y calidez andina. Equipada con dos camas dobles, escritorio luminoso, agua caliente solar y acceso inmediato a la zona de café.",
    base_price: 360000,
    high_season_price: 440000,
    capacity: 4,
    beds: "2 Camas Dobles",
    size_sqm: 36,
    amenities: [
      "Vista al cafetal",
      "Desayuno incluido",
      "Escritorio",
      "Wi-Fi fibra óptica",
      "Agua caliente solar",
    ],
    photos: ["/images/room-doble-cafetal.jpg"],
    status: "available",
    featured: false,
    privacy_notes:
      "En ala tranquila de la casa principal con aislamiento acústico en madera.",
  },
  {
    slug: "habitacion-sendero-2",
    name: "Habitación Sendero 2",
    room_number: "H-102",
    category: "Habitaciones de Montaña",
    short_description:
      "Suite práctica en segundo nivel con sala de lectura, ventanales al valle y salida directa al jardín.",
    description:
      "Ideal para escapadas cortas o viajeros de naturaleza. Cuenta con cama King, rincón de lectura con bibliografía caldense y balcón compartido de baja ocupación hacia los cafetales.",
    base_price: 390000,
    high_season_price: 470000,
    capacity: 2,
    beds: "1 Cama King",
    size_sqm: 34,
    amenities: [
      "Balcón al valle",
      "Desayuno incluido",
      "Sala de lectura",
      "Wi-Fi fibra óptica",
    ],
    photos: ["/images/hero-ingruma.jpg", "/images/room-doble-cafetal.jpg"],
    status: "available",
    featured: false,
    privacy_notes:
      "Check-in ágil desde las 15:00 con acceso directo desde recepción.",
  },
];

export const DEFAULT_PRIVACY_NOTE =
  "Respetamos el descanso y el entorno natural: horas de silencio de 22:00 a 07:00. No se permite música amplificada en terrazas.";
