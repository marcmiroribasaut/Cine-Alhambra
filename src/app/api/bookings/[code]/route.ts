import { NextRequest, NextResponse } from "next/server";
import { BookingItemType, BookingStatus } from "@prisma/client";
import { isAdminAuthenticated, requireAdminApi } from "@/lib/admin-auth";
import { isSameCalendarDay } from "@/lib/cinema-service";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const booking = await prisma.booking.findUnique({
      where: { bookingCode: code.toUpperCase() },
      include: {
        session: {
          include: { movie: true },
        },
        items: {
          include: {
            seat: true,
            product: true,
          },
          orderBy: { itemType: "asc" },
        },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { error: "Localitzador no trobat." },
        { status: 404 }
      );
    }

    const isAdmin = await isAdminAuthenticated();
    if (isAdmin) {
      return NextResponse.json({ booking });
    }

    // Vista pública: no exposem dades personals del client (nom, email, telèfon)
    return NextResponse.json({
      booking: {
        id: booking.id,
        bookingCode: booking.bookingCode,
        sessionId: booking.sessionId,
        status: booking.status,
        paymentChannel: booking.paymentChannel,
        paymentMethod: booking.paymentMethod,
        checkedInAt: booking.checkedInAt,
        ticketsSubtotalCents: booking.ticketsSubtotalCents,
        barSubtotalCents: booking.barSubtotalCents,
        totalCents: booking.totalCents,
        createdAt: booking.createdAt,
        updatedAt: booking.updatedAt,
        session: booking.session,
        items: booking.items,
      },
    });
  } catch (error) {
    console.error("GET /api/bookings/[code] error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut consultar la reserva." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const { code } = await context.params;
    const body = await request.json();
    const action = String(body.action ?? "").trim();

    if (action !== "CHECK_IN" && action !== "CANCEL") {
      return NextResponse.json(
        { error: "Acció no vàlida (fes servir CHECK_IN o CANCEL)." },
        { status: 400 }
      );
    }

    const upperCode = code.toUpperCase();
    const booking = await prisma.booking.findUnique({
      where: { bookingCode: upperCode },
      include: {
        items: true,
        session: { select: { startsAt: true } },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { error: "Localitzador no trobat." },
        { status: 404 }
      );
    }

    if (action === "CHECK_IN") {
      if (booking.status === BookingStatus.CANCELLED) {
        return NextResponse.json(
          { error: "Aquesta entrada va ser anul·lada i no permet l'accés." },
          { status: 409 }
        );
      }

      if (!isSameCalendarDay(booking.session.startsAt, new Date())) {
        return NextResponse.json(
          {
            error:
              "Aquesta entrada correspon a una sessió d'un altre dia i no es pot validar avui.",
          },
          { status: 409 }
        );
      }

      const atomicCheckIn = await prisma.booking.updateMany({
        where: {
          id: booking.id,
          status: BookingStatus.CONFIRMED,
          checkedInAt: null,
        },
        data: { checkedInAt: new Date() },
      });

      if (atomicCheckIn.count === 0) {
        return NextResponse.json(
          {
            error: "Aquesta entrada ja va ser validada anteriorment a la porta.",
            booking,
          },
          { status: 409 }
        );
      }

      const updated = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: {
          session: { include: { movie: true } },
          items: { include: { seat: true, product: true } },
        },
      });

      return NextResponse.json({ booking: updated });
    }

    // CANCEL: liberar butacas y devolver stock del bar
    if (booking.status === BookingStatus.CANCELLED) {
      return NextResponse.json(
        { error: "La reserva ja estava anul·lada." },
        { status: 409 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of booking.items) {
        if (item.itemType === BookingItemType.TICKET && item.seatId) {
          await tx.bookingItem.update({
            where: { id: item.id },
            data: {
              seatId: null,
              label: `${item.label} (Alliberada)`,
            },
          });
        } else if (item.itemType === BookingItemType.PRODUCT && item.productId) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      return tx.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.CANCELLED },
        include: {
          session: { include: { movie: true } },
          items: { include: { seat: true, product: true } },
        },
      });
    });

    return NextResponse.json({ booking: updated });
  } catch (error) {
    console.error("PATCH /api/bookings/[code] error:", error);
    return NextResponse.json(
      { error: "Error en actualitzar la reserva." },
      { status: 500 }
    );
  }
}
