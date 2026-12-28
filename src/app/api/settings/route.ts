import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const settings = await prisma.cinemaSettings.upsert({
      where: { id: "default" },
      update: {},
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
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut carregar la configuració del cinema." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();

    const generalPriceCents = Math.round(Number(body.generalPriceCents ?? 0));
    const spectatorDayPriceCents = Math.round(
      Number(body.spectatorDayPriceCents ?? 0)
    );
    const specialPriceCents = Math.round(Number(body.specialPriceCents ?? 0));
    const spectatorDayOfWeek = Math.floor(Number(body.spectatorDayOfWeek ?? 1));

    if (
      generalPriceCents <= 0 ||
      spectatorDayPriceCents <= 0 ||
      specialPriceCents <= 0
    ) {
      return NextResponse.json(
        { error: "Tots els preus de tarifa han de ser superiors a 0 €." },
        { status: 400 }
      );
    }

    const applyToActiveSessions = Boolean(body.applyToActiveSessions);

    const settings = await prisma.$transaction(async (tx) => {
      const updated = await tx.cinemaSettings.upsert({
        where: { id: "default" },
        update: {
          ...(typeof body.cinemaName === "string" && body.cinemaName.trim()
            ? { cinemaName: body.cinemaName.trim() }
            : {}),
          ...(typeof body.cinemaLocation === "string" &&
          body.cinemaLocation.trim()
            ? { cinemaLocation: body.cinemaLocation.trim() }
            : {}),
          generalPriceCents,
          spectatorDayPriceCents,
          specialPriceCents,
          spectatorDayOfWeek: Math.min(6, Math.max(0, spectatorDayOfWeek)),
        },
        create: {
          id: "default",
          cinemaName:
            typeof body.cinemaName === "string" && body.cinemaName.trim()
              ? body.cinemaName.trim()
              : "Cine Alhambra",
          cinemaLocation:
            typeof body.cinemaLocation === "string" &&
            body.cinemaLocation.trim()
              ? body.cinemaLocation.trim()
              : "La Garriga",
          generalPriceCents,
          spectatorDayPriceCents,
          specialPriceCents,
          spectatorDayOfWeek: Math.min(6, Math.max(0, spectatorDayOfWeek)),
        },
      });

      if (applyToActiveSessions) {
        const now = new Date();
        await tx.session.updateMany({
          where: { isActive: true, startsAt: { gt: now }, tariffType: "GENERAL" },
          data: { priceCents: generalPriceCents },
        });
        await tx.session.updateMany({
          where: {
            isActive: true,
            startsAt: { gt: now },
            tariffType: "SPECTATOR_DAY",
          },
          data: { priceCents: spectatorDayPriceCents },
        });
        await tx.session.updateMany({
          where: { isActive: true, startsAt: { gt: now }, tariffType: "SPECIAL" },
          data: { priceCents: specialPriceCents },
        });
      }

      return updated;
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { error: "No s'han pogut desar els preus." },
      { status: 500 }
    );
  }
}
