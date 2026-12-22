import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cine Alhambra — La Garriga | Cartelera y Entradas",
  description:
    "Web oficial de venta de entradas, selección de butacas y ambigú para Cine Alhambra en La Garriga (sala única de 253 butacas + 4 plazas PMR).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#09090b] font-sans text-zinc-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
