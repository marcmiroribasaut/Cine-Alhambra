"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Accessibility,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  CreditCard,
  Loader2,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Ticket,
} from "lucide-react";
import { AuditoriumMap } from "@/components/AuditoriumMap";
import type { SeatMapItem } from "@/lib/cinema-service";
import { formatCentsEUR, TARIFF_LABELS, type TariffKind } from "@/lib/pricing";

export interface CheckoutSessionInfo {
  id: string;
  startsAt: string;
  endsAt: string;
  tariffType: TariffKind;
  priceCents: number;
  sessionKind: "REGULAR" | "EXTRAORDINARY" | "MATINEE" | "LATE_NIGHT";
  format: string;
  notes: string | null;
  movie: {
    id: string;
    title: string;
    durationMinutes: number;
    genre: string;
    rating: string;
    posterUrl: string;
  };
}

export interface CheckoutProductItem {
  id: string;
  name: string;
  category: "POPCORN" | "DRINK" | "CANDY" | "SNACK";
  description: string;
  priceCents: number;
  stock: number;
}

interface SessionCheckoutClientProps {
  initialSession: CheckoutSessionInfo;
  initialSeats: SeatMapItem[];
  initialProducts: CheckoutProductItem[];
}

type CheckoutStep = "SEATS" | "BAR" | "CHECKOUT";

const CATEGORY_LABELS: Record<CheckoutProductItem["category"], string> = {
  POPCORN: "Crispetes",
  DRINK: "Begudes",
  CANDY: "Llaminadures",
  SNACK: "Snacks",
};

