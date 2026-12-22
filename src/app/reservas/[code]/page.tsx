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

  const dateFormatted = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(booking.session.startsAt);

  return (
    <div className="min-h-screen bg-[#09090b] print:bg-white print:text-black">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a la cartelera
          </Link>
          <TicketPrintButton />
        </div>

        <article className="overflow-hidden rounded-3xl border border-zinc-800 bg-[#111115] shadow-2xl print:border-zinc-300 print:bg-white print:text-black print:shadow-none">
          {/* Cabecera del ticket */}
          <div className="flex flex-col justify-between gap-4 border-b border-dashed border-zinc-800 bg-gradient-to-r from-amber-500/15 via-zinc-900 to-zinc-900 p-6 sm:flex-row sm:items-center print:border-zinc-300 print:bg-zinc-100">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-amber-400 print:text-amber-700">
                <Film className="h-4 w-4" />
                Cine Alhambra · La Garriga · Sala Única
              </div>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white print:text-black">
                {booking.session.movie.title}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm capitalize text-zinc-300 print:text-zinc-700">
                <Calendar className="h-4 w-4 text-amber-400 print:text-amber-700" />
                {dateFormatted} · {booking.session.format}
              </p>
            </div>

            <div className="shrink-0">
              {isCancelled ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300">
                  <XCircle className="h-4 w-4" />
                  Anulada
                </span>
              ) : booking.checkedInAt ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Validada en sala
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 print:border-emerald-700 print:text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Entrada Confirmada
                </span>
              )}
            </div>
          </div>

          {/* Cuerpo: QR + Detalle */}
          <div className="grid gap-6 p-6 sm:grid-cols-[200px_1fr]">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 text-center print:border-zinc-300 print:bg-white">
              <QrCodeSvg value={booking.bookingCode} size={156} />
              <p className="mt-3 font-mono text-sm font-bold tracking-wider text-amber-300 print:text-black">
                {booking.bookingCode}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Presenta este QR en puerta
              </p>
            </div>

            <div className="space-y-5">
              {/* Datos del comprador */}
              <div className="grid gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-950/50 p-4 text-sm sm:grid-cols-2 print:border-zinc-300 print:bg-zinc-50">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Titular
                  </p>
                  <p className="font-medium text-white print:text-black">
                    {booking.customerName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Tarifa aplicada
                  </p>
                  <p className="font-medium text-white print:text-black">
                    {TARIFF_LABELS[booking.session.tariffType]} (
                    {formatCentsEUR(booking.session.priceCents)})
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Canal de emisión
                  </p>
                  <p className="text-zinc-300 print:text-zinc-700">
                    {booking.paymentChannel === "BOX_OFFICE"
                      ? "Taquilla Física"
                      : "Compra Web Online"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Acceso
                  </p>
                  <p className="inline-flex items-center gap-1 text-zinc-300 print:text-zinc-700">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" />
                    Entrada Principal (Trasera)
                  </p>
                </div>
              </div>

              {/* Localidades */}
              <div>
                <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Ticket className="h-3.5 w-3.5 text-amber-400" />
                  Localidades asignadas ({ticketItems.length})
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
                            : "border-amber-500/40 bg-amber-500/15 text-amber-200 print:border-zinc-400 print:text-black"
                        }`}
                      >
                        {isPmr && <Accessibility className="h-3.5 w-3.5" />}
                        {item.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Pedido de bar */}
              {barItems.length > 0 && (
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-4 print:border-zinc-300 print:bg-zinc-50">
                  <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300 print:text-amber-800">
                    <Coffee className="h-3.5 w-3.5" />
                    Recogida en Bar / Ambigú
                  </h2>
                  <ul className="space-y-1.5 text-sm">
                    {barItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between text-zinc-200 print:text-black"
                      >
                        <span>
                          {item.quantity}× {item.label}
                        </span>
                        <span className="font-mono text-zinc-400 print:text-zinc-700">
                          {formatCentsEUR(item.totalPriceCents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Totales */}
              <div className="flex items-baseline justify-between border-t border-zinc-800 pt-4 print:border-zinc-300">
                <span className="text-sm text-zinc-400 print:text-zinc-700">
                  Total abonado
                </span>
                <span className="font-mono text-2xl font-bold text-amber-400 print:text-black">
                  {formatCentsEUR(booking.totalCents)}
                </span>
              </div>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}
