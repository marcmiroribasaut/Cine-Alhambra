import { NextRequest, NextResponse } from "next/server";
import {
  BookingItemType,
  BookingStatus,
  PaymentChannel,
  PaymentMethod,
  Prisma,
} from "@prisma/client";
import { isAdminAuthenticated, requireAdminApi } from "@/lib/admin-auth";
import {
  generateBookingCode,
  purgeExpiredLocks,
  withSqliteRetry,
} from "@/lib/cinema-service";
import { processBookingPayment } from "@/lib/payment";
import { prisma } from "@/lib/prisma";

class BookingError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface RequestedProductInput {
  productId: string;
  quantity: number;
}

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const sessionId = request.nextUrl.searchParams.get("sessionId")?.trim() ?? "";

    const where: Prisma.BookingWhereInput = {};
    if (sessionId) {
      where.sessionId = sessionId;
    }
    if (q) {
      where.OR = [
        { bookingCode: { contains: q } },
        { customerName: { contains: q } },
        { customerEmail: { contains: q } },
      ];
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        session: {
          include: {
            movie: { select: { title: true, slug: true } },
          },
        },
        items: {
          include: {
            seat: { select: { code: true, type: true, zone: true } },
            product: { select: { name: true } },
          },
          orderBy: { itemType: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    });

    return NextResponse.json({ bookings });
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las reservas." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sessionId = String(body.sessionId ?? "").trim();
    const lockToken = String(body.lockToken ?? "").trim();
    const paymentChannel: PaymentChannel =
      body.paymentChannel === "BOX_OFFICE" ? "BOX_OFFICE" : "ONLINE";

    if (paymentChannel === "BOX_OFFICE") {
      const isAdmin = await isAdminAuthenticated();
      if (!isAdmin) {
        return NextResponse.json(
          { error: "Només l'administrador pot emetre vendes a taquilla." },
          { status: 401 }
        );
      }
    }

    let paymentMethod: PaymentMethod;
    if (paymentChannel === "BOX_OFFICE") {
      paymentMethod = PaymentMethod.BOX_OFFICE;
    } else if (body.paymentMethod === undefined || body.paymentMethod === "CARD") {
      paymentMethod = PaymentMethod.CARD;
    } else if (body.paymentMethod === "BIZUM") {
      paymentMethod = PaymentMethod.BIZUM;
    } else {
      return NextResponse.json(
        { error: "Mètode de pagament no vàlid (CARD o BIZUM)." },
        { status: 400 }
      );
    }

    const customerName =
      String(body.customerName ?? "").trim() ||
      (paymentChannel === "BOX_OFFICE" ? "Venta en Taquilla" : "");
    const customerEmail =
      String(body.customerEmail ?? "").trim() ||
      (paymentChannel === "BOX_OFFICE" ? "taquilla@cinealhambra.local" : "");
    const customerPhone = body.customerPhone
      ? String(body.customerPhone).trim()
      : null;

    const seatIds: string[] = Array.isArray(body.seatIds)
      ? Array.from(
          new Set(
            (body.seatIds as unknown[])
              .map((id) => String(id).trim())
              .filter(Boolean)
          )
        )
      : [];

    if (!sessionId || seatIds.length === 0) {
      return NextResponse.json(
        { error: "Has de seleccionar una sessió i com a mínim una localitat." },
        { status: 400 }
      );
    }

    if (paymentChannel === "ONLINE") {
      if (!lockToken) {
        return NextResponse.json(
          { error: "Falta el token de reserva temporal (lockToken)." },
          { status: 400 }
        );
      }
      if (!customerName || !customerEmail || !customerEmail.includes("@")) {
        return NextResponse.json(
          { error: "Introdueix un nom i correu electrònic vàlids." },
          { status: 400 }
        );
      }
    }

    const rawProducts: RequestedProductInput[] = Array.isArray(body.products)
      ? body.products
      : [];
    const productQuantities = new Map<string, number>();

    for (const item of rawProducts) {
      const productId = String(item?.productId ?? "").trim();
      const qty = Math.floor(Number(item?.quantity ?? 0));
      if (!productId || !Number.isFinite(qty) || qty <= 0) continue;
      if (qty > 20) {
        return NextResponse.json(
          { error: "Cantidad máxima por artículo de bar: 20 unidades." },
          { status: 400 }
        );
      }
      productQuantities.set(productId, (productQuantities.get(productId) ?? 0) + qty);
    }

    const now = new Date();

    const createBookingTx = () =>
      withSqliteRetry(() =>
        prisma.$transaction(
          async (tx) => {
            const session = await tx.session.findUnique({
              where: { id: sessionId },
              include: { movie: true },
            });

          if (!session) {
            throw new BookingError("La sessió seleccionada no existeix.", 404);
          }

          if (!session.isActive) {
            throw new BookingError(
              "La sessió seleccionada no està activa.",
              409
            );
          }

          if (session.startsAt <= now) {
            throw new BookingError(
              "Aquesta sessió ja ha començat i no admet noves reserves.",
              409
            );
          }

      // Purgar bloqueos expirados
      await purgeExpiredLocks(tx, sessionId);

      // Cargar butacas reales
      const seats = await tx.seat.findMany({
        where: { id: { in: seatIds } },
        orderBy: { sortOrder: "asc" },
      });
      if (seats.length !== seatIds.length) {
        throw new BookingError("Alguna localitat no existeix al plànol de la sala.", 400);
      }

      // Comprobar que no estén vendidas
      const existingTickets = await tx.bookingItem.findMany({
        where: {
          sessionId,
          seatId: { in: seatIds },
          booking: { status: BookingStatus.CONFIRMED },
        },
        include: { seat: { select: { code: true } } },
      });
      if (existingTickets.length > 0) {
        const codes = existingTickets.map((t) => t.seat?.code ?? t.label).join(", ");
        throw new BookingError(
          `Les localitats ${codes} ja han estat venudes.`,
          409
        );
      }

      if (paymentChannel === "ONLINE") {
        // Exigir SeatLock vigente propiedad de este lockToken
        const activeUserLocks = await tx.seatLock.findMany({
          where: {
            sessionId,
            seatId: { in: seatIds },
            lockToken,
            expiresAt: { gt: now },
          },
        });

        if (activeUserLocks.length !== seatIds.length) {
          throw new BookingError(
            "El teu bloqueig temporal de 5 minuts ha caducat o ja no cobreix totes les butaques seleccionades.",
            409
          );
        }
      } else {
        // Taquilla: verificar que un comprador online no tenga bloqueada alguna butaca ahora mismo
        const activeOnlineLocks = await tx.seatLock.findMany({
          where: {
            sessionId,
            seatId: { in: seatIds },
            expiresAt: { gt: now },
          },
          include: { seat: { select: { code: true } } },
        });
        if (activeOnlineLocks.length > 0) {
          const codes = activeOnlineLocks.map((l) => l.seat.code).join(", ");
          throw new BookingError(
            `Localitats ${codes} bloquejades temporalment per una compra web en curs.`,
            409
          );
        }
      }

      // Validar y descontar stock del bar de forma atómica
      const productEntries: Array<{
        productId: string;
        name: string;
        quantity: number;
        unitPriceCents: number;
        totalPriceCents: number;
      }> = [];

      for (const [productId, quantity] of productQuantities.entries()) {
        const product = await tx.product.findUnique({ where: { id: productId } });
        if (!product || !product.isAvailable) {
          throw new BookingError("Producto del bar no disponible.", 400);
        }

        const updated = await tx.product.updateMany({
          where: {
            id: productId,
            isAvailable: true,
            stock: { gte: quantity },
          },
          data: { stock: { decrement: quantity } },
        });

        if (updated.count === 0) {
          throw new BookingError(
            `Stock insuficiente para "${product.name}" (disponibles: ${product.stock}).`,
            409
          );
        }

        productEntries.push({
          productId: product.id,
          name: product.name,
          quantity,
          unitPriceCents: product.priceCents,
          totalPriceCents: product.priceCents * quantity,
        });
      }

      const ticketsSubtotalCents = seats.length * session.priceCents;
      const barSubtotalCents = productEntries.reduce(
        (sum, p) => sum + p.totalPriceCents,
        0
      );
      const totalCents = ticketsSubtotalCents + barSubtotalCents;

      const paymentResult = await processBookingPayment({
        amountCents: totalCents,
        method: paymentMethod,
        customerEmail,
        sessionId: session.id,
      });

      if (!paymentResult.approved) {
        throw new BookingError(
          paymentResult.errorMessage ?? "No s'ha pogut processar el pagament.",
          402
        );
      }

      const bookingCode = generateBookingCode();

      const created = await tx.booking.create({
        data: {
          bookingCode,
          sessionId: session.id,
          customerName,
          customerEmail,
          customerPhone,
          status: BookingStatus.CONFIRMED,
          paymentChannel,
          paymentMethod,
          checkedInAt: paymentChannel === "BOX_OFFICE" ? now : null,
          ticketsSubtotalCents,
          barSubtotalCents,
          totalCents,
          items: {
            create: [
              ...seats.map((seat) => ({
                sessionId: session.id,
                itemType: BookingItemType.TICKET,
                seatId: seat.id,
                label:
                  seat.type === "PMR"
                    ? `Espacio PMR ${seat.code}`
                    : `Butaca ${seat.code}`,
                quantity: 1,
                unitPriceCents: session.priceCents,
                totalPriceCents: session.priceCents,
              })),
              ...productEntries.map((p) => ({
                sessionId: session.id,
                itemType: BookingItemType.PRODUCT,
                productId: p.productId,
                label: p.name,
                quantity: p.quantity,
                unitPriceCents: p.unitPriceCents,
                totalPriceCents: p.totalPriceCents,
              })),
            ],
          },
        },
        include: {
          session: { include: { movie: true } },
          items: {
            include: {
              seat: true,
              product: true,
            },
          },
        },
      });

      // Eliminar los SeatLock consumidos
      if (lockToken) {
        await tx.seatLock.deleteMany({
          where: {
            sessionId: session.id,
            seatId: { in: seatIds },
            lockToken,
          },
        });
      }

      return created;
          },
          { maxWait: 10000, timeout: 10000 }
        )
      );

    let booking;
    const MAX_CODE_RETRIES = 3;
    for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
      try {
        booking = await createBookingTx();
        break;
      } catch (txError) {
        const isBookingCodeCollision =
          txError instanceof Prisma.PrismaClientKnownRequestError &&
          txError.code === "P2002" &&
          Array.isArray(txError.meta?.target) &&
          txError.meta.target.includes("bookingCode");

        if (!isBookingCodeCollision) {
          throw txError;
        }
        if (attempt === MAX_CODE_RETRIES - 1) {
          return NextResponse.json(
            {
              error:
                "No s'ha pogut generar un codi de reserva únic. Torna-ho a provar.",
            },
            { status: 503 }
          );
        }
      }
    }

    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    if (error instanceof BookingError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "Conflicte de concurrència en confirmar les localitats. Torna-ho a provar.",
        },
        { status: 409 }
      );
    }
    console.error("POST /api/bookings error:", error);
    return NextResponse.json(
      { error: "Error inesperat en processar la reserva." },
      { status: 500 }
    );
  }
}
