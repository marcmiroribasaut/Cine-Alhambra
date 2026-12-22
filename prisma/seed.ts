import {
  BookingItemType,
  BookingStatus,
  PaymentChannel,
  PrismaClient,
  ProductCategory,
  SeatBlock,
  SeatType,
  SeatZone,
  SessionKind,
  TariffType,
} from "@prisma/client";
import { generateAuditoriumSeats, CINEMA_CAPACITY } from "../src/lib/cinema-layout";
import { DEFAULT_TARIFF_PRICES_CENTS } from "../src/lib/pricing";

const prisma = new PrismaClient();

function addDaysAtTime(baseDate: Date, daysOffset: number, hour: number, minute: number): Date {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function getAnchorFriday(reference: Date): Date {
  const anchor = new Date(reference);
  anchor.setHours(0, 0, 0, 0);
  const day = anchor.getDay();
  if (day === 5) return anchor;
  if (day === 6) {
    anchor.setDate(anchor.getDate() - 1);
    return anchor;
  }
  if (day === 0) {
    anchor.setDate(anchor.getDate() - 2);
    return anchor;
  }
  if (day === 1) {
    anchor.setDate(anchor.getDate() - 3);
    return anchor;
  }
  const diffToFriday = 5 - day;
  anchor.setDate(anchor.getDate() + diffToFriday);
  return anchor;
}

async function seedSettings() {
  await prisma.cinemaSettings.upsert({
    where: { id: "default" },
    update: {
      cinemaName: "Cine Alhambra",
      cinemaLocation: "La Garriga",
      generalPriceCents: 800,
      spectatorDayPriceCents: 500,
      specialPriceCents: 1000,
      spectatorDayOfWeek: 1,
    },
    create: {
      id: "default",
      cinemaName: "Cine Alhambra",
      cinemaLocation: "La Garriga",
      generalPriceCents: 800,
      spectatorDayPriceCents: 500,
      specialPriceCents: 1000,
      spectatorDayOfWeek: 1,
    },
  });
  console.log("✓ Configuración de Cine Alhambra (La Garriga) inicializada.");
}

async function seedSeats() {
  const layoutSeats = generateAuditoriumSeats();

  for (const seat of layoutSeats) {
    await prisma.seat.upsert({
      where: { code: seat.code },
      update: {
        rowLabel: seat.rowLabel,
        rowIndex: seat.rowIndex,
        seatNumber: seat.seatNumber,
        block: seat.block as SeatBlock,
        zone: seat.zone as SeatZone,
        gridRow: seat.gridRow,
        gridCol: seat.gridCol,
        type: seat.type as SeatType,
        isAisleAdjacent: seat.isAisleAdjacent,
        sortOrder: seat.sortOrder,
      },
      create: {
        code: seat.code,
        rowLabel: seat.rowLabel,
        rowIndex: seat.rowIndex,
        seatNumber: seat.seatNumber,
        block: seat.block as SeatBlock,
        zone: seat.zone as SeatZone,
        gridRow: seat.gridRow,
        gridCol: seat.gridCol,
        type: seat.type as SeatType,
        isAisleAdjacent: seat.isAisleAdjacent,
        sortOrder: seat.sortOrder,
      },
    });
  }

  const count = await prisma.seat.count();
  if (count !== CINEMA_CAPACITY) {
    throw new Error(`Expected ${CINEMA_CAPACITY} seats in DB, found ${count}`);
  }
  console.log(`✓ ${count} localidades físicas sincronizadas (253 butacas + 4 PMR).`);
}

async function seedMovies() {
  const moviesData = [
    {
      title: "Vértigo (De entre los muertos)",
      slug: "vertigo-de-entre-los-muertos",
      originalTitle: "Vertigo (1958)",
      synopsis:
        "Scottie Ferguson, un exdetective de San Francisco que sufre vértigo tras un accidente en servicio, es contratado por un antiguo compañero para vigilar a su esposa Madeleine, obsesionada con el pasado de su bisabuela.",
      durationMinutes: 128,
      genre: "Suspense / Thriller Psicológico",
      rating: "+12",
      director: "Alfred Hitchcock",
      cast: "James Stewart, Kim Novak, Barbara Bel Geddes",
      posterUrl: "https://image.tmdb.org/t/p/w500/15uOEfqBNTVtDUT7hGBVCka0rZz.jpg",
      backdropUrl: null,
      releaseDate: new Date("1958-05-09T00:00:00Z"),
      isActive: true,
    },
    {
      title: "La ventana indiscreta",
      slug: "la-ventana-indiscreta",
      originalTitle: "Rear Window (1954)",
      synopsis:
        "Inmovilizado en su apartamento de Greenwich Village con una pierna escayolada, el fotógrafo L. B. Jefferies ocupa el verano observando a sus vecinos del patio interior hasta sospechar que uno de ellos ha cometido un crimen.",
      durationMinutes: 112,
      genre: "Misterio / Suspense",
      rating: "+12",
      director: "Alfred Hitchcock",
      cast: "James Stewart, Grace Kelly, Wendell Corey, Thelma Ritter",
      posterUrl: "https://image.tmdb.org/t/p/w500/zGs5tZOlvc9cprdcU6kDOVNpujf.jpg",
      backdropUrl: null,
      releaseDate: new Date("1954-09-01T00:00:00Z"),
      isActive: true,
    },
    {
      title: "Psicosis",
      slug: "psicosis",
      originalTitle: "Psycho (1960)",
      synopsis:
        "Tras huir de Phoenix con un dinero robado de su empresa, Marion Crane se refugia durante una noche lluviosa en el apartado Motel Bates, regentado por el inquietante y reservado Norman Bates.",
      durationMinutes: 109,
      genre: "Terror / Suspense Clásico",
      rating: "+16",
      director: "Alfred Hitchcock",
      cast: "Anthony Perkins, Janet Leigh, Vera Miles, John Gavin",
      posterUrl: "https://image.tmdb.org/t/p/w500/yz4QVqPx3h1hD1DfqqQkCq3rmxW.jpg",
      backdropUrl: null,
      releaseDate: new Date("1960-09-08T00:00:00Z"),
      isActive: true,
    },
    {
      title: "La soga",
      slug: "la-soga",
      originalTitle: "Rope (1948)",
      synopsis:
        "Dos brillantes jóvenes estrangulan a un compañero de universidad como ejercicio intelectual de superioridad y esconden el cuerpo en un arcón en mitad del salón, justo antes de recibir en una cena a los padres y a su antiguo profesor.",
      durationMinutes: 80,
      genre: "Drama / Thriller en plano secuencia",
      rating: "+12",
      director: "Alfred Hitchcock",
      cast: "James Stewart, John Dall, Farley Granger, Joan Chandler",
      posterUrl: "https://upload.wikimedia.org/wikipedia/en/8/8e/Rope2.jpg",
      backdropUrl: null,
      releaseDate: new Date("1948-08-28T00:00:00Z"),
      isActive: true,
    },
  ];

  const movies: Record<string, { id: string; durationMinutes: number; title: string }> = {};

  for (const data of moviesData) {
    const movie = await prisma.movie.upsert({
      where: { slug: data.slug },
      update: data,
      create: data,
    });
    movies[movie.slug] = {
      id: movie.id,
      durationMinutes: movie.durationMinutes,
      title: movie.title,
    };
  }

  console.log(`✓ ${moviesData.length} clásicos de Alfred Hitchcock en cartelera.`);
  return movies;
}

async function seedProducts() {
  const productsData = [
    {
      name: "Bolsa única palomitas",
      slug: "bolsa-unica-palomitas",
      category: ProductCategory.POPCORN,
      description: "Bolsa individual de palomitas recién hechas al punto de sal.",
      priceCents: 200, // 2,00 €
      stock: 50,
      isAvailable: true,
      sortOrder: 1,
    },
    {
      name: "Bolsa chuches",
      slug: "bolsa-chuches",
      category: ProductCategory.CANDY,
      description: "Surtido individual de gominolas y golosinas variadas.",
      priceCents: 200, // 2,00 €
      stock: 40,
      isAvailable: true,
      sortOrder: 2,
    },
    {
      name: "Snack pequeño",
      slug: "snack-pequeno",
      category: ProductCategory.SNACK,
      description: "Bolsa individual de patatas o snack salado formato pequeño.",
      priceCents: 100, // 1,00 €
      stock: 45,
      isAvailable: true,
      sortOrder: 3,
    },
    {
      name: "Botella de agua",
      slug: "botella-de-agua",
      category: ProductCategory.DRINK,
      description: "Botella de agua mineral natural fría (500 ml).",
      priceCents: 200, // 2,00 €
      stock: 60,
      isAvailable: true,
      sortOrder: 4,
    },
    {
      name: "Refresco (Cola / Limón / Naranja)",
      slug: "refresco",
      category: ProductCategory.DRINK,
      description: "Refresco individual frío a elegir al recoger en barra.",
      priceCents: 250, // 2,50 €
      stock: 55,
      isAvailable: true,
      sortOrder: 5,
    },
    {
      name: "Cerveza",
      slug: "cerveza",
      category: ProductCategory.DRINK,
      description: "Cerveza fría individual (33 cl).",
      priceCents: 300, // 3,00 €
      stock: 35,
      isAvailable: true,
      sortOrder: 6,
    },
  ];

  for (const product of productsData) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }

  console.log(`✓ ${productsData.length} productos reales de bar configurados.`);
}

