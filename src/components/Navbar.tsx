"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { QrCode, Ticket } from "lucide-react";

interface NavbarProps {
  cinemaName?: string;
}

export function Navbar({ cinemaName = "Cine Alhambra" }: NavbarProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Cartellera", icon: Ticket },
    { href: "/reservas", label: "La meva entrada", icon: QrCode },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-orange-500/20 bg-[#0c0908]/95 backdrop-blur-md print:hidden">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <Image
            src="/images/alhambra-emblem.jpg"
            alt={`${cinemaName} emblema`}
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl border border-orange-500/40 object-cover shadow-md transition-transform group-hover:scale-105"
          />
          <Image
            src="/images/alhambra-logo.png"
            alt="Cine Alhambra · La Garriga - Des de 1913"
            width={190}
            height={36}
            className="h-8 w-auto object-contain brightness-0 invert sm:h-9"
          />
        </Link>

        <nav className="flex items-center gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/" ||
                  pathname.startsWith("/pelicules") ||
                  pathname.startsWith("/sesiones")
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  isActive
                    ? "bg-[#ff4d00] text-white shadow-[0_0_18px_rgba(255,77,0,0.35)]"
                    : "text-stone-200 hover:bg-orange-500/15 hover:text-orange-300"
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
