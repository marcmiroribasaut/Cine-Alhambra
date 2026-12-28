"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Loader2, Lock } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Contrasenya incorrecta.");
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("Error de connexió en verificar la sessió.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0c0908] px-4">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-orange-500/25 bg-[#16100d] p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/images/alhambra-emblem.jpg"
              alt="Cine Alhambra"
              width={44}
              height={44}
              className="h-11 w-11 rounded-xl border border-orange-500/40 object-cover"
            />
            <div>
              <p className="text-sm font-bold text-white">Cine Alhambra</p>
              <p className="text-xs text-stone-400">La Garriga · Administració</p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Cartellera
          </Link>
        </div>

        <div>
          <h1 className="text-xl font-semibold text-white">
            Accés Privat de Gestió
          </h1>
          <p className="mt-1 text-xs text-stone-400">
            Àrea restringida per editar la cartellera, preus d&apos;entrades i
            bar, taquilla física i validació d&apos;entrades QR.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-300">
              Contrasenya d&apos;administrador
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-500" />
              <input
                type="password"
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Introdueix la clau privada"
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-stone-600 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-orange-500 disabled:opacity-40"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verificant...
              </>
            ) : (
              "Entrar al Panell"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