async function seedSessions(
  movies: Record<string, { id: string; durationMinutes: number; title: string }>
) {
  const existingSessions = await prisma.session.count();
  if (existingSessions > 0) {
    console.log(`• Ya existen ${existingSessions} sesiones; se omite duplicación.`);
    return;
  }

  const friday = getAnchorFriday(new Date());

  const schedulePlan: Array<{
    dayOffset: number;
    hour: number;
    minute: number;
    movieSlug: string;
    tariffType: TariffType;
    sessionKind: SessionKind;
    format: string;
    notes?: string;
  }> = [
    // VIERNES (Entrada General 8 €)
    {
      dayOffset: 0,
      hour: 17,
      minute: 30,
      movieSlug: "la-soga",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Castellano",
    },
    {
      dayOffset: 0,
      hour: 20,
      minute: 0,
      movieSlug: "vertigo-de-entre-los-muertos",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Inglés)",
    },
    {
      dayOffset: 0,
      hour: 22,
      minute: 45,
      movieSlug: "psicosis",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.LATE_NIGHT,
      format: "2D VOSE (Inglés)",
      notes: "Sesión golfa de viernes",
    },
    // SÁBADO (Entrada General 8 €)
    {
      dayOffset: 1,
      hour: 12,
      minute: 0,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.MATINEE,
      format: "2D Castellano",
      notes: "Matinal clásico de sábado",
    },
    {
      dayOffset: 1,
      hour: 17,
      minute: 30,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Català (Subt.)",
    },
    {
      dayOffset: 1,
      hour: 20,
      minute: 15,
      movieSlug: "vertigo-de-entre-los-muertos",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Castellano",
    },
    {
      dayOffset: 1,
      hour: 22,
      minute: 45,
      movieSlug: "psicosis",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.LATE_NIGHT,
      format: "2D VOSE (Inglés)",
      notes: "Sesión golfa de sábado",
    },
    // DOMINGO (Entrada General 8 €)
    {
      dayOffset: 2,
      hour: 17,
      minute: 0,
      movieSlug: "la-soga",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Castellano",
    },
    {
      dayOffset: 2,
      hour: 19,
      minute: 15,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Inglés)",
    },
    {
      dayOffset: 2,
      hour: 21,
      minute: 45,
      movieSlug: "vertigo-de-entre-los-muertos",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Castellano",
    },
    // LUNES (Día del Espectador 5 €)
    {
      dayOffset: 3,
      hour: 18,
      minute: 0,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.SPECTATOR_DAY,
      sessionKind: SessionKind.REGULAR,
      format: "2D Castellano",
      notes: "Día del Espectador",
    },
    {
      dayOffset: 3,
      hour: 20,
      minute: 30,
      movieSlug: "psicosis",
      tariffType: TariffType.SPECTATOR_DAY,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Inglés)",
      notes: "Día del Espectador",
    },
    // MIÉRCOLES (Sesión Especial 10 €)
    {
      dayOffset: 5,
      hour: 19,
      minute: 30,
      movieSlug: "vertigo-de-entre-los-muertos",
      tariffType: TariffType.SPECIAL,
      sessionKind: SessionKind.EXTRAORDINARY,
      format: "2D VOSE + Coloquio",
      notes: "Sesión especial Hitchcock restaurada en 4K con coloquio",
    },
  ];

  const createdSessions: Array<{ id: string; priceCents: number }> = [];

  for (const item of schedulePlan) {
    const movie = movies[item.movieSlug];
    if (!movie) {
      throw new Error(`Movie slug not found in seed: ${item.movieSlug}`);
    }

    const startsAt = addDaysAtTime(friday, item.dayOffset, item.hour, item.minute);
    const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60_000);

    const session = await prisma.session.create({
      data: {
        movieId: movie.id,
        startsAt,
        endsAt,
        tariffType: item.tariffType,
        priceCents: DEFAULT_TARIFF_PRICES_CENTS[item.tariffType],
        sessionKind: item.sessionKind,
        format: item.format,
        isActive: true,
        notes: item.notes ?? null,
      },
    });
    createdSessions.push({ id: session.id, priceCents: session.priceCents });
  }

  console.log(`✓ ${createdSessions.length} sesiones programadas (V–L + sesión especial 10 €).`);

  const demoBookingsSpec = [
    {
      session: createdSessions[1] ?? createdSessions[0],
      code: "ALH-DEMO-0001",
      name: "Marta Puig",
      email: "marta.puig@example.com",
      phone: "612345678",
      channel: PaymentChannel.ONLINE,
      checkedIn: false,
      seatCodes: ["F7-6", "F7-7", "F7-8"],
      barSlug: "bolsa-unica-palomitas",
    },
    {
      session: createdSessions[0],
      code: "ALH-TAQ-0002",
      name: "Venta en Taquilla",
      email: "taquilla@cinealhambra.local",
      phone: null,
      channel: PaymentChannel.BOX_OFFICE,
      checkedIn: true,
      seatCodes: ["F9-5", "F9-6", "F9-7", "F9-8"],
      barSlug: "cerveza",
    },
  ];

  for (const demo of demoBookingsSpec) {
    if (!demo.session) continue;
    const sampleSeats = await prisma.seat.findMany({
      where: { code: { in: demo.seatCodes } },
      orderBy: { sortOrder: "asc" },
    });
    const product = await prisma.product.findUnique({
      where: { slug: demo.barSlug },
    });

    if (sampleSeats.length === demo.seatCodes.length) {
      const ticketsSubtotal = sampleSeats.length * demo.session.priceCents;
      const barSubtotal = product ? product.priceCents : 0;

      await prisma.$transaction(async (tx) => {
        const booking = await tx.booking.create({
          data: {
            bookingCode: demo.code,
            sessionId: demo.session!.id,
            customerName: demo.name,
            customerEmail: demo.email,
            customerPhone: demo.phone,
            status: BookingStatus.CONFIRMED,
            paymentChannel: demo.channel,
            checkedInAt: demo.checkedIn ? new Date() : null,
            ticketsSubtotalCents: ticketsSubtotal,
            barSubtotalCents: barSubtotal,
            totalCents: ticketsSubtotal + barSubtotal,
          },
        });

        for (const seat of sampleSeats) {
          await tx.bookingItem.create({
            data: {
              bookingId: booking.id,
              sessionId: demo.session!.id,
              itemType: BookingItemType.TICKET,
              seatId: seat.id,
              label: `Butaca ${seat.code}`,
              quantity: 1,
              unitPriceCents: demo.session!.priceCents,
              totalPriceCents: demo.session!.priceCents,
            },
          });
        }

        if (product) {
          await tx.bookingItem.create({
            data: {
              bookingId: booking.id,
              sessionId: demo.session!.id,
              itemType: BookingItemType.PRODUCT,
              productId: product.id,
              label: product.name,
              quantity: 1,
              unitPriceCents: product.priceCents,
              totalPriceCents: product.priceCents,
            },
          });

          await tx.product.update({
            where: { id: product.id },
            data: { stock: { decrement: 1 } },
          });
        }
      });
    }
  }

  console.log("✓ 2 reservas demo creadas (ALH-DEMO-0001 y ALH-TAQ-0002).");
}

async function main() {
  console.log("🎬 Inicializando base de datos Cine Alhambra (La Garriga)...");
  await seedSettings();
  await seedSeats();
  const movies = await seedMovies();
  await seedProducts();
  await seedSessions(movies);
  console.log("✅ Seed completado correctamente.");
}

main()
  .catch((error) => {
    console.error("❌ Error en prisma/seed.ts:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
