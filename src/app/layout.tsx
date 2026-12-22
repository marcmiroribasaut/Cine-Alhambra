import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cine Alhambra — La Garriga | Cartelera y Entradas",
  description:
    "Cine familiar en La Garriga desde 1913. Consulta la cartelera, reserva tus butacas y añade artículos del bar sin colas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#0c0908] font-sans text-stone-100 antialiased selection:bg-orange-500/30 selection:text-orange-100">
        {children}
      </body>
    </html>
  );
}
