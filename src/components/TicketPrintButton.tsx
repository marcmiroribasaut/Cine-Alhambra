"use client";

import { Printer } from "lucide-react";

export function TicketPrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800 print:hidden"
    >
      <Printer className="h-4 w-4 text-amber-400" />
      Imprimir / Guardar PDF
    </button>
  );
}
