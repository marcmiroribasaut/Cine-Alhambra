import { NextRequest, NextResponse } from "next/server";
import { SessionKind, TariffType } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-auth";
import { getSessionSeatMap } from "@/lib/cinema-service";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lockToken =
      request.nextUrl.searchParams.get("lockToken") ??
      request.headers.get("x-lock-token");

    const data = await getSessionSeatMap(id, lockToken);
    if (!data) {
      return NextResponse.json(
        { error: "Sessió no trobada." },
        { status: 404 }
      );
    }

    const products = await prisma.product.findMany({
      where: { isAvailable: true },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json({
      session: {
        ...data.session,
        startsAt: data.session.startsAt.toISOString(),
        endsAt: data.session.endsAt.toISOString(),
      },
      seats: data.seats,
      myLockExpiresAt: data.myLockExpiresAt,
      lockDurationSeconds: data.lockDurationSeconds,
      stats: data.stats,
      products,
    });
  } catch (error) {
    console.error("GET /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut carregar el mapa de la sessió." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const { id } = await context.params;
    const body = await request.json();

    const updateData: {
      tariffType?: TariffType;
      priceCents?: number;
      sessionKind?: SessionKind;
      format?: string;
      isActive?: boolean;
      notes?: string | null;
    } = {};

    if (
      body.tariffType === "GENERAL" ||
      body.tariffType === "SPECTATOR_DAY" ||
      body.tariffType === "SPECIAL"
    ) {
      updateData.tariffType = body.tariffType;
    }
    if (typeof body.priceCents === "number" && body.priceCents > 0) {
      updateData.priceCents = Math.round(body.priceCents);
    }
    if (
      body.sessionKind === "REGULAR" ||
      body.sessionKind === "EXTRAORDINARY" ||
      body.sessionKind === "MATINEE" ||
      body.sessionKind === "LATE_NIGHT"
    ) {
      updateData.sessionKind = body.sessionKind;
    }
    if (typeof body.format === "string" && body.format.trim()) {
      updateData.format = body.format.trim();
    }
    if (typeof body.isActive === "boolean") {
      updateData.isActive = body.isActive;
    }
    if (body.notes !== undefined) {
      updateData.notes = body.notes ? String(body.notes).trim() : null;
    }

    const session = await prisma.session.update({
      where: { id },
      data: updateData,
      include: { movie: true },
    });

    return NextResponse.json({ session });
  } catch (error) {
    console.error("PATCH /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut actualitzar la sessió." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const { id } = await context.params;
    const bookingsCount = await prisma.booking.count({
      where: { sessionId: id },
    });

    if (bookingsCount > 0) {
      const updated = await prisma.session.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        archived: true,
        session: updated,
        message: "La sessió té reserves associades i s'ha desactivat.",
      });
    }

    await prisma.session.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut eliminar la sessió." },
      { status: 500 }
    );
  }
}
