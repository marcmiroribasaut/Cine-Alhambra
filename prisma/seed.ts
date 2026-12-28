import {
  BookingItemType,
  BookingStatus,
  PaymentChannel,
  PaymentMethod,
  PrismaClient,
  ProductCategory,
  SeatBlock,
  SeatType,
  SeatZone,
  SessionKind,
  TariffType,
} from "@prisma/client";
import { generateAuditoriumSeats, CINEMA_CAPACITY } from "../src/lib/cinema-layout";
import { getCinemaWeekBounds } from "../src/lib/cinema-weeks";
import { DEFAULT_TARIFF_PRICES_CENTS } from "../src/lib/pricing";

const prisma = new PrismaClient();

function addDaysAtTime(
  baseDate: Date,
  daysOffset: number,
  hour: number,
  minute: number
): Date {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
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
  console.log("✓ Configuració de Cine Alhambra (La Garriga) inicialitzada.");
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
  console.log(`✓ ${count} localitats físiques sincronitzades.`);
}

async function seedMovies() {
  const moviesData = [
    {
      title: "Vertigen (D'entre els morts)",
      slug: "vertigo-de-entre-los-muertos",
      originalTitle: "Vertigo (1958)",
      synopsis:
        "Scottie Ferguson, un exdetectiu de San Francisco que pateix vertigen després d'un accident en servei, és contractat per un antic company per vigilar la seva esposa Madeleine, obsessionada pel passat de la seva besàvia.",
      durationMinutes: 128,
      genre: "Suspens / Thriller Psicològic",
      rating: "+12",
      director: "Alfred Hitchcock",
      cast: "James Stewart, Kim Novak, Barbara Bel Geddes",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/15uOEfqBNTVtDUT7hGBVCka0rZz.jpg",
      backdropUrl: null,
      releaseDate: new Date("1958-05-09T00:00:00Z"),
      isActive: true,
    },
    {
      title: "La finestra indiscreta",
      slug: "la-ventana-indiscreta",
      originalTitle: "Rear Window (1954)",
      synopsis:
        "Immobilitzat al seu apartament de Greenwich Village amb una cama enguixada, el fotògraf L. B. Jefferies passa l'estiu observant els veïns del pati interior fins a sospitar que un d'ells ha comès un crim.",
      durationMinutes: 112,
      genre: "Misteri / Suspens",
      rating: "+12",
      director: "Alfred Hitchcock",
      cast: "James Stewart, Grace Kelly, Wendell Corey, Thelma Ritter",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/zGs5tZOlvc9cprdcU6kDOVNpujf.jpg",
      backdropUrl: null,
      releaseDate: new Date("1954-09-01T00:00:00Z"),
      isActive: true,
    },
    {
      title: "Psicosi",
      slug: "psicosis",
      originalTitle: "Psycho (1960)",
      synopsis:
        "Després de fugir de Phoenix amb uns diners robats de la seva empresa, la Marion Crane es refugia durant una nit plujosa a l'apartat Motel Bates, regentat per l'inquietant i reservat Norman Bates.",
      durationMinutes: 109,
      genre: "Terror / Suspens Clàssic",
      rating: "+16",
      director: "Alfred Hitchcock",
      cast: "Anthony Perkins, Janet Leigh, Vera Miles, John Gavin",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/yz4QVqPx3h1hD1DfqqQkCq3rmxW.jpg",
      backdropUrl: null,
      releaseDate: new Date("1960-09-08T00:00:00Z"),
      isActive: true,
    },
    {
      title: "La soga",
      slug: "la-soga",
      originalTitle: "Rope (1948)",
      synopsis:
        "Dos joves brillants estrangulen un company d'universitat com a exercici intel·lectual de superioritat i amaguen el cos en un bagul al mig del saló, just abans de rebre en un sopar els pares i el seu antic professor.",
      durationMinutes: 80,
      genre: "Drama / Thriller en pla seqüència",
      rating: "+12",
      director: "Alfred Hitchcock",
      cast: "James Stewart, John Dall, Farley Granger, Joan Chandler",
      posterUrl: "https://upload.wikimedia.org/wikipedia/en/8/8e/Rope2.jpg",
      backdropUrl: null,
      releaseDate: new Date("1948-08-28T00:00:00Z"),
      isActive: true,
    },
  ];

  const movies: Record<
    string,
    { id: string; durationMinutes: number; title: string }
  > = {};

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

  console.log(
    `✓ ${moviesData.length} clàssics d'Alfred Hitchcock a la cartellera.`
  );
  return movies;
}

