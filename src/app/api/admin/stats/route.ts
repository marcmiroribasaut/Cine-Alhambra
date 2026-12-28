import { NextResponse } from "next/server";
import { BookingItemType, BookingStatus } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-auth";
import { CINEMA_CAPACITY } from "@/lib/cinema-layout";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const [confirmedBookings, sessions, products, ticketItems, barItems] =
      await Promise.all([
        prisma.booking.findMany({
          where: { status: BookingStatus.CONFIRMED },
          select: {
            id: true,
            paymentChannel: true,
            checkedInAt: true,
            ticketsSubtotalCents: true,
            barSubtotalCents: true,
            totalCents: true,
            sessionId: true,
          },
        }),
        prisma.session.findMany({
          where: { isActive: true },
          include: {
            movie: { select: { title: true } },
            _count: {
              select: {
                bookingItems: {
                  where: {
                    itemType: BookingItemType.TICKET,
                    seatId: { not: null },
                    booking: { status: BookingStatus.CONFIRMED },
                  },
                },
              },
            },
          },
          orderBy: { startsAt: "asc" },
          take: 14,
        }),
        prisma.product.findMany({
          orderBy: { stock: "asc" },
        }),
        prisma.bookingItem.count({
          where: {
            itemType: BookingItemType.TICKET,
            seatId: { not: null },
            booking: { status: BookingStatus.CONFIRMED },
          },
        }),
        prisma.bookingItem.groupBy({
          by: ["label"],
          where: {
            itemType: BookingItemType.PRODUCT,
            booking: { status: BookingStatus.CONFIRMED },
          },
          _sum: { quantity: true, totalPriceCents: true },
          orderBy: { _sum: { quantity: "desc" } },
          take: 5,
        }),
      ]);

    const totalRevenueCents = confirmedBookings.reduce((s, b) => s + b.totalCents, 0);
    const ticketsRevenueCents = confirmedBookings.reduce(
      (s, b) => s + b.ticketsSubtotalCents,
      0
    );
    const barRevenueCents = confirmedBookings.reduce(
      (s, b) => s + b.barSubtotalCents,
      0
    );
    const onlineBookings = confirmedBookings.filter(
      (b) => b.paymentChannel === "ONLINE"
    ).length;
    const boxOfficeBookings = confirmedBookings.filter(
      (b) => b.paymentChannel === "BOX_OFFICE"
    ).length;
    const checkedInBookings = confirmedBookings.filter((b) => b.checkedInAt).length;

    const sessionOccupancy = sessions.map((s) => {
      const soldSeats = s._count.bookingItems;
      return {
        id: s.id,
        movieTitle: s.movie.title,
        startsAt: s.startsAt.toISOString(),
        tariffType: s.tariffType,
        sessionKind: s.sessionKind,
        format: s.format,
        soldSeats,
        capacity: CINEMA_CAPACITY,
        occupancyPct: Math.round((soldSeats / CINEMA_CAPACITY) * 100),
      };
    });

    const lowStockProducts = products.filter((p) => p.stock <= 15);

    return NextResponse.json({
      kpis: {
        totalBookings: confirmedBookings.length,
        totalTicketsSold: ticketItems,
        totalRevenueCents,
        ticketsRevenueCents,
        barRevenueCents,
        onlineBookings,
        boxOfficeBookings,
        checkedInBookings,
        cinemaCapacity: CINEMA_CAPACITY,
      },
      sessionOccupancy,
      topBarProducts: barItems.map((item) => ({
        name: item.label,
        quantity: item._sum.quantity ?? 0,
        revenueCents: item._sum.totalPriceCents ?? 0,
      })),
      lowStockProducts,
    });
  } catch (error) {
    console.error("GET /api/admin/stats error:", error);
    return NextResponse.json(
      { error: "Error en calcular les estadístiques." },
      { status: 500 }
    );
  }
}
