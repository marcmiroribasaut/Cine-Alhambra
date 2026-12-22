import { NextRequest, NextResponse } from "next/server";
import { BookingItemType, BookingStatus } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-auth";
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
        { error: "Localizador no encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json({ booking });
  } catch (error) {
    console.error("GET /api/bookings/[code] error:", error);
    return NextResponse.json(
      { error: "No se pudo consultar la reserva." },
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
        { error: "Acción no válida (usa CHECK_IN o CANCEL)." },
        { status: 400 }
      );
    }

    const booking = await prisma.booking.findUnique({
      where: { bookingCode: code.toUpperCase() },
      include: { items: true },
    });

    if (!booking) {
      return NextResponse.json(
        { error: "Localizador no encontrado." },
        { status: 404 }
      );
    }

    if (action === "CHECK_IN") {
      if (booking.status === BookingStatus.CANCELLED) {
        return NextResponse.json(
          { error: "Esta entrada fue cancelada y no permite el acceso." },
          { status: 409 }
        );
      }
      if (booking.checkedInAt) {
        return NextResponse.json(
          {
            error: "Esta entrada ya fue validada anteriormente en puerta.",
            booking,
          },
          { status: 409 }
        );
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: { checkedInAt: new Date() },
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
        { error: "La reserva ya estaba cancelada." },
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
              label: `${item.label} (Liberada)`,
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
      { error: "Error al actualizar la reserva." },
      { status: 500 }
    );
  }
}
