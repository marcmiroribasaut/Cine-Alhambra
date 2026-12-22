import Link from "next/link";
import { Lock } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-orange-500/15 bg-[#0c0908] print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-stone-400 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5">
          <img
            src="/images/alhambra-emblem.jpg"
            alt="Cine Alhambra"
            className="h-5 w-5 rounded object-cover"
          />
          <p>Cine Alhambra · La Garriga — Des de 1913</p>
        </div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-stone-500 transition-colors hover:text-orange-300"
        >
          <Lock className="h-3 w-3" />
          Acceso Gestión
        </Link>
      </div>
    </footer>
  );
}
