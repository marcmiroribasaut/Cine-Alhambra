import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Accessibility,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Coffee,
  Film,
  MapPin,
  Ticket,
  XCircle,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { QrCodeSvg } from "@/components/QrCodeSvg";
import { TicketPrintButton } from "@/components/TicketPrintButton";
import { formatCentsEUR, TARIFF_LABELS } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function BookingTicketPage(props: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await props.params;
  const booking = await prisma.booking.findUnique({
    where: { bookingCode: decodeURIComponent(code).toUpperCase() },
    include: {
      session: { include: { movie: true } },
      items: {
        include: { seat: true, product: true },
        orderBy: { itemType: "asc" },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  const ticketItems = booking.items.filter((i) => i.itemType === "TICKET");
  const barItems = booking.items.filter((i) => i.itemType === "PRODUCT");
  const isCancelled = booking.status === "CANCELLED";

  const dateFormatted = new Intl.DateTimeFormat("ca-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(booking.session.startsAt);

  return (
    <div className="flex min-h-screen flex-col bg-[#0c0908] print:bg-white print:text-black">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-stone-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Tornar a la cartellera
          </Link>
          <TicketPrintButton />
        </div>

        <article className="overflow-hidden rounded-3xl border border-orange-500/25 bg-[#16100d] shadow-2xl print:border-zinc-300 print:bg-white print:text-black print:shadow-none">
          {/* Capçalera del tiquet */}
          <div className="flex flex-col justify-between gap-4 border-b border-dashed border-stone-700 bg-gradient-to-r from-[#ff4d00]/20 via-[#1b120e] to-[#16100d] p-6 sm:flex-row sm:items-center print:border-zinc-300 print:bg-zinc-100">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-orange-300 print:text-orange-700">
                <Film className="h-4 w-4" />
                Cine Alhambra · La Garriga
              </div>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white print:text-black">
                {booking.session.movie.title}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm capitalize text-stone-300 print:text-zinc-700">
                <Calendar className="h-4 w-4 text-orange-400 print:text-orange-700" />
                {dateFormatted} · {booking.session.format}
              </p>
            </div>

            <div className="shrink-0">
              {isCancelled ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300">
                  <XCircle className="h-4 w-4" />
                  Anul·lada
                </span>
              ) : booking.checkedInAt ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Validada a sala
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 print:border-emerald-700 print:text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Entrada Confirmada
                </span>
              )}
            </div>
          </div>

          {/* Cos: QR + Detall */}
          <div className="grid gap-6 p-6 sm:grid-cols-[200px_1fr]">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-800 bg-[#0c0908] p-4 text-center print:border-zinc-300 print:bg-white">
              <QrCodeSvg value={booking.bookingCode} size={156} />
              <p className="mt-3 font-mono text-sm font-bold tracking-wider text-orange-300 print:text-black">
                {booking.bookingCode}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Presenta aquest QR a l&apos;entrada
              </p>
            </div>

            <div className="space-y-5">
              {/* Dades de l'entrada (sense dades personals públiques) */}
              <div className="grid gap-3 rounded-2xl border border-stone-800/80 bg-[#0c0908]/60 p-4 text-sm sm:grid-cols-2 print:border-zinc-300 print:bg-zinc-50">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500">
                    Codi d&apos;entrada
                  </p>
                  <p className="font-mono font-semibold text-white print:text-black">
                    {booking.bookingCode}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500">
                    Tarifa aplicada
                  </p>
                  <p className="font-medium text-white print:text-black">
                    {TARIFF_LABELS[booking.session.tariffType]} (
                    {formatCentsEUR(booking.session.priceCents)})
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500">
                    Canal d&apos;emissió
                  </p>
                  <p className="text-stone-300 print:text-zinc-700">
                    {booking.paymentChannel === "BOX_OFFICE"
                      ? "Taquilla Física"
                      : "Compra Web Online"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500">
                    Accés
                  </p>
                  <p className="inline-flex items-center gap-1 text-stone-300 print:text-zinc-700">
                    <MapPin className="h-3.5 w-3.5 text-orange-400" />
                    c/ Calàbria nº13 · La Garriga
                  </p>
                </div>
              </div>

              {/* Localitats */}
              <div>
                <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-400">
                  <Ticket className="h-3.5 w-3.5 text-orange-400" />
                  Localitats assignades ({ticketItems.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  {ticketItems.map((item) => {
                    const isPmr = item.seat?.type === "PMR";
                    return (
                      <span
                        key={item.id}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-semibold ${
                          isPmr
                            ? "border-sky-500/40 bg-sky-950/60 text-sky-200 print:border-sky-600 print:text-sky-900"
                            : "border-orange-500/40 bg-[#ff4d00]/15 text-orange-200 print:border-zinc-400 print:text-black"
                        }`}
                      >
                        {isPmr && <Accessibility className="h-3.5 w-3.5" />}
                        {item.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Comanda del bar */}
              {barItems.length > 0 && (
                <div className="rounded-2xl border border-stone-800/80 bg-[#0c0908]/60 p-4 print:border-zinc-300 print:bg-zinc-50">
                  <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-300 print:text-orange-800">
                    <Coffee className="h-3.5 w-3.5" />
                    Recollida al Bar / Ambigú
                  </h2>
                  <ul className="space-y-1.5 text-sm">
                    {barItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between text-stone-200 print:text-black"
                      >
                        <span>
                          {item.quantity}× {item.label}
                        </span>
                        <span className="font-mono text-stone-400 print:text-zinc-700">
                          {formatCentsEUR(item.totalPriceCents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Totals */}
              <div className="flex items-baseline justify-between border-t border-stone-800 pt-4 print:border-zinc-300">
                <span className="text-sm text-stone-400 print:text-zinc-700">
                  Total abonat
                </span>
                <span className="font-mono text-2xl font-bold text-orange-400 print:text-black">
                  {formatCentsEUR(booking.totalCents)}
                </span>
              </div>
            </div>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
