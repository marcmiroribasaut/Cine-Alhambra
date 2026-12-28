import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const { id } = await context.params;
    const body = await request.json();

    const data: {
      isActive?: boolean;
      title?: string;
      originalTitle?: string | null;
      synopsis?: string;
      durationMinutes?: number;
      genre?: string;
      rating?: string;
      director?: string;
      cast?: string;
      posterUrl?: string;
    } = {};

    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (typeof body.title === "string" && body.title.trim()) {
      data.title = body.title.trim();
    }
    if (body.originalTitle !== undefined) {
      data.originalTitle = body.originalTitle
        ? String(body.originalTitle).trim()
        : null;
    }
    if (typeof body.synopsis === "string" && body.synopsis.trim()) {
      data.synopsis = body.synopsis.trim();
    }
    if (typeof body.durationMinutes === "number" && body.durationMinutes >= 30) {
      data.durationMinutes = Math.floor(body.durationMinutes);
    }
    if (typeof body.genre === "string" && body.genre.trim()) {
      data.genre = body.genre.trim();
    }
    if (typeof body.rating === "string" && body.rating.trim()) {
      data.rating = body.rating.trim();
    }
    if (typeof body.director === "string" && body.director.trim()) {
      data.director = body.director.trim();
    }
    if (typeof body.cast === "string" && body.cast.trim()) {
      data.cast = body.cast.trim();
    }
    if (typeof body.posterUrl === "string" && body.posterUrl.trim()) {
      data.posterUrl = body.posterUrl.trim();
    }

    const movie = await prisma.movie.update({
      where: { id },
      data,
    });

    return NextResponse.json({ movie });
  } catch (error) {
    console.error("PATCH /api/movies/[id] error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut actualitzar la pel·lícula." },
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
    const sessionCount = await prisma.session.count({ where: { movieId: id } });
    if (sessionCount > 0) {
      const archived = await prisma.movie.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        archived: true,
        movie: archived,
        message: "La pel·lícula té sessions associades i s'ha arxivat.",
      });
    }

    await prisma.movie.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/movies/[id] error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut eliminar la pel·lícula." },
      { status: 500 }
    );
  }
}
