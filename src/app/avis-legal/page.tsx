import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export default function AvisLegalPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0c0908]">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm text-stone-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Tornar a la cartellera
        </Link>

        <article className="space-y-5 rounded-3xl border border-orange-500/20 bg-[#16100d] p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-white">Avís legal</h1>
          <p className="text-sm leading-relaxed text-stone-300">
            Titular del lloc web: <strong>Cine Alhambra · La Garriga</strong>
            <br />
            Adreça: c/ Calàbria nº13, 08530 La Garriga (Barcelona)
            <br />
            Correu electrònic: info@cinealhambra.com · Telèfon: 93 871 61 11
          </p>
          <p className="text-sm leading-relaxed text-stone-300">
            Aquesta plataforma web s&apos;ofereix per a la consulta de la
            cartellera, selecció de localitats i reserva d&apos;entrades i
            articles del bar/ambigú. Les dades introduïdes durant el procés de
            compra s&apos;utilitzen exclusivament per emetre i validar la teva
            entrada digital.
          </p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
