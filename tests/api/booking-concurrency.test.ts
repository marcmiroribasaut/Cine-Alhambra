import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { POST as locksPost } from "@/app/api/locks/route";
import { POST as bookingsPost } from "@/app/api/bookings/route";
import { PATCH as bookingPatch } from "@/app/api/bookings/[code]/route";

function jsonRequest(url: string, method: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Integración taquilla, concurrencia y stock (SQLite test.db)", () => {
  let futureSessionId = "";
  let todaySessionId = "";
  let seats: Array<{ id: string; code: string }> = [];

  beforeAll(async () => {
    const movie = await prisma.movie.findFirstOrThrow();

    // Creamos una sesión futura (para bloqueos/reservas) y una sesión de hoy (para check-in)
    const now = new Date();
    const todayStart = new Date(now.getTime() + 60 * 60_000);
    // Si +1h cae en el día siguiente cerca de medianoche, retrocedemos dentro del mismo día
    if (todayStart.getDate() !== now.getDate()) {
      todayStart.setTime(now.getTime() + 5 * 60_000);
    }
    const futureStart = new Date(now.getTime() + 48 * 60 * 60_000);

    const [todaySession, futureSession] = await Promise.all([
      prisma.session.create({
        data: {
          movieId: movie.id,
          startsAt: todayStart,
          endsAt: new Date(todayStart.getTime() + movie.durationMinutes * 60_000),
          tariffType: "GENERAL",
          priceCents: 800,
          sessionKind: "REGULAR",
          format: "2D Català (Subt.)",
          isActive: true,
        },
      }),
      prisma.session.create({
        data: {
          movieId: movie.id,
          startsAt: futureStart,
          endsAt: new Date(futureStart.getTime() + movie.durationMinutes * 60_000),
          tariffType: "GENERAL",
          priceCents: 800,
          sessionKind: "REGULAR",
          format: "2D VOSE (Anglès)",
          isActive: true,
        },
      }),
    ]);

    todaySessionId = todaySession.id;
    futureSessionId = futureSession.id;

    seats = await prisma.seat.findMany({
      orderBy: { sortOrder: "asc" },
      take: 20,
      select: { id: true, code: true },
    });
  });

  it("a) Concurrencia de bloqueos: 20 peticiones simultáneas para la misma butaca -> 1 devuelve 201 y 19 devuelven 409", async () => {
    const targetSeat = seats[0]!;
    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        locksPost(
          jsonRequest("http://localhost/api/locks", "POST", {
            sessionId: futureSessionId,
            seatIds: [targetSeat.id],
            lockToken: `concurrent-token-${i}`,
          })
        )
      )
    );

    const statuses = responses.map((r) => r.status);
    const createdCount = statuses.filter((s) => s === 201).length;
    const conflictCount = statuses.filter((s) => s === 409).length;

    expect(createdCount).toBe(1);
    expect(conflictCount).toBe(19);
  });

  it("b) POST /api/bookings online sin bloqueo vigente devuelve 409", async () => {
    const targetSeat = seats[1]!;
    const res = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: "non-existent-lock-token",
        seatIds: [targetSeat.id],
        customerName: "Espectador Sense Bloqueig",
        customerEmail: "sense@example.com",
        paymentChannel: "ONLINE",
        products: [],
      })
    );

    expect(res.status).toBe(409);
  });

  it("c) Stock del bar: con stock 5, compras simultáneas > 5 no dejan stock negativo y sobrantes devuelven 409", async () => {
    const barProduct = await prisma.product.create({
      data: {
        name: "Test Crispetes Concurrència",
        slug: `test-crispetes-${Date.now()}`,
        category: "POPCORN",
        description: "Producte de prova per concurrència",
        priceCents: 200,
        stock: 5,
        isAvailable: true,
        sortOrder: 99,
      },
    });

    // Bloqueamos 4 butacas distintas para 4 usuarios distintos
    const lockTokens = ["bar-u0", "bar-u1", "bar-u2", "bar-u3"];
    for (let i = 0; i < 4; i++) {
      const seat = seats[2 + i]!;
      const lockRes = await locksPost(
        jsonRequest("http://localhost/api/locks", "POST", {
          sessionId: futureSessionId,
          seatIds: [seat.id],
          lockToken: lockTokens[i],
        })
      );
      expect(lockRes.status).toBe(201);
    }

    // Lanzamos 4 compras simultáneas de 2 unidades cada una (8 unidades totales sobre stock 5)
    const bookingResponses = await Promise.all(
      lockTokens.map((token, i) =>
        bookingsPost(
          jsonRequest("http://localhost/api/bookings", "POST", {
            sessionId: futureSessionId,
            lockToken: token,
            seatIds: [seats[2 + i]!.id],
            customerName: `Comprador Bar ${i}`,
            customerEmail: `bar${i}@example.com`,
            paymentChannel: "ONLINE",
            products: [{ productId: barProduct.id, quantity: 2 }],
          })
        )
      )
    );

    const statuses = bookingResponses.map((r) => r.status);
    const okCount = statuses.filter((s) => s === 201).length;
    const conflictCount = statuses.filter((s) => s === 409).length;

    expect(okCount).toBe(2);
    expect(conflictCount).toBe(2);

    const updatedProduct = await prisma.product.findUniqueOrThrow({
      where: { id: barProduct.id },
    });
    expect(updatedProduct.stock).toBeGreaterThanOrEqual(0);
    expect(updatedProduct.stock).toBe(1);
  });

  it("d) Check-in doble del mismo código: el primero 200 y el segundo 409", async () => {
    const targetSeat = seats[6]!;
    const token = "checkin-token-1";

    const lockRes = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: todaySessionId,
        seatIds: [targetSeat.id],
        lockToken: token,
      })
    );
    expect(lockRes.status).toBe(201);

    const createRes = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: todaySessionId,
        lockToken: token,
        seatIds: [targetSeat.id],
        customerName: "Client Check-in",
        customerEmail: "checkin@example.com",
        paymentChannel: "ONLINE",
        products: [],
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      booking: { bookingCode: string };
    };
    const bookingCode = createdJson.booking.bookingCode;

    globalThis.__vitestIsAdmin = true;
    try {
      const firstCheck = await bookingPatch(
        jsonRequest(`http://localhost/api/bookings/${bookingCode}`, "PATCH", {
          action: "CHECK_IN",
        }),
        { params: Promise.resolve({ code: bookingCode }) }
      );
      expect(firstCheck.status).toBe(200);

      const secondCheck = await bookingPatch(
        jsonRequest(`http://localhost/api/bookings/${bookingCode}`, "PATCH", {
          action: "CHECK_IN",
        }),
        { params: Promise.resolve({ code: bookingCode }) }
      );
      expect(secondCheck.status).toBe(409);
    } finally {
      globalThis.__vitestIsAdmin = false;
    }
  });

  it("e) Cancelar una reserva libera la butaca y se puede volver a reservar", async () => {
    const targetSeat = seats[7]!;
    const token1 = "cancel-token-1";

    const lock1 = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: futureSessionId,
        seatIds: [targetSeat.id],
        lockToken: token1,
      })
    );
    expect(lock1.status).toBe(201);

    const book1 = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: token1,
        seatIds: [targetSeat.id],
        customerName: "Client Cancel",
        customerEmail: "cancel@example.com",
        paymentChannel: "ONLINE",
        products: [],
      })
    );
    expect(book1.status).toBe(201);
    const { booking } = (await book1.json()) as {
      booking: { bookingCode: string };
    };

    globalThis.__vitestIsAdmin = true;
    try {
      const cancelRes = await bookingPatch(
        jsonRequest(
          `http://localhost/api/bookings/${booking.bookingCode}`,
          "PATCH",
          { action: "CANCEL" }
        ),
        { params: Promise.resolve({ code: booking.bookingCode }) }
      );
      expect(cancelRes.status).toBe(200);
    } finally {
      globalThis.__vitestIsAdmin = false;
    }

    const token2 = "cancel-token-2";
    const lock2 = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: futureSessionId,
        seatIds: [targetSeat.id],
        lockToken: token2,
      })
    );
    expect(lock2.status).toBe(201);

    const book2 = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: token2,
        seatIds: [targetSeat.id],
        customerName: "Segon Client",
        customerEmail: "segon@example.com",
        paymentChannel: "ONLINE",
        products: [],
      })
    );
    expect(book2.status).toBe(201);
  });

  it("f) Un bloqueo caducado no impide que otro usuario reserve esa butaca", async () => {
    const targetSeat = seats[8]!;

    await prisma.seatLock.create({
      data: {
        sessionId: futureSessionId,
        seatId: targetSeat.id,
        lockToken: "expired-token",
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const newLockRes = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: futureSessionId,
        seatIds: [targetSeat.id],
        lockToken: "fresh-user-token",
      })
    );
    expect(newLockRes.status).toBe(201);

    const bookRes = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: "fresh-user-token",
        seatIds: [targetSeat.id],
        customerName: "Usuari Posterior",
        customerEmail: "posterior@example.com",
        paymentChannel: "ONLINE",
        products: [],
      })
    );
    expect(bookRes.status).toBe(201);
  });

  it("g) Rechaza con 409 bloqueos y reservas para sesiones que ya han empezado", async () => {
    const movie = await prisma.movie.findFirstOrThrow();
    const pastStart = new Date(Date.now() - 30 * 60_000);
    const pastSession = await prisma.session.create({
      data: {
        movieId: movie.id,
        startsAt: pastStart,
        endsAt: new Date(pastStart.getTime() + movie.durationMinutes * 60_000),
        tariffType: "GENERAL",
        priceCents: 800,
        sessionKind: "REGULAR",
        format: "2D Català (Subt.)",
        isActive: true,
      },
    });

    const seat = seats[9]!;
    const lockRes = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: pastSession.id,
        seatIds: [seat.id],
        lockToken: "past-session-token",
      })
    );
    expect(lockRes.status).toBe(409);

    const bookRes = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: pastSession.id,
        lockToken: "past-session-token",
        seatIds: [seat.id],
        customerName: "Tard",
        customerEmail: "tard@example.com",
        paymentChannel: "ONLINE",
        products: [],
      })
    );
    expect(bookRes.status).toBe(409);
  });

  it("h) Rechaza con 409 el check-in de una entrada cuya sesión no es de hoy", async () => {
    const seat = seats[10]!;
    const token = "future-checkin-token";

    const lockRes = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: futureSessionId,
        seatIds: [seat.id],
        lockToken: token,
      })
    );
    expect(lockRes.status).toBe(201);

    const bookRes = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: token,
        seatIds: [seat.id],
        customerName: "Sessió Futura",
        customerEmail: "futura@example.com",
        paymentChannel: "ONLINE",
        products: [],
      })
    );
    expect(bookRes.status).toBe(201);
    const { booking } = (await bookRes.json()) as {
      booking: { bookingCode: string };
    };

    globalThis.__vitestIsAdmin = true;
    try {
      const checkRes = await bookingPatch(
        jsonRequest(`http://localhost/api/bookings/${booking.bookingCode}`, "PATCH", {
          action: "CHECK_IN",
        }),
        { params: Promise.resolve({ code: booking.bookingCode }) }
      );
      expect(checkRes.status).toBe(409);
    } finally {
      globalThis.__vitestIsAdmin = false;
    }
  });
});
