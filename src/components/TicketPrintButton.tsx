"use client";

import { Printer } from "lucide-react";

export function TicketPrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#16100d] px-4 py-2.5 text-sm font-medium text-stone-200 transition-colors hover:border-orange-500/50 hover:text-white print:hidden"
    >
      <Printer className="h-4 w-4 text-orange-400" />
      Imprimir / Desar PDF
    </button>
  );
}
