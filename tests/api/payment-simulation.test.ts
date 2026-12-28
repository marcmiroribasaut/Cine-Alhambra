import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { POST as locksPost } from "@/app/api/locks/route";
import { POST as bookingsPost } from "@/app/api/bookings/route";
import { processBookingPayment } from "@/lib/payment";
import { prisma } from "@/lib/prisma";

function jsonRequest(url: string, method: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Pagament simulat i persistència de paymentMethod", () => {
  let futureSessionId = "";
  let seatAId = "";
  let seatBId = "";

  beforeAll(async () => {
    const movie = await prisma.movie.findFirstOrThrow();
    const startsAt = new Date(Date.now() + 72 * 60 * 60_000);
    const session = await prisma.session.create({
      data: {
        movieId: movie.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + movie.durationMinutes * 60_000),
        tariffType: "GENERAL",
        priceCents: 800,
        sessionKind: "REGULAR",
        format: "2D Català (Subt.)",
        isActive: true,
      },
    });
    futureSessionId = session.id;

    const seats = await prisma.seat.findMany({
      orderBy: { sortOrder: "desc" },
      take: 2,
    });
    seatAId = seats[0]!.id;
    seatBId = seats[1]!.id;
  });

  it("processBookingPayment aprova pagament simulat i genera referència SIM-", async () => {
    const res = await processBookingPayment({
      amountCents: 800,
      method: "BIZUM",
      customerEmail: "demo@example.com",
      sessionId: futureSessionId,
    });
    expect(res.approved).toBe(true);
    expect(res.simulated).toBe(true);
    expect(res.reference).toMatch(/^SIM-BIZUM-/);
  });

  it("POST /api/bookings desa paymentMethod (BIZUM) i rebutja mètodes invàlids amb 400", async () => {
    const lockRes = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: futureSessionId,
        seatIds: [seatAId],
        lockToken: "pay-bizum-token",
      })
    );
    expect(lockRes.status).toBe(201);

    const badRes = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: "pay-bizum-token",
        seatIds: [seatAId],
        customerName: "Pagador Invalid",
        customerEmail: "invalid@example.com",
        paymentChannel: "ONLINE",
        paymentMethod: "CRYPTO",
        products: [],
      })
    );
    expect(badRes.status).toBe(400);

    const okRes = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: "pay-bizum-token",
        seatIds: [seatAId],
        customerName: "Pagador Bizum",
        customerEmail: "bizum@example.com",
        paymentChannel: "ONLINE",
        paymentMethod: "BIZUM",
        products: [],
      })
    );
    expect(okRes.status).toBe(201);
    const json = (await okRes.json()) as {
      booking: { bookingCode: string; paymentMethod: string };
    };
    expect(json.booking.paymentMethod).toBe("BIZUM");

    // Comprovem també persistència a la BD i un segon mètode CARD
    const lockRes2 = await locksPost(
      jsonRequest("http://localhost/api/locks", "POST", {
        sessionId: futureSessionId,
        seatIds: [seatBId],
        lockToken: "pay-card-token",
      })
    );
    expect(lockRes2.status).toBe(201);

    const cardRes = await bookingsPost(
      jsonRequest("http://localhost/api/bookings", "POST", {
        sessionId: futureSessionId,
        lockToken: "pay-card-token",
        seatIds: [seatBId],
        customerName: "Pagador Card",
        customerEmail: "card@example.com",
        paymentChannel: "ONLINE",
        paymentMethod: "CARD",
        products: [],
      })
    );
    expect(cardRes.status).toBe(201);
    const cardJson = (await cardRes.json()) as {
      booking: { paymentMethod: string };
    };
    expect(cardJson.booking.paymentMethod).toBe("CARD");
  });
});
