import { NextRequest, NextResponse } from "next/server";
import { ProductCategory } from "@prisma/client";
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
      stock?: number;
      priceCents?: number;
      isAvailable?: boolean;
      name?: string;
      description?: string;
      category?: ProductCategory;
    } = {};

    if (typeof body.stockDelta === "number") {
      const current = await prisma.product.findUnique({ where: { id } });
      if (!current) {
        return NextResponse.json(
          { error: "Producto no encontrado." },
          { status: 404 }
        );
      }
      data.stock = Math.max(0, current.stock + Math.round(body.stockDelta));
    } else if (typeof body.stock === "number") {
      data.stock = Math.max(0, Math.round(body.stock));
    }

    if (typeof body.priceCents === "number" && body.priceCents > 0) {
      data.priceCents = Math.round(body.priceCents);
    }
    if (typeof body.isAvailable === "boolean") {
      data.isAvailable = body.isAvailable;
    }
    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (typeof body.description === "string" && body.description.trim()) {
      data.description = body.description.trim();
    }
    if (
      body.category === "POPCORN" ||
      body.category === "DRINK" ||
      body.category === "CANDY" ||
      body.category === "SNACK"
    ) {
      data.category = body.category;
    }

    const product = await prisma.product.update({
      where: { id },
      data,
    });

    return NextResponse.json({ product });
  } catch (error) {
    console.error("PATCH /api/products/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el producto." },
      { status: 500 }
    );
  }
}
