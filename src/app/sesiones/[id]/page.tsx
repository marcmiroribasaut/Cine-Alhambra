import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import {
  SessionCheckoutClient,
  type CheckoutProductItem,
  type CheckoutSessionInfo,
} from "@/components/SessionCheckoutClient";
import { getSessionSeatMap } from "@/lib/cinema-service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function SessionDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const [seatMapData, products] = await Promise.all([
    getSessionSeatMap(id),
    prisma.product.findMany({
      where: { isAvailable: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  if (!seatMapData || !seatMapData.session.isActive) {
    notFound();
  }

  const sessionInfo: CheckoutSessionInfo = {
    id: seatMapData.session.id,
    startsAt: seatMapData.session.startsAt.toISOString(),
    endsAt: seatMapData.session.endsAt.toISOString(),
    tariffType: seatMapData.session.tariffType,
    priceCents: seatMapData.session.priceCents,
    sessionKind: seatMapData.session.sessionKind,
    format: seatMapData.session.format,
    notes: seatMapData.session.notes,
    movie: {
      id: seatMapData.session.movie.id,
      title: seatMapData.session.movie.title,
      durationMinutes: seatMapData.session.movie.durationMinutes,
      genre: seatMapData.session.movie.genre,
      rating: seatMapData.session.movie.rating,
      posterUrl: seatMapData.session.movie.posterUrl,
    },
  };

  const productItems: CheckoutProductItem[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description,
    priceCents: p.priceCents,
    stock: p.stock,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b]">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <SessionCheckoutClient
          initialSession={sessionInfo}
          initialSeats={seatMapData.seats}
          initialProducts={productItems}
        />
      </main>
      <Footer />
    </div>
  );
}
