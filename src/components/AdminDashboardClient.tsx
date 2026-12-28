"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CalendarPlus,
  CheckCircle2,
  Coffee,
  Euro,
  Film,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  Save,
  Search,
  Sparkles,
  Store,
  Ticket,
  Trash2,
  TrendingUp,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import { AuditoriumMap } from "@/components/AuditoriumMap";
import type { SeatMapItem } from "@/lib/cinema-service";
import {
  formatCentsEUR,
  getDefaultTariffForDate,
  TARIFF_LABELS,
  type TariffKind,
} from "@/lib/pricing";

type AdminTab = "STATS" | "POS" | "MOVIES" | "SESSIONS" | "BAR" | "PRICES";

interface CinemaSettingsData {
  cinemaName: string;
  cinemaLocation: string;
  generalPriceCents: number;
  spectatorDayPriceCents: number;
  specialPriceCents: number;
  spectatorDayOfWeek: number;
}

interface StatsPayload {
  kpis: {
    totalBookings: number;
    totalTicketsSold: number;
    totalRevenueCents: number;
    ticketsRevenueCents: number;
    barRevenueCents: number;
    onlineBookings: number;
    boxOfficeBookings: number;
    checkedInBookings: number;
    cinemaCapacity: number;
  };
  sessionOccupancy: Array<{
    id: string;
    movieTitle: string;
    startsAt: string;
    tariffType: TariffKind;
    sessionKind: string;
    format: string;
    soldSeats: number;
    capacity: number;
    occupancyPct: number;
  }>;
  topBarProducts: Array<{
    name: string;
    quantity: number;
    revenueCents: number;
  }>;
  lowStockProducts: Array<{
    id: string;
    name: string;
    stock: number;
  }>;
}

interface AdminMovie {
  id: string;
  title: string;
  originalTitle: string | null;
  synopsis: string;
  durationMinutes: number;
  genre: string;
  rating: string;
  director: string;
  cast: string;
  posterUrl: string;
  isActive: boolean;
}

interface AdminSession {
  id: string;
  movieId: string;
  movie: { id: string; title: string };
  startsAt: string;
  endsAt: string;
  tariffType: TariffKind;
  priceCents: number;
  sessionKind: "REGULAR" | "EXTRAORDINARY" | "MATINEE" | "LATE_NIGHT";
  format: string;
  isActive: boolean;
  notes: string | null;
  occupancy: {
    totalCount: number;
    occupiedCount: number;
    lockedCount: number;
    availableCount: number;
  };
}

interface AdminProduct {
  id: string;
  name: string;
  category: "POPCORN" | "DRINK" | "CANDY" | "SNACK";
  description: string;
  priceCents: number;
  stock: number;
  isAvailable: boolean;
}

interface AdminBooking {
  id: string;
  bookingCode: string;
  customerName: string;
  customerEmail: string;
  status: "CONFIRMED" | "CANCELLED";
  paymentChannel: "ONLINE" | "BOX_OFFICE";
  checkedInAt: string | null;
  totalCents: number;
  createdAt: string;
  session: {
    startsAt: string;
    movie: { title: string };
  };
  items: Array<{
    id: string;
    itemType: "TICKET" | "PRODUCT";
    label: string;
    quantity: number;
  }>;
}

function centsToEurInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