async function seedProducts() {
  const productsData = [
    {
      name: "Bossa única crispetes",
      slug: "bolsa-unica-palomitas",
      category: ProductCategory.POPCORN,
      description:
        "Bossa individual de crispetes acabades de fer al punt de sal.",
      priceCents: 200, // 2,00 €
      stock: 50,
      isAvailable: true,
      sortOrder: 1,
    },
    {
      name: "Bossa llaminadures",
      slug: "bolsa-chuches",
      category: ProductCategory.CANDY,
      description: "Assortiment individual de llaminadures variades.",
      priceCents: 200, // 2,00 €
      stock: 40,
      isAvailable: true,
      sortOrder: 2,
    },
    {
      name: "Snack petit",
      slug: "snack-pequeno",
      category: ProductCategory.SNACK,
      description: "Bossa individual de patates o snack salat format petit.",
      priceCents: 100, // 1,00 €
      stock: 45,
      isAvailable: true,
      sortOrder: 3,
    },
    {
      name: "Ampolla d'aigua",
      slug: "botella-de-agua",
      category: ProductCategory.DRINK,
      description: "Ampolla d'aigua mineral natural freda (500 ml).",
      priceCents: 200, // 2,00 €
      stock: 60,
      isAvailable: true,
      sortOrder: 4,
    },
    {
      name: "Refresc (Cola / Llimona / Taronja)",
      slug: "refresco",
      category: ProductCategory.DRINK,
      description: "Refresc individual fred a escollir en recollir a la barra.",
      priceCents: 250, // 2,50 €
      stock: 55,
      isAvailable: true,
      sortOrder: 5,
    },
    {
      name: "Cervesa",
      slug: "cerveza",
      category: ProductCategory.DRINK,
      description: "Cervesa freda individual (33 cl).",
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

  console.log(`✓ ${productsData.length} productes reals de bar configurats.`);
}

async function seedSessions(
  movies: Record<string, { id: string; durationMinutes: number; title: string }>
) {
  const existingSessions = await prisma.session.count();
  if (existingSessions > 0) {
    console.log(
      `• Ja existeixen ${existingSessions} sessions; s'omet la duplicació.`
    );
    return;
  }

  const { thisWeekStart } = getCinemaWeekBounds(new Date());

  const schedulePlan: Array<{
    dayOffset: number; // 0..6 Aquesta setmana (Dv..Dj), 7..13 Setmana vinent
    hour: number;
    minute: number;
    movieSlug: string;
    tariffType: TariffType;
    sessionKind: SessionKind;
    format: string;
    notes?: string;
  }> = [
    // === AQUESTA SETMANA (Vertigen + La finestra indiscreta + Psicosi) ===
    {
      dayOffset: 0, // Divendres
      hour: 17,
      minute: 30,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Català (Subt.)",
    },
    {
      dayOffset: 0,
      hour: 20,
      minute: 0,
      movieSlug: "vertigo-de-entre-los-muertos",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Anglès)",
    },
    {
      dayOffset: 0,
      hour: 22,
      minute: 45,
      movieSlug: "psicosis",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.LATE_NIGHT,
      format: "2D VOSE (Anglès)",
      notes: "Sessió golfa de divendres",
    },
    {
      dayOffset: 1, // Dissabte
      hour: 12,
      minute: 0,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.MATINEE,
      format: "2D Castellà",
      notes: "Matinal clàssic de dissabte",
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
      format: "2D Castellà",
    },
    {
      dayOffset: 1,
      hour: 22,
      minute: 45,
      movieSlug: "psicosis",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.LATE_NIGHT,
      format: "2D VOSE (Anglès)",
      notes: "Sessió golfa de dissabte",
    },
    {
      dayOffset: 2, // Diumenge
      hour: 17,
      minute: 30,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Anglès)",
    },
    {
      dayOffset: 2,
      hour: 20,
      minute: 0,
      movieSlug: "vertigo-de-entre-los-muertos",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Castellà",
    },
    {
      dayOffset: 3, // Dilluns (Dia de l'Espectador)
      hour: 18,
      minute: 0,
      movieSlug: "la-ventana-indiscreta",
      tariffType: TariffType.SPECTATOR_DAY,
      sessionKind: SessionKind.REGULAR,
      format: "2D Català (Subt.)",
      notes: "Dia de l'Espectador",
    },
    {
      dayOffset: 3,
      hour: 20,
      minute: 30,
      movieSlug: "psicosis",
      tariffType: TariffType.SPECTATOR_DAY,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Anglès)",
      notes: "Dia de l'Espectador",
    },
    {
      dayOffset: 5, // Dimecres (Sessió Especial 10 €)
      hour: 19,
      minute: 30,
      movieSlug: "vertigo-de-entre-los-muertos",
      tariffType: TariffType.SPECIAL,
      sessionKind: SessionKind.EXTRAORDINARY,
      format: "2D VOSE + Col·loqui",
      notes: "Sessió especial Hitchcock restaurada en 4K amb col·loqui",
    },

    // === SETMANA VINENT (La soga + Psicosi) ===
    {
      dayOffset: 7, // Divendres següent
      hour: 18,
      minute: 0,
      movieSlug: "la-soga",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Català (Subt.)",
    },
    {
      dayOffset: 7,
      hour: 20,
      minute: 30,
      movieSlug: "psicosis",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Anglès)",
    },
    {
      dayOffset: 8, // Dissabte següent
      hour: 18,
      minute: 0,
      movieSlug: "la-soga",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D Castellà",
    },
    {
      dayOffset: 8,
      hour: 20,
      minute: 30,
      movieSlug: "psicosis",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Anglès)",
    },
    {
      dayOffset: 9, // Diumenge següent
      hour: 19,
      minute: 0,
      movieSlug: "la-soga",
      tariffType: TariffType.GENERAL,
      sessionKind: SessionKind.REGULAR,
      format: "2D VOSE (Anglès)",
    },
    {
      dayOffset: 10, // Dilluns següent
      hour: 19,
      minute: 30,
      movieSlug: "la-soga",
      tariffType: TariffType.SPECTATOR_DAY,
      sessionKind: SessionKind.REGULAR,
      format: "2D Català (Subt.)",
      notes: "Dia de l'Espectador",
    },
  ];

  const createdSessions: Array<{ id: string; priceCents: number }> = [];

  for (const item of schedulePlan) {
    const movie = movies[item.movieSlug];
    if (!movie) {
      throw new Error(`Movie slug not found in seed: ${item.movieSlug}`);
    }

    const startsAt = addDaysAtTime(
      thisWeekStart,
      item.dayOffset,
      item.hour,
      item.minute
    );
    const endsAt = new Date(
      startsAt.getTime() + movie.durationMinutes * 60_000
    );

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

  console.log(
    `✓ ${createdSessions.length} sessions programades (aquesta setmana + setmana vinent).`
  );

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
      name: "Venda a Taquilla",
      email: "taquilla@cinealhambra.com",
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
            paymentMethod:
              demo.channel === PaymentChannel.BOX_OFFICE
                ? PaymentMethod.BOX_OFFICE
                : PaymentMethod.CARD,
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

  console.log("✓ 2 reserves demo creades (ALH-DEMO-0001 i ALH-TAQ-0002).");
}

async function main() {
  console.log("🎬 Inicialitzant base de dades Cine Alhambra (La Garriga)...");
  await seedSettings();
  await seedSeats();
  const movies = await seedMovies();
  await seedProducts();
  await seedSessions(movies);
  console.log("✅ Seed completat correctament.");
}

main()
  .catch((error) => {
    console.error("❌ Error a prisma/seed.ts:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
