import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cine Alhambra — La Garriga | Cartellera i Entrades",
  description:
    "Cine Alhambra és més que cinema, és CULTURA. Consulta la cartellera de la setmana a La Garriga i reserva les teves butaques online.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ca">
      <body className="min-h-screen bg-[#0c0908] font-sans text-stone-100 antialiased selection:bg-orange-500/30 selection:text-orange-100">
        {children}
      </body>
    </html>
  );
}