function getOrCreateLockToken(): string {
  if (typeof window === "undefined") return "";
  const key = "cine_alhambra_lock_token";
  let existing = window.sessionStorage.getItem(key);
  if (!existing) {
    existing =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `lock-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, existing);
  }
  return existing;
}

function formatCountdown(secondsLeft: number): string {
  const safe = Math.max(0, secondsLeft);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SessionCheckoutClient({
  initialSession,
  initialSeats,
  initialProducts,
}: SessionCheckoutClientProps) {
  const router = useRouter();

  const [step, setStep] = useState<CheckoutStep>("SEATS");
  const [seats, setSeats] = useState<SeatMapItem[]>(initialSeats);
  const [products, setProducts] = useState<CheckoutProductItem[]>(initialProducts);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [lockToken, setLockToken] = useState<string>("");
  const [lockExpiresAt, setLockExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CARD" | "BIZUM">("CARD");

  const [isLocking, setIsLocking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshSessionState = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? lockToken;
      setIsRefreshing(true);
      try {
        const query = token ? `?lockToken=${encodeURIComponent(token)}` : "";
        const res = await fetch(`/api/sessions/${initialSession.id}${query}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        setSeats(data.seats);
        setProducts(data.products);

        if (data.myLockExpiresAt) {
          setLockExpiresAt(data.myLockExpiresAt);
          const myLockedIds = (data.seats as SeatMapItem[])
            .filter((s) => s.status === "LOCKED_BY_ME")
            .map((s) => s.id);
          if (myLockedIds.length > 0) {
            setSelectedSeatIds(myLockedIds);
          }
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [initialSession.id, lockToken]
  );

  useEffect(() => {
    const token = getOrCreateLockToken();
    setLockToken(token);
    void refreshSessionState(token);
  }, [refreshSessionState]);

  useEffect(() => {
    const interval = setInterval(() => {
      void refreshSessionState();
    }, 10_000);
    return () => clearInterval(interval);
  }, [refreshSessionState]);

  useEffect(() => {
    if (!lockExpiresAt) {
      setSecondsLeft(0);
      return;
    }

    const updateTimer = () => {
      const diffSec = Math.floor(
        (new Date(lockExpiresAt).getTime() - Date.now()) / 1000
      );
      if (diffSec <= 0) {
        setSecondsLeft(0);
        setLockExpiresAt(null);
        setStep("SEATS");
        setSelectedSeatIds([]);
        setErrorMessage(
          "El teu bloqueig temporal de 5 minuts ha caducat i les localitats han tornat a quedar disponibles."
        );
        if (lockToken) {
          void fetch("/api/locks", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionId: initialSession.id,
              lockToken,
            }),
          }).then(() => refreshSessionState());
        }
      } else {
        setSecondsLeft(diffSec);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [lockExpiresAt, lockToken, initialSession.id, refreshSessionState]);

  const selectedSeats = useMemo(() => {
    const set = new Set(selectedSeatIds);
    return seats.filter((s) => set.has(s.id));
  }, [seats, selectedSeatIds]);

  const hasPmrSelected = selectedSeats.some((s) => s.type === "PMR");

  const barItemsList = useMemo(() => {
    return products
      .filter((p) => (cart[p.id] ?? 0) > 0)
      .map((p) => ({
        product: p,
        quantity: cart[p.id] ?? 0,
        subtotalCents: p.priceCents * (cart[p.id] ?? 0),
      }));
  }, [products, cart]);

  const ticketsSubtotalCents = selectedSeats.length * initialSession.priceCents;
  const barSubtotalCents = barItemsList.reduce(
    (sum, item) => sum + item.subtotalCents,
    0
  );
  const totalCents = ticketsSubtotalCents + barSubtotalCents;

  const handleToggleSeat = (seat: SeatMapItem) => {
    setErrorMessage(null);
    setSelectedSeatIds((prev) => {
      if (prev.includes(seat.id)) {
        return prev.filter((id) => id !== seat.id);
      }
      if (prev.length >= 10) {
        setErrorMessage("Màxim 10 localitats per compra online.");
        return prev;
      }
      return [...prev, seat.id];
    });
  };

  const handleLockSeatsAndContinue = async () => {
    if (selectedSeatIds.length === 0) {
      setErrorMessage("Selecciona com a mínim una localitat al plànol.");
      return;
    }

    setErrorMessage(null);
    setIsLocking(true);
    try {
      const token = lockToken || getOrCreateLockToken();
      setLockToken(token);

      const res = await fetch("/api/locks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: initialSession.id,
          seatIds: selectedSeatIds,
          lockToken: token,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(
          data.error ?? "No s'han pogut reservar les localitats."
        );
        await refreshSessionState(token);
        return;
      }

      setLockExpiresAt(data.expiresAt);
      setStep("BAR");
      await refreshSessionState(token);
    } catch {
      setErrorMessage("Error de connexió en bloquejar les butaques.");
    } finally {
      setIsLocking(false);
    }
  };

  const handleReleaseLocksAndBackToSeats = async () => {
    setErrorMessage(null);
    if (lockToken) {
      await fetch("/api/locks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: initialSession.id,
          lockToken,
        }),
      }).catch(() => {});
    }
    setLockExpiresAt(null);
    setStep("SEATS");
    await refreshSessionState();
  };

  const updateProductQty = (product: CheckoutProductItem, delta: number) => {
    setErrorMessage(null);
    setCart((prev) => {
      const current = prev[product.id] ?? 0;
      const next = Math.max(0, Math.min(product.stock, current + delta));
      return { ...prev, [product.id]: next };
    });
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!customerName.trim() || !customerEmail.trim().includes("@")) {
      setErrorMessage(
        "Introdueix el teu nom complet i un correu electrònic vàlid per enviar-te l'entrada."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: initialSession.id,
          lockToken,
          seatIds: selectedSeatIds,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim() || null,
          paymentChannel: "ONLINE",
          paymentMethod,
          products: barItemsList.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error ?? "No s'ha pogut confirmar la compra.");
        await refreshSessionState();
        return;
      }

      router.push(`/reservas/${data.booking.bookingCode}`);
    } catch {
      setErrorMessage("Error de xarxa en processar el pagament.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedSessionDate = new Intl.DateTimeFormat("ca-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(initialSession.startsAt));

  return (
    <div className="space-y-6">
      {/* Capçalera de sessió */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-orange-500/25 bg-[#16100d] p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <Link
            href="/"
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-800 bg-[#0c0908] text-stone-300 transition-colors hover:border-orange-500/50 hover:text-white"
            title="Tornar a la cartellera"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
              <span className="capitalize">{formattedSessionDate}</span>
              <span>·</span>
              <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-200">
                {initialSession.format}
              </span>
              <span
                className={`rounded px-2 py-0.5 font-semibold ${
                  initialSession.tariffType === "SPECTATOR_DAY"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : initialSession.tariffType === "SPECIAL"
                      ? "bg-purple-500/20 text-purple-200"
                      : "bg-orange-500/20 text-orange-300"
                }`}
              >
                {TARIFF_LABELS[initialSession.tariffType]} (
                {formatCentsEUR(initialSession.priceCents)})
              </span>
            </div>
            <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">
              {initialSession.movie.title}
            </h1>
            {initialSession.notes && (
              <p className="mt-1 text-xs text-orange-300/90">
                {initialSession.notes}
              </p>
            )}
          </div>
        </div>

        {/* Compte enrere visible 5:00 quan hi ha bloqueig actiu */}
        {lockExpiresAt && secondsLeft > 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-orange-500/45 bg-[#ff4d00]/15 px-4 py-2.5">
            <Lock className="h-4 w-4 animate-pulse text-orange-400" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-orange-200/80">
                Butaques apartades per a tu
              </p>
              <p className="font-mono text-lg font-bold text-orange-300">
                {formatCountdown(secondsLeft)}
              </p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => refreshSessionState()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2 text-xs font-medium text-stone-300 transition-colors hover:border-orange-500/40 hover:text-white sm:self-center"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Actualitzar sala
          </button>
        )}
      </div>

      {/* Indicador de passos */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-stone-800 bg-[#16100d] p-2">
        {[
          { id: "SEATS", label: "1. Butaques", icon: Ticket },
          { id: "BAR", label: "2. Bar / Ambigú", icon: Coffee },
          { id: "CHECKOUT", label: "3. Pagament i Entrada", icon: CreditCard },
        ].map((item) => {
          const Icon = item.icon;
          const isCurrent = step === item.id;
          return (
            <div
              key={item.id}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium sm:text-sm ${
                isCurrent
                  ? "bg-[#ff4d00] font-bold text-white shadow-sm"
                  : "text-stone-400"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </div>
          );
        })}
      </div>

      {/* Alertes */}
      {errorMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Contingut principal + Resum lateral */}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          {step === "SEATS" && (
            <div className="space-y-4">
              {hasPmrSelected && (
                <div className="flex items-start gap-3 rounded-xl border border-sky-500/40 bg-sky-950/30 p-4 text-xs text-sky-200 sm:text-sm">
                  <Accessibility className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                  <p>
                    Has seleccionat un espai <strong>PMR</strong> al passadís
                    accessible del bloc dret (reservat per a persones en cadira
                    de rodes). Si necessites seient d&apos;acompanyant, pots
                    seleccionar les butaques adjacents a les files F11 o F13.
                  </p>
                </div>
              )}

              <AuditoriumMap
                seats={seats}
                selectedSeatIds={selectedSeatIds}
                onToggleSeat={handleToggleSeat}
                disabled={isLocking}
              />
            </div>
          )}

          {step === "BAR" && (
            <div className="space-y-4 rounded-2xl border border-orange-500/20 bg-[#16100d] p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-2 border-b border-stone-800 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Bar / Ambigú (Opcional)
                  </h2>
                  <p className="text-xs text-stone-400">
                    Recull la teva comanda a la barra presentant la teva
                    entrada abans d&apos;entrar a la sala.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReleaseLocksAndBackToSeats}
                  className="text-xs font-semibold text-orange-400 hover:underline"
                >
                  Canviar butaques
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {products.map((product) => {
                  const qty = cart[product.id] ?? 0;
                  const outOfStock = product.stock <= 0;

                  return (
                    <div
                      key={product.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                        qty > 0
                          ? "border-orange-500/60 bg-[#ff4d00]/10"
                          : "border-stone-800 bg-[#0c0908]/80"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded bg-stone-800 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-stone-300">
                            {CATEGORY_LABELS[product.category]}
                          </span>
                          <span
                            className={`font-mono text-[11px] ${
                              outOfStock
                                ? "text-rose-400"
                                : product.stock <= 10
                                  ? "text-orange-300"
                                  : "text-stone-400"
                            }`}
                          >
                            {outOfStock
                              ? "Esgotat"
                              : `Disponibles: ${product.stock}`}
                          </span>
                        </div>

                        <h3 className="mt-2 font-semibold text-white">
                          {product.name}
                        </h3>
                        <p className="mt-1 text-xs text-stone-400">
                          {product.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-stone-800/80 pt-3">
                        <span className="font-mono text-base font-bold text-orange-300">
                          {formatCentsEUR(product.priceCents)}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={qty <= 0}
                            onClick={() => updateProductQty(product, -1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 transition-colors hover:bg-stone-800 disabled:opacity-35"
                            aria-label={`Treure ${product.name}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono text-sm font-bold text-white">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={outOfStock || qty >= product.stock}
                            onClick={() => updateProductQty(product, 1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 transition-colors hover:bg-stone-800 disabled:opacity-35"
                            aria-label={`Afegir ${product.name}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === "CHECKOUT" && (
            <form
              id="checkout-form"
              onSubmit={handleConfirmBooking}
              className="space-y-5 rounded-2xl border border-orange-500/20 bg-[#16100d] p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-2 border-b border-stone-800 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Dades de l&apos;Espectador i Pagament
                  </h2>
                  <p className="text-xs text-stone-400">
                    Completa la reserva abans que finalitzi el compte enrere de
                    5 minuts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("BAR")}
                  className="text-xs font-semibold text-orange-400 hover:underline"
                >
                  Tornar al Bar
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-stone-300">
                    Nom i cognoms *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex. Marc Miró"
                    className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-4 py-2.5 text-sm text-white placeholder:text-stone-600 focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-stone-300">
                    Correu electrònic * (per a l&apos;entrada QR)
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="el.teu@email.com"
                    className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-4 py-2.5 text-sm text-white placeholder:text-stone-600 focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-stone-300">
                    Telèfon (opcional)
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="600 000 000"
                    className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-4 py-2.5 text-sm text-white placeholder:text-stone-600 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-stone-800 pt-4">
                <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    Pagament simulat — no es cobra res. Aquest entorn és una
                    demostració i no processa càrrecs bancaris reals.
                  </span>
                </div>

                <p className="text-xs font-medium uppercase tracking-wider text-stone-400">
                  Mètode de pagament simulat
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      id: "CARD" as const,
                      title: "Targeta Bancària",
                      desc: "Visa / Mastercard (Instantani)",
                    },
                    {
                      id: "BIZUM" as const,
                      title: "Bizum",
                      desc: "Pagament ràpid des del mòbil",
                    },
                  ].map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        paymentMethod === method.id
                          ? "border-[#ff4d00] bg-[#ff4d00]/15"
                          : "border-stone-800 bg-[#0c0908] hover:border-stone-700"
                      }`}
                    >
                      <p className="text-sm font-medium text-white">
                        {method.title}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-400">
                        {method.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Resum lateral */}
        <aside className="h-fit space-y-4 rounded-2xl border border-orange-500/20 bg-[#16100d] p-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-stone-800 pb-3">
            <h2 className="text-base font-semibold text-white">
              Resum de Compra
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-stone-400">
              <Clock className="h-3.5 w-3.5 text-[#ff4d00]" />
              {initialSession.movie.durationMinutes} min
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-stone-400">
              <span>Localitats ({selectedSeats.length})</span>
              <span className="font-mono text-stone-200">
                {formatCentsEUR(ticketsSubtotalCents)}
              </span>
            </div>

            {selectedSeats.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-800 p-3 text-center text-xs text-stone-500">
                Fes clic a les butaques disponibles del plànol per afegir-les.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selectedSeats.map((seat) => (
                  <span
                    key={seat.id}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-xs font-semibold ${
                      seat.type === "PMR"
                        ? "border border-sky-500/40 bg-sky-950/60 text-sky-200"
                        : "border border-orange-500/50 bg-[#ff4d00]/20 text-orange-200"
                    }`}
                  >
                    {seat.type === "PMR" && (
                      <Accessibility className="h-3 w-3" />
                    )}
                    {seat.code}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-stone-800 pt-3">
            <div className="flex items-center justify-between text-xs text-stone-400">
              <span className="inline-flex items-center gap-1">
                <ShoppingBag className="h-3.5 w-3.5" />
                Bar / Ambigú
              </span>
              <span className="font-mono text-stone-200">
                {formatCentsEUR(barSubtotalCents)}
              </span>
            </div>

            {barItemsList.length === 0 ? (
              <p className="text-xs text-stone-500">Sense articles de bar</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {barItemsList.map((item) => (
                  <li
                    key={item.product.id}
                    className="flex items-center justify-between text-stone-200"
                  >
                    <span>
                      {item.quantity}× {item.product.name}
                    </span>
                    <span className="font-mono text-stone-400">
                      {formatCentsEUR(item.subtotalCents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-stone-800 pt-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-stone-300">Total</span>
              <span className="font-mono text-2xl font-bold text-orange-400">
                {formatCentsEUR(totalCents)}
              </span>
            </div>
          </div>

          {step === "SEATS" && (
            <button
              type="button"
              disabled={selectedSeatIds.length === 0 || isLocking}
              onClick={handleLockSeatsAndContinue}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-3 text-sm font-bold text-white shadow-[0_6px_20px_rgba(255,77,0,0.35)] transition-colors hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isLocking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Reservant localitats...
                </>
              ) : (
                <>
                  Continuar (Bar i Pagament)
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}

          {step === "BAR" && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setStep("CHECKOUT")}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-orange-500"
              >
                Anar al Pagament
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleReleaseLocksAndBackToSeats}
                className="w-full rounded-xl border border-stone-800 px-4 py-2 text-xs font-medium text-stone-400 transition-colors hover:border-stone-700 hover:text-white"
              >
                Modificar butaques
              </button>
            </div>
          )}

          {step === "CHECKOUT" && (
            <button
              type="submit"
              form="checkout-form"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Emetent entrada QR...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmar i Pagar ({formatCentsEUR(totalCents)})
                </>
              )}
            </button>
          )}

          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-stone-500">
            <Sparkles className="h-3 w-3 shrink-0 text-[#ff4d00]" />
            Les teves butaques queden apartades 5 minuts durant la compra
          </p>
        </aside>
      </div>
    </div>
  );
}
