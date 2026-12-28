import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function GET() {
  try {
    const movies = await prisma.movie.findMany({
      orderBy: [{ isActive: "desc" }, { releaseDate: "desc" }],
    });
    return NextResponse.json({ movies });
  } catch (error) {
    console.error("GET /api/movies error:", error);
    return NextResponse.json(
      { error: "No s'han pogut carregar les pel·lícules." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const synopsis = String(body.synopsis ?? "").trim();
    const durationMinutes = Math.floor(Number(body.durationMinutes ?? 0));
    const genre = String(body.genre ?? "").trim();
    const rating = String(body.rating ?? "TP").trim();
    const director = String(body.director ?? "").trim();
    const cast = String(body.cast ?? "").trim();
    const posterUrl =
      String(body.posterUrl ?? "").trim() ||
      "https://image.tmdb.org/t/p/w500/15uOEfqBNTVtDUT7hGBVCka0rZz.jpg";

    if (!title || !synopsis || durationMinutes < 30 || !genre || !director) {
      return NextResponse.json(
        {
          error:
            "Omple títol, sinopsi, durada (>=30 min), gènere i direcció.",
        },
        { status: 400 }
      );
    }

    const baseSlug = slugify(title) || "pelicula";
    const existing = await prisma.movie.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const movie = await prisma.movie.create({
      data: {
        title,
        slug,
        originalTitle: body.originalTitle ? String(body.originalTitle).trim() : null,
        synopsis,
        durationMinutes,
        genre,
        rating,
        director,
        cast: cast || "Reparto por confirmar",
        posterUrl,
        releaseDate: body.releaseDate ? new Date(String(body.releaseDate)) : new Date(),
        isActive: true,
      },
    });

    return NextResponse.json({ movie }, { status: 201 });
  } catch (error) {
    console.error("POST /api/movies error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut crear la pel·lícula." },
      { status: 500 }
    );
  }
}