function eurInputToCents(value: string): number {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

export function AdminDashboardClient() {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("STATS");
  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [settings, setSettings] = useState<CinemaSettingsData>({
    cinemaName: "Cine Alhambra",
    cinemaLocation: "La Garriga",
    generalPriceCents: 800,
    spectatorDayPriceCents: 500,
    specialPriceCents: 1000,
    spectatorDayOfWeek: 1,
  });
  const [movies, setMovies] = useState<AdminMovie[]>([]);
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [bannerMessage, setBannerMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Estat Taquilla (POS)
  const [posSessionId, setPosSessionId] = useState<string>("");
  const [posSeats, setPosSeats] = useState<SeatMapItem[]>([]);
  const [posSelectedSeatIds, setPosSelectedSeatIds] = useState<string[]>([]);
  const [posCustomerName, setPosCustomerName] = useState("Venda a Taquilla");
  const [posSubmitting, setPosSubmitting] = useState(false);
  const [bookingSearch, setBookingSearch] = useState("");

  // Formulari nova sessió
  const [newSessionMovieId, setNewSessionMovieId] = useState("");
  const [newSessionDateTime, setNewSessionDateTime] = useState("");
  const [newSessionTariff, setNewSessionTariff] = useState<TariffKind>("GENERAL");
  const [newSessionKind, setNewSessionKind] = useState<
    "REGULAR" | "EXTRAORDINARY" | "MATINEE" | "LATE_NIGHT"
  >("REGULAR");
  const [newSessionFormat, setNewSessionFormat] = useState("2D Català (Subt.)");
  const [newSessionNotes, setNewSessionNotes] = useState("");

  // Formulari pel·lícula (crear o editar)
  const [editingMovieId, setEditingMovieId] = useState<string | null>(null);
  const [movieTitle, setMovieTitle] = useState("");
  const [movieOriginalTitle, setMovieOriginalTitle] = useState("");
  const [movieGenre, setMovieGenre] = useState("Suspens");
  const [movieDuration, setMovieDuration] = useState("115");
  const [movieRating, setMovieRating] = useState("+12");
  const [movieDirector, setMovieDirector] = useState("");
  const [movieCast, setMovieCast] = useState("");
  const [moviePosterUrl, setMoviePosterUrl] = useState("");
  const [movieSynopsis, setMovieSynopsis] = useState("");
  const [isAutofilling, setIsAutofilling] = useState(false);

  // Edició de preu de producte al bar
  const [productPriceEdits, setProductPriceEdits] = useState<
    Record<string, string>
  >({});

  // Formulari nou producte bar
  const [newProductName, setNewProductName] = useState("");
  const [newProductCategory, setNewProductCategory] = useState<
    "POPCORN" | "DRINK" | "CANDY" | "SNACK"
  >("SNACK");
  const [newProductPriceEur, setNewProductPriceEur] = useState("2.00");
  const [newProductStock, setNewProductStock] = useState("30");

  // Formulari tarifes globals del cinema
  const [cinemaNameInput, setCinemaNameInput] = useState("Cine Alhambra");
  const [cinemaLocationInput, setCinemaLocationInput] = useState("La Garriga");
  const [generalPriceInput, setGeneralPriceInput] = useState("8.00");
  const [spectatorPriceInput, setSpectatorPriceInput] = useState("5.00");
  const [specialPriceInput, setSpecialPriceInput] = useState("10.00");
  const [spectatorDayInput, setSpectatorDayInput] = useState("1");
  const [applyPricesToActive, setApplyPricesToActive] = useState(true);

  const loadAllData = useCallback(
    async (searchQuery = "") => {
      try {
        const [
          statsRes,
          settingsRes,
          moviesRes,
          sessionsRes,
          productsRes,
          bookingsRes,
        ] = await Promise.all([
          fetch("/api/admin/stats", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
          fetch("/api/movies", { cache: "no-store" }),
          fetch("/api/sessions?all=true", { cache: "no-store" }),
          fetch("/api/products?all=true", { cache: "no-store" }),
          fetch(
            `/api/bookings${searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : ""}`,
            { cache: "no-store" }
          ),
        ]);

        if (statsRes.status === 401) {
          router.push("/admin/login");
          return;
        }

        if (statsRes.ok) setStats(await statsRes.json());
        if (settingsRes.ok) {
          const cfg = (await settingsRes.json()).settings as CinemaSettingsData;
          setSettings(cfg);
          setCinemaNameInput(cfg.cinemaName);
          setCinemaLocationInput(cfg.cinemaLocation);
          setGeneralPriceInput(centsToEurInput(cfg.generalPriceCents));
          setSpectatorPriceInput(centsToEurInput(cfg.spectatorDayPriceCents));
          setSpecialPriceInput(centsToEurInput(cfg.specialPriceCents));
          setSpectatorDayInput(String(cfg.spectatorDayOfWeek));
        }
        if (moviesRes.ok) {
          const mData = await moviesRes.json();
          setMovies(mData.movies);
          setNewSessionMovieId((prev) => prev || mData.movies[0]?.id || "");
        }
        if (sessionsRes.ok) {
          const sData = await sessionsRes.json();
          setSessions(sData.sessions);
          const firstActive = (sData.sessions as AdminSession[]).find(
            (s) => s.isActive
          );
          setPosSessionId((prev) => prev || firstActive?.id || "");
        }
        if (productsRes.ok) {
          const pData = await productsRes.json();
          const prods = pData.products as AdminProduct[];
          setProducts(prods);
          const map: Record<string, string> = {};
          for (const p of prods) {
            map[p.id] = centsToEurInput(p.priceCents);
          }
          setProductPriceEdits(map);
        }
        if (bookingsRes.ok) {
          const bData = await bookingsRes.json();
          setBookings(bData.bookings);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  const loadPosSeatMap = useCallback(async (sessionId: string) => {
    if (!sessionId) {
      setPosSeats([]);
      return;
    }
    const res = await fetch(`/api/sessions/${sessionId}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setPosSeats(data.seats);
    }
  }, []);

  useEffect(() => {
    if (posSessionId) {
      setPosSelectedSeatIds([]);
      void loadPosSeatMap(posSessionId);
    }
  }, [posSessionId, loadPosSeatMap]);

  const showMessage = (type: "ok" | "err", text: string) => {
    setBannerMessage({ type, text });
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const tariffPriceMap: Record<TariffKind, number> = {
    GENERAL: settings.generalPriceCents,
    SPECTATOR_DAY: settings.spectatorDayPriceCents,
    SPECIAL: settings.specialPriceCents,
  };

  const handleSessionDateChange = (value: string) => {
    setNewSessionDateTime(value);
    if (value) {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) {
        const suggested = getDefaultTariffForDate(
          parsed,
          tariffPriceMap,
          settings.spectatorDayOfWeek
        );
        setNewSessionTariff(suggested.tariffType);
      }
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    const res = await fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        movieId: newSessionMovieId,
        startsAt: newSessionDateTime,
        tariffType: newSessionTariff,
        priceCents: tariffPriceMap[newSessionTariff],
        sessionKind: newSessionKind,
        format: newSessionFormat,
        notes: newSessionNotes || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showMessage("err", data.error ?? "No s'ha pogut programar la sessió.");
      return;
    }
    setNewSessionNotes("");
    showMessage("ok", "Sessió programada correctament.");
    await loadAllData(bookingSearch);
  };

  const handleCycleTariff = async (session: AdminSession) => {
    const order: TariffKind[] = ["GENERAL", "SPECTATOR_DAY", "SPECIAL"];
    const nextTariff =
      order[(order.indexOf(session.tariffType) + 1) % order.length] ?? "GENERAL";
    const res = await fetch(`/api/sessions/${session.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tariffType: nextTariff,
        priceCents: tariffPriceMap[nextTariff],
      }),
    });
    if (res.ok) {
      showMessage(
        "ok",
        `Tarifa actualitzada a ${TARIFF_LABELS[nextTariff]} (${formatCentsEUR(tariffPriceMap[nextTariff])}).`
      );
      await loadAllData(bookingSearch);
    }
  };

  const handleDeleteOrDisableSession = async (session: AdminSession) => {
    const res = await fetch(`/api/sessions/${session.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      showMessage(
        "ok",
        data.message ?? "Sessió eliminada de la programació."
      );
      await loadAllData(bookingSearch);
    }
  };

  const resetMovieForm = () => {
    setEditingMovieId(null);
    setMovieTitle("");
    setMovieOriginalTitle("");
    setMovieGenre("Suspens");
    setMovieDuration("115");
    setMovieRating("+12");
    setMovieDirector("");
    setMovieCast("");
    setMoviePosterUrl("");
    setMovieSynopsis("");
  };

  const startEditMovie = (movie: AdminMovie) => {
    setEditingMovieId(movie.id);
    setMovieTitle(movie.title);
    setMovieOriginalTitle(movie.originalTitle ?? "");
    setMovieGenre(movie.genre);
    setMovieDuration(String(movie.durationMinutes));
    setMovieRating(movie.rating);
    setMovieDirector(movie.director);
    setMovieCast(movie.cast);
    setMoviePosterUrl(movie.posterUrl);
    setMovieSynopsis(movie.synopsis);
  };

  const handleSaveMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);

    const payload = {
      title: movieTitle,
      originalTitle: movieOriginalTitle || null,
      genre: movieGenre,
      durationMinutes: Number(movieDuration),
      rating: movieRating,
      director: movieDirector,
      cast: movieCast || "Repartiment per confirmar",
      posterUrl: moviePosterUrl,
      synopsis: movieSynopsis,
    };

    const res = await fetch(
      editingMovieId ? `/api/movies/${editingMovieId}` : "/api/movies",
      {
        method: editingMovieId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      showMessage("err", data.error ?? "Error en desar la pel·lícula.");
      return;
    }

    showMessage(
      "ok",
      editingMovieId
        ? `Pel·lícula "${data.movie.title}" actualitzada.`
        : `Pel·lícula "${data.movie.title}" afegida a la cartellera.`
    );
    resetMovieForm();
    await loadAllData(bookingSearch);
  };

  const handleAutofillMovie = async () => {
    const query = movieTitle.trim();
    if (!query || query.length < 2) {
      showMessage(
        "err",
        "Escriu primer el títol de la pel·lícula per autocompletar-ne la fitxa."
      );
      return;
    }

    setBannerMessage(null);
    setIsAutofilling(true);
    try {
      const res = await fetch("/api/movies/autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: query }),
      });
      const data = await res.json();
      if (!res.ok) {
        showMessage(
          "err",
          data.error ??
            "No s'ha pogut autocompletar. Pots omplir els camps manualment."
        );
        return;
      }

      const s = data.suggestion;
      if (s.title) setMovieTitle(s.title);
      if (s.originalTitle) setMovieOriginalTitle(s.originalTitle);
      if (s.director) setMovieDirector(s.director);
      if (s.cast) setMovieCast(s.cast);
      if (s.durationMinutes) setMovieDuration(String(s.durationMinutes));
      if (s.genre) setMovieGenre(s.genre);
      if (s.rating) setMovieRating(s.rating);
      if (s.synopsis) setMovieSynopsis(s.synopsis);
      if (s.posterUrl) setMoviePosterUrl(s.posterUrl);

      showMessage(
        "ok",
        `Fitxa autocompletada (${data.source}). Revisa o ajusta qualsevol camp abans de desar.`
      );
    } catch {
      showMessage("err", "Error de xarxa en cercar dades de la pel·lícula.");
    } finally {
      setIsAutofilling(false);
    }
  };

  const handleToggleMovieActive = async (movie: AdminMovie) => {
    const res = await fetch(`/api/movies/${movie.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !movie.isActive }),
    });
    if (res.ok) {
      await loadAllData(bookingSearch);
    }
  };

  const handleAdjustStock = async (productId: string, stockDelta: number) => {
    const res = await fetch(`/api/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockDelta }),
    });
    if (res.ok) {
      await loadAllData(bookingSearch);
    }
  };

  const handleSaveProductPrice = async (productId: string) => {
    const raw = productPriceEdits[productId] ?? "";
    const cents = eurInputToCents(raw);
    if (cents <= 0) {
      showMessage("err", "Introdueix un preu vàlid superior a 0 €.");
      return;
    }
    const res = await fetch(`/api/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priceCents: cents }),
    });
    if (res.ok) {
      showMessage("ok", `Preu actualitzat a ${formatCentsEUR(cents)}.`);
      await loadAllData(bookingSearch);
    }
  };

  const handleToggleProductAvailable = async (product: AdminProduct) => {
    const res = await fetch(`/api/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !product.isAvailable }),
    });
    if (res.ok) {
      await loadAllData(bookingSearch);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = eurInputToCents(newProductPriceEur);
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newProductName,
        category: newProductCategory,
        priceCents: cents,
        stock: Number(newProductStock),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showMessage("err", data.error ?? "No s'ha pogut crear el producte.");
      return;
    }
    setNewProductName("");
    showMessage("ok", `Producte "${data.product.name}" afegit a l'ambigú.`);
    await loadAllData(bookingSearch);
  };

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cinemaName: cinemaNameInput,
        cinemaLocation: cinemaLocationInput,
        generalPriceCents: eurInputToCents(generalPriceInput),
        spectatorDayPriceCents: eurInputToCents(spectatorPriceInput),
        specialPriceCents: eurInputToCents(specialPriceInput),
        spectatorDayOfWeek: Number(spectatorDayInput),
        applyToActiveSessions: applyPricesToActive,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showMessage("err", data.error ?? "No s'han pogut desar les tarifes.");
      return;
    }
    showMessage(
      "ok",
      applyPricesToActive
        ? "Tarifes globals actualitzades i aplicades a les sessions actives."
        : "Tarifes globals actualitzades."
    );
    await loadAllData(bookingSearch);
  };

  const handlePosSellTickets = async () => {
    if (!posSessionId || posSelectedSeatIds.length === 0) return;
    setPosSubmitting(true);
    setBannerMessage(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: posSessionId,
          seatIds: posSelectedSeatIds,
          customerName: posCustomerName.trim() || "Venda a Taquilla",
          paymentChannel: "BOX_OFFICE",
          products: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showMessage("err", data.error ?? "Error en emetre la venda a taquilla.");
        return;
      }
      setPosSelectedSeatIds([]);
      showMessage(
        "ok",
        `Venda a taquilla emesa (${data.booking.bookingCode}) — localitats bloquejades a l'instant.`
      );
      await Promise.all([
        loadPosSeatMap(posSessionId),
        loadAllData(bookingSearch),
      ]);
    } finally {
      setPosSubmitting(false);
    }
  };

  const handleBookingAction = async (
    bookingCode: string,
    action: "CHECK_IN" | "CANCEL"
  ) => {
    const res = await fetch(`/api/bookings/${encodeURIComponent(bookingCode)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      showMessage("err", data.error ?? "No s'ha pogut actualitzar la reserva.");
      return;
    }
    showMessage(
      "ok",
      action === "CHECK_IN"
        ? `Entrada ${bookingCode} validada a la porta.`
        : `Reserva ${bookingCode} anul·lada i butaques alliberades.`
    );
    await Promise.all([
      loadPosSeatMap(posSessionId),
      loadAllData(bookingSearch),
    ]);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-stone-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-orange-400" />
        Carregant consola privada d&apos;administració...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Capçalera */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-orange-400">
            <Sparkles className="h-3.5 w-3.5" />
            Mode Administrador Privat
          </span>
          <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">
            {settings.cinemaName} ({settings.cinemaLocation})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-stone-800 bg-[#16100d] p-1.5">
            {[
              { id: "STATS" as const, label: "Estadístiques", icon: BarChart3 },
              { id: "POS" as const, label: "Taquilla i QR", icon: Store },
              { id: "MOVIES" as const, label: "Cartellera", icon: Film },
              { id: "SESSIONS" as const, label: "Sessions", icon: CalendarPlus },
              { id: "BAR" as const, label: "Bar / Preus", icon: Coffee },
              { id: "PRICES" as const, label: "Tarifes", icon: Euro },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                    tab === item.id
                      ? "bg-[#ff4d00] font-bold text-white shadow-sm"
                      : "text-stone-300 hover:bg-stone-900 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-800 bg-[#16100d] px-3 py-2.5 text-xs font-medium text-stone-400 transition-colors hover:border-rose-500/40 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sortir
          </button>
        </div>
      </div>

      {bannerMessage && (
        <div
          className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
            bannerMessage.type === "ok"
              ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
              : "border-rose-500/40 bg-rose-950/30 text-rose-200"
          }`}
        >
          {bannerMessage.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{bannerMessage.text}</span>
        </div>
      )}

      {/* TAB 1: ESTADÍSTIQUES */}
      {tab === "STATS" && stats && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-5">
              <p className="text-xs uppercase tracking-wider text-stone-400">
                Ingressos Totals
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-orange-400">
                {formatCentsEUR(stats.kpis.totalRevenueCents)}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Taquilla: {formatCentsEUR(stats.kpis.ticketsRevenueCents)} · Bar:{" "}
                {formatCentsEUR(stats.kpis.barRevenueCents)}
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-5">
              <p className="text-xs uppercase tracking-wider text-stone-400">
                Localitats Venudes
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-white">
                {stats.kpis.totalTicketsSold}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                En {stats.kpis.totalBookings} operacions confirmades
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-5">
              <p className="text-xs uppercase tracking-wider text-stone-400">
                Canals (Web vs Taquilla)
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-white">
                {stats.kpis.onlineBookings} / {stats.kpis.boxOfficeBookings}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Online vs Venda directa a mostrador
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-5">
              <p className="text-xs uppercase tracking-wider text-stone-400">
                Validacions a Porta
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-400">
                {stats.kpis.checkedInBookings} / {stats.kpis.totalBookings}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Entrades escanejades / validades
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-5">
              <div className="mb-4 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-orange-400" />
                <h2 className="text-base font-semibold text-white">
                  Ocupació per Passi
                </h2>
              </div>
              <div className="space-y-3">
                {stats.sessionOccupancy.map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-stone-200">
                        {s.movieTitle} ·{" "}
                        <span className="text-stone-400">
                          {new Intl.DateTimeFormat("ca-ES", {
                            weekday: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(s.startsAt))}
                        </span>
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-stone-300">
                        {s.soldSeats}/{s.capacity} ({s.occupancyPct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-stone-800">
                      <div
                        className="h-full rounded-full bg-[#ff4d00] transition-all"
                        style={{
                          width: `${Math.max(s.soldSeats > 0 ? 3 : 0, s.occupancyPct)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-5">
                <h2 className="mb-3 text-base font-semibold text-white">
                  Articles Més Venuts al Bar
                </h2>
                {stats.topBarProducts.length === 0 ? (
                  <p className="text-xs text-stone-500">
                    Encara no hi ha vendes de bar registrades.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-sm">
                    {stats.topBarProducts.map((p) => (
                      <li
                        key={p.name}
                        className="flex items-center justify-between border-b border-stone-800/60 pb-2 last:border-0"
                      >
                        <span className="text-stone-200">{p.name}</span>
                        <span className="font-mono text-xs text-orange-300">
                          {p.quantity} uts · {formatCentsEUR(p.revenueCents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-5">
                <h2 className="mb-3 text-base font-semibold text-white">
                  Alertes d&apos;Estoc Baix (&le; 15 uts)
                </h2>
                {stats.lowStockProducts.length === 0 ? (
                  <p className="text-xs text-emerald-400">
                    Tot l&apos;inventari de l&apos;ambigú té prou estoc.
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {stats.lowStockProducts.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-orange-200"
                      >
                        <span>{p.name}</span>
                        <span className="font-mono font-bold">
                          {p.stock} uts
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TAQUILLA POS & VALIDACIÓ QR */}
      {tab === "POS" && (
        <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
          <div className="space-y-4 rounded-2xl border border-stone-800 bg-[#16100d] p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Taquilla Física (Venda Directa a Mostrador)
                </h2>
                <p className="text-xs text-stone-400">
                  Les butaques venudes aquí bloquegen la web a l&apos;instant.
                </p>
              </div>
              <select
                value={posSessionId}
                onChange={(e) => setPosSessionId(e.target.value)}
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
              >
                {sessions
                  .filter((s) => s.isActive)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.movie.title} ·{" "}
                      {new Intl.DateTimeFormat("ca-ES", {
                        weekday: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(s.startsAt))}{" "}
                      ({formatCentsEUR(s.priceCents)})
                    </option>
                  ))}
              </select>
            </div>

            <AuditoriumMap
              seats={posSeats}
              selectedSeatIds={posSelectedSeatIds}
              compact
              onToggleSeat={(seat) =>
                setPosSelectedSeatIds((prev) =>
                  prev.includes(seat.id)
                    ? prev.filter((id) => id !== seat.id)
                    : [...prev, seat.id]
                )
              }
            />

            <div className="flex flex-col gap-3 border-t border-stone-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={posCustomerName}
                onChange={(e) => setPosCustomerName(e.target.value)}
                placeholder="Nom / Nota taquilla"
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2 text-sm text-white focus:border-orange-500 focus:outline-none sm:w-60"
              />
              <button
                type="button"
                disabled={posSelectedSeatIds.length === 0 || posSubmitting}
                onClick={handlePosSellTickets}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-orange-500 disabled:opacity-40"
              >
                <Ticket className="h-4 w-4" />
                Emetre a Taquilla ({posSelectedSeatIds.length})
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-stone-800 bg-[#16100d] p-5">
            <div>
              <h2 className="text-base font-semibold text-white">
                Control d&apos;Accés (Validació QR) i Reserves
              </h2>
              <p className="text-xs text-stone-400">
                Cerca per localitzador (ALH-...), nom o correu electrònic.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadAllData(bookingSearch);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
                <input
                  type="text"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="ALH-DEMO-0001 o nom..."
                  className="w-full rounded-xl border border-stone-800 bg-[#0c0908] py-2 pl-9 pr-3 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
              >
                Cercar
              </button>
            </form>

            <div className="max-h-[620px] space-y-3 overflow-y-auto pr-1">
              {bookings.map((b) => {
                const ticketLabels = b.items
                  .filter((i) => i.itemType === "TICKET")
                  .map((i) =>
                    i.label.replace("Butaca ", "").replace("Espacio ", "")
                  );
                const isCancelled = b.status === "CANCELLED";

                return (
                  <div
                    key={b.id}
                    className="space-y-2.5 rounded-xl border border-stone-800 bg-[#0c0908]/75 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/reservas/${b.bookingCode}`}
                            className="font-mono text-sm font-bold text-orange-300 hover:underline"
                          >
                            {b.bookingCode}
                          </Link>
                          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300">
                            {b.paymentChannel === "BOX_OFFICE"
                              ? "Taquilla"
                              : "Web"}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-white">
                          {b.customerName}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          {b.session.movie.title} ·{" "}
                          {new Intl.DateTimeFormat("ca-ES", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(b.session.startsAt))}
                        </p>
                      </div>

                      <span className="font-mono text-sm font-semibold text-white">
                        {formatCentsEUR(b.totalCents)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/70 pt-2">
                      <span className="font-mono text-[11px] text-stone-400">
                        {ticketLabels.join(", ")}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {isCancelled ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-rose-400">
                            <XCircle className="h-3.5 w-3.5" />
                            Anul·lada
                          </span>
                        ) : b.checkedInAt ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Validada
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleBookingAction(b.bookingCode, "CHECK_IN")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/30"
                          >
                            <QrCode className="h-3 w-3" />
                            Validar
                          </button>
                        )}

                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() =>
                              handleBookingAction(b.bookingCode, "CANCEL")
                            }
                            className="rounded-lg border border-rose-500/30 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/50"
                          >
                            Anul·lar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CARTELLERA (CREAR, AUTOCOMPLETAR I EDITAR PEL·LÍCULES) */}
      {tab === "MOVIES" && (
        <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
          <form
            onSubmit={handleSaveMovie}
            className="h-fit space-y-3.5 rounded-2xl border border-orange-500/20 bg-[#16100d] p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                {editingMovieId
                  ? "Editar Pel·lícula"
                  : "Afegir Pel·lícula a Cartellera"}
              </h2>
              {editingMovieId && (
                <button
                  type="button"
                  onClick={resetMovieForm}
                  className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel·lar
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={movieTitle}
                  onChange={(e) => setMovieTitle(e.target.value)}
                  placeholder="Títol (ex. Oppenheimer, Del revés 2...)"
                  className="min-w-0 flex-1 rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isAutofilling}
                  onClick={handleAutofillMovie}
                  title="Omplir director, durada, repartiment, sinopsi i pòster automàticament"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-orange-500/50 bg-[#ff4d00]/20 px-3 py-2 text-xs font-semibold text-orange-200 transition-colors hover:bg-[#ff4d00] hover:text-white disabled:opacity-50"
                >
                  {isAutofilling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" />
                  )}
                  Autocompletar
                </button>
              </div>
              <p className="text-[11px] text-stone-400">
                Escriu un títol i prem <strong>Autocompletar</strong> per omplir
                la fitxa automàticament (o edita qualsevol camp).
              </p>
            </div>

            <input
              type="text"
              value={movieOriginalTitle}
              onChange={(e) => setMovieOriginalTitle(e.target.value)}
              placeholder="Títol original / any (opcional)"
              className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={movieGenre}
                onChange={(e) => setMovieGenre(e.target.value)}
                placeholder="Gènere"
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
              <input
                type="number"
                min={30}
                required
                value={movieDuration}
                onChange={(e) => setMovieDuration(e.target.value)}
                placeholder="Minuts"
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={movieRating}
                onChange={(e) => setMovieRating(e.target.value)}
                placeholder="Qualificació (TP, +12)"
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
              <input
                type="text"
                required
                value={movieDirector}
                onChange={(e) => setMovieDirector(e.target.value)}
                placeholder="Director/a"
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
            </div>
            <input
              type="text"
              value={movieCast}
              onChange={(e) => setMovieCast(e.target.value)}
              placeholder="Repartiment principal"
              className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
            />
            <div className="flex items-center gap-3">
              <input
                type="url"
                value={moviePosterUrl}
                onChange={(e) => setMoviePosterUrl(e.target.value)}
                placeholder="URL del pòster (https://...)"
                className="min-w-0 flex-1 rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
              {moviePosterUrl && (
                <Image
                  src={moviePosterUrl}
                  alt="Vista prèvia pòster"
                  width={36}
                  height={48}
                  className="h-12 w-9 shrink-0 rounded border border-stone-700 object-cover"
                />
              )}
            </div>
            <textarea
              required
              rows={3}
              value={movieSynopsis}
              onChange={(e) => setMovieSynopsis(e.target.value)}
              placeholder="Sinopsi..."
              className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-500"
            >
              {editingMovieId ? (
                <>
                  <Save className="h-4 w-4" />
                  Desar Canvis
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Afegir Pel·lícula
                </>
              )}
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-stone-800 bg-[#16100d] p-5">
            <h2 className="text-base font-semibold text-white">
              Catàleg de Pel·lícules ({movies.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {movies.map((m) => (
                <div
                  key={m.id}
                  className="flex gap-3.5 rounded-xl border border-stone-800 bg-[#0c0908]/75 p-3.5"
                >
                  <Image
                    src={m.posterUrl}
                    alt={m.title}
                    width={80}
                    height={112}
                    className="h-28 w-20 shrink-0 rounded-lg border border-stone-800 object-cover"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">
                          {m.title}
                        </h3>
                        <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">
                          {m.rating}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone-400">
                        {m.genre} · {m.durationMinutes} min
                      </p>
                      <p className="text-[11px] text-stone-500">{m.director}</p>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditMovie(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-2.5 py-1 text-xs text-stone-200 hover:bg-stone-800"
                      >
                        <Pencil className="h-3 w-3" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleMovieActive(m)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          m.isActive
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-stone-800 text-stone-400"
                        }`}
                      >
                        {m.isActive ? "Activa" : "Oculta"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PROGRAMACIÓ DE SESSIONS */}
      {tab === "SESSIONS" && (
        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          <form
            onSubmit={handleCreateSession}
            className="h-fit space-y-4 rounded-2xl border border-stone-800 bg-[#16100d] p-5"
          >
            <h2 className="text-base font-semibold text-white">
              Programar Nou Passi
            </h2>
            <p className="text-xs text-stone-400">
              Admet sessions habituals (Dv–Dl) i passis especials qualsevol dia
              de la setmana.
            </p>

            <div>
              <label className="mb-1 block text-xs text-stone-300">
                Pel·lícula
              </label>
              <select
                required
                value={newSessionMovieId}
                onChange={(e) => setNewSessionMovieId(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              >
                {movies.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.durationMinutes} min)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-stone-300">
                Data i hora d&apos;inici
              </label>
              <input
                type="datetime-local"
                required
                value={newSessionDateTime}
                onChange={(e) => handleSessionDateChange(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-stone-300">
                  Tarifa
                </label>
                <select
                  value={newSessionTariff}
                  onChange={(e) =>
                    setNewSessionTariff(e.target.value as TariffKind)
                  }
                  className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-xs text-white"
                >
                  <option value="GENERAL">
                    General ({formatCentsEUR(settings.generalPriceCents)})
                  </option>
                  <option value="SPECTATOR_DAY">
                    Dia Espectador (
                    {formatCentsEUR(settings.spectatorDayPriceCents)})
                  </option>
                  <option value="SPECIAL">
                    Sessió Especial (
                    {formatCentsEUR(settings.specialPriceCents)})
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-stone-300">
                  Tipus
                </label>
                <select
                  value={newSessionKind}
                  onChange={(e) =>
                    setNewSessionKind(
                      e.target.value as AdminSession["sessionKind"]
                    )
                  }
                  className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-xs text-white"
                >
                  <option value="REGULAR">Habitual</option>
                  <option value="EXTRAORDINARY">Extraordinària</option>
                  <option value="MATINEE">Matinal</option>
                  <option value="LATE_NIGHT">Sessió Golfa</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-stone-300">
                Idioma / Format
              </label>
              <select
                value={newSessionFormat}
                onChange={(e) => setNewSessionFormat(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              >
                <option value="2D Català (Subt.)">2D Català (Subt.)</option>
                <option value="2D Castellà">2D Castellà</option>
                <option value="2D VOSE (Anglès)">2D VOSE (Anglès)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-stone-300">
                Nota opcional
              </label>
              <input
                type="text"
                value={newSessionNotes}
                onChange={(e) => setNewSessionNotes(e.target.value)}
                placeholder="Ex. Passi especial amb col·loqui"
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-500"
            >
              <Plus className="h-4 w-4" />
              Afegir Sessió a la Sala
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-stone-800 bg-[#16100d] p-5">
            <h2 className="text-base font-semibold text-white">
              Calendari de Sessions ({sessions.length})
            </h2>
            <p className="text-xs text-stone-400">
              Fes clic a l&apos;etiqueta de tarifa per canviar entre General, Dia
              de l&apos;Espectador i Sessió Especial.
            </p>
            <div className="space-y-2.5">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
                    s.isActive
                      ? "border-stone-800 bg-[#0c0908]/75"
                      : "border-stone-900 bg-[#0c0908]/30 opacity-50"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-white">
                        {s.movie.title}
                      </span>
                      <span className="rounded bg-stone-800 px-2 py-0.5 text-[10px] text-stone-300">
                        {s.format}
                      </span>
                      <span className="rounded bg-stone-800 px-2 py-0.5 text-[10px] text-stone-400">
                        {s.sessionKind}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-400">
                      {new Intl.DateTimeFormat("ca-ES", {
                        weekday: "long",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(s.startsAt))}{" "}
                      · Ocupació: {s.occupancy.occupiedCount}/
                      {s.occupancy.totalCount}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCycleTariff(s)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        s.tariffType === "SPECTATOR_DAY"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : s.tariffType === "SPECIAL"
                            ? "bg-purple-500/15 text-purple-200"
                            : "bg-orange-500/15 text-orange-300"
                      }`}
                    >
                      {TARIFF_LABELS[s.tariffType]} (
                      {formatCentsEUR(s.priceCents)})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteOrDisableSession(s)}
                      className="rounded-lg border border-stone-800 p-1.5 text-stone-400 hover:border-rose-500/40 hover:text-rose-300"
                      title="Eliminar o desactivar sessió"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: BAR / AMBIGÚ */}
      {tab === "BAR" && (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <form
            onSubmit={handleCreateProduct}
            className="h-fit space-y-3.5 rounded-2xl border border-stone-800 bg-[#16100d] p-5"
          >
            <h2 className="text-base font-semibold text-white">
              Nou Producte Individual
            </h2>
            <p className="text-xs text-stone-400">
              Articles unitaris d&apos;ambigú (sense combos).
            </p>
            <input
              type="text"
              required
              value={newProductName}
              onChange={(e) => setNewProductName(e.target.value)}
              placeholder="Ex. Bossa única crispetes"
              className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
            />
            <select
              value={newProductCategory}
              onChange={(e) =>
                setNewProductCategory(
                  e.target.value as AdminProduct["category"]
                )
              }
              className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
            >
              <option value="POPCORN">Crispetes</option>
              <option value="DRINK">Beguda / Cervesa / Aigua</option>
              <option value="CANDY">Llaminadures</option>
              <option value="SNACK">Snack petit</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newProductPriceEur}
                onChange={(e) => setNewProductPriceEur(e.target.value)}
                placeholder="Preu EUR (2.00)"
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
              <input
                type="number"
                min={0}
                required
                value={newProductStock}
                onChange={(e) => setNewProductStock(e.target.value)}
                placeholder="Estoc inicial"
                className="rounded-xl border border-stone-800 bg-[#0c0908] px-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-500"
            >
              <Plus className="h-4 w-4" />
              Afegir al Bar
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-stone-800 bg-[#16100d] p-5">
            <h2 className="text-base font-semibold text-white">
              Preus i Estoc del Bar ({products.length} articles)
            </h2>
            <div className="space-y-2.5">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-stone-800 bg-[#0c0908]/75 p-3.5 lg:flex-row lg:items-center"
                >
                  <div>
                    <span className="font-medium text-white">{p.name}</span>
                    <p className="text-xs text-stone-500">{p.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={productPriceEdits[p.id] ?? ""}
                        onChange={(e) =>
                          setProductPriceEdits((prev) => ({
                            ...prev,
                            [p.id]: e.target.value,
                          }))
                        }
                        className="w-20 rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-right font-mono text-xs text-orange-300"
                        aria-label={`Preu de ${p.name}`}
                      />
                      <span className="text-xs text-stone-400">€</span>
                      <button
                        type="button"
                        onClick={() => handleSaveProductPrice(p.id)}
                        className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-2 py-1 text-[11px] font-medium text-orange-300 hover:bg-orange-500/20"
                      >
                        Desar
                      </button>
                    </div>

                    <span
                      className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold ${
                        p.stock <= 10
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-stone-800 text-stone-200"
                      }`}
                    >
                      Estoc: {p.stock}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAdjustStock(p.id, -1)}
                      className="rounded-lg border border-stone-800 px-2 py-1 font-mono text-xs text-stone-300 hover:bg-stone-800"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustStock(p.id, 10)}
                      className="rounded-lg border border-stone-800 px-2 py-1 font-mono text-xs text-orange-300 hover:bg-stone-800"
                    >
                      +10
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleProductAvailable(p)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                        p.isAvailable
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-stone-800 text-stone-400"
                      }`}
                    >
                      {p.isAvailable ? "Visible" : "Ocult"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: TARIFES GLOBALS DEL CINEMA */}
      {tab === "PRICES" && (
        <form
          onSubmit={handleSaveGlobalSettings}
          className="max-w-2xl space-y-5 rounded-2xl border border-stone-800 bg-[#16100d] p-6"
        >
          <div>
            <h2 className="text-lg font-semibold text-white">
              Tarifes Oficials i Identitat del Cinema
            </h2>
            <p className="mt-1 text-xs text-stone-400">
              Modifica aquí els preus base de les entrades. Pots aplicar-los
              automàticament a totes les sessions futures actives.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-stone-300">
                Nom del cinema
              </label>
              <input
                type="text"
                required
                value={cinemaNameInput}
                onChange={(e) => setCinemaNameInput(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-stone-300">
                Població / Ubicació
              </label>
              <input
                type="text"
                required
                value={cinemaLocationInput}
                onChange={(e) => setCinemaLocationInput(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs text-stone-300">
                Entrada General (€)
              </label>
              <input
                type="text"
                required
                value={generalPriceInput}
                onChange={(e) => setGeneralPriceInput(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2.5 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-emerald-300">
                Dia de l&apos;Espectador (€)
              </label>
              <input
                type="text"
                required
                value={spectatorPriceInput}
                onChange={(e) => setSpectatorPriceInput(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2.5 font-mono text-sm text-emerald-300"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-purple-300">
                Sessió Especial (€)
              </label>
              <input
                type="text"
                required
                value={specialPriceInput}
                onChange={(e) => setSpecialPriceInput(e.target.value)}
                className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2.5 font-mono text-sm text-purple-200"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-stone-300">
              Dia setmanal habitual del Dia de l&apos;Espectador
            </label>
            <select
              value={spectatorDayInput}
              onChange={(e) => setSpectatorDayInput(e.target.value)}
              className="w-full rounded-xl border border-stone-800 bg-[#0c0908] px-3.5 py-2.5 text-sm text-white sm:w-64"
            >
              <option value="1">Dilluns</option>
              <option value="2">Dimarts</option>
              <option value="3">Dimecres</option>
              <option value="4">Dijous</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-stone-300">
            <input
              type="checkbox"
              checked={applyPricesToActive}
              onChange={(e) => setApplyPricesToActive(e.target.checked)}
              className="h-4 w-4 rounded border-stone-700 bg-[#0c0908] accent-[#ff4d00]"
            />
            Actualitzar també el preu de les sessions futures ja programades
          </label>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#ff4d00] px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-500"
          >
            <Save className="h-4 w-4" />
            Desar Tarifes i Ajustos
          </button>
        </form>
      )}
    </div>
  );
}
