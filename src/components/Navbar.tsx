"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Film, QrCode, Ticket } from "lucide-react";

interface NavbarProps {
  cinemaName?: string;
  cinemaLocation?: string;
}

export function Navbar({
  cinemaName = "Cine Alhambra",
  cinemaLocation = "La Garriga",
}: NavbarProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Cartelera", icon: Ticket },
    { href: "/reservas", label: "Mi Entrada", icon: QrCode },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-md print:hidden">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 transition-colors group-hover:border-amber-400/60 group-hover:bg-amber-500/20">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-white">
                {cinemaName}
              </span>
              <span className="hidden rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400 sm:inline-block">
                {cinemaLocation}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Sala Única · 253 butacas + 4 PMR
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/sesiones")
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                  isActive
                    ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                    : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
