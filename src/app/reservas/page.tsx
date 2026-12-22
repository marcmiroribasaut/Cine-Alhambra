"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QrCode, Search, Ticket } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export default function BookingLookupPage() {
  const router = useRouter();
  const [code, setCode] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/reservas/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0c0908]">
      <Navbar />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-orange-500/25 bg-[#16100d] p-6 sm:p-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-orange-500/35 bg-[#ff4d00]/15 text-orange-400">
            <QrCode className="h-6 w-6" />
          </div>

          <h1 className="mt-4 text-2xl font-semibold text-white">
            Consultar Entrada Digital
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Introduce tu código localizador (por ejemplo{" "}
            <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-amber-300">
              ALH-DEMO-0001
            </code>
            ) para visualizar o imprimir tu pase con código QR y pedido de bar.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ej. ALH-DEMO-0001"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-10 pr-4 font-mono text-sm uppercase text-white placeholder:normal-case placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-orange-500"
            >
              <Ticket className="h-4 w-4" />
              Ver Entrada Digital
            </button>
          </form>

          <div className="mt-6 border-t border-zinc-800 pt-4 text-xs text-zinc-500">
            ¿Quieres probar con la reserva de ejemplo?{" "}
            <Link
              href="/reservas/ALH-DEMO-0001"
              className="font-mono font-medium text-amber-400 hover:underline"
            >
              Abrir ALH-DEMO-0001
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
