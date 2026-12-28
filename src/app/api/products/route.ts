import { NextRequest, NextResponse } from "next/server";
import { ProductCategory } from "@prisma/client";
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

export async function GET(request: NextRequest) {
  try {
    const includeUnavailable = request.nextUrl.searchParams.get("all") === "true";
    const products = await prisma.product.findMany({
      where: includeUnavailable ? undefined : { isAvailable: true },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ products });
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json(
      { error: "No s'han pogut carregar els productes del bar." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const category = (body.category ?? "SNACK") as ProductCategory;
    const priceCents = Math.round(Number(body.priceCents ?? 0));
    const stock = Math.max(0, Math.floor(Number(body.stock ?? 0)));

    if (!name || priceCents <= 0) {
      return NextResponse.json(
        { error: "El nom i un preu positiu són obligatoris." },
        { status: 400 }
      );
    }

    const baseSlug = slugify(name) || "producto";
    const existing = await prisma.product.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    const maxSort = await prisma.product.aggregate({ _max: { sortOrder: true } });

    const product = await prisma.product.create({
      data: {
        name,
        slug,
        category,
        description: description || "Article individual de barra.",
        priceCents,
        stock,
        isAvailable: true,
        sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("POST /api/products error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut crear el producte." },
      { status: 500 }
    );
  }
}
