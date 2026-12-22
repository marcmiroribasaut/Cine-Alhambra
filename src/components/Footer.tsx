import Link from "next/link";
import { Lock } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-zinc-900 bg-[#09090b] print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:px-6">
        <p>
          Cine Alhambra · La Garriga — Sala única de 253 localidades + 4 plazas
          PMR
        </p>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-zinc-600 transition-colors hover:text-zinc-300"
        >
          <Lock className="h-3 w-3" />
          Acceso Gestión
        </Link>
      </div>
    </footer>
  );
}
