# Cine Alhambra (La Garriga) — Simulador de Taquilla y Gestión de Sala Única

> **Aviso importante (Proyecto de Portfolio):** Esta aplicación es un **proyecto personal de ingeniería informática para portfolio**, inspirado en la operativa real de un cine independiente de sala única. **No es el sistema oficial ni está conectado a la taquilla real del cine**: la cartelera y las reservas son datos de demostración, y el pago está simulado (no realiza cargos reales).

Aplicación web full-stack con arquitectura Next.js + Prisma + SQLite que modela dos perfiles separados:

1. **Perfil Cliente (Público):** Consulta de cartelera de demostración por semanas (*Aquesta setmana* / *Setmana vinent*), selección de horarios, mapa interactivo de las 257 localidades (`253` butacas + `4` plazas PMR), bloqueo temporal de 5 minutos, artículos individuales de bar y entrada digital QR sin exposición pública de datos personales.
2. **Perfil Administrador (Privado — protegido por sesión HMAC):** Acceso restringido (`/admin/login` con rate limiting por IP) para editar cartelera (con autocompletado Wikipedia/Wikidata/Gemini), ajustar tarifas (`General`, `Dia de l'Espectador`, `Sessió Especial`), gestionar precios y stock del bar, vender en Taquilla Física (POS) y validar entradas QR en puerta de forma atómica.

---

## Arquitectura

```mermaid
flowchart LR
  C["Cliente Web (React / Next.js UI)"] -->|HTTP JSON| API["Route Handlers (/api/locks, /api/bookings, /api/sessions, /api/auth)"]
  A["Admin Privado (/admin + cookie HMAC)"] -->|HTTP JSON + Cookie| API
  API --> SVC["Capa de Dominio (cinema-service.ts, payment.ts, admin-auth.ts, rate-limit.ts)"]
  SVC -->|Transacciones ACID + Retry SQLite| PRISMA["Prisma ORM (connection_limit=1, WAL, busy_timeout)"]
  PRISMA --> DB[("SQLite (dev.db / test.db)")]
```

---

## Decisiones Técnicas

- **Transacciones ACID + restricciones únicas compuestas + bloqueo de 5 minutos:**
  - Al avanzar al pago (`POST /api/locks`), se purgan los `SeatLock` caducados y se insertan bloqueos con TTL de `300` segundos respaldados por `@@unique([sessionId, seatId])`. Si dos usuarios compiten por la misma butaca en el mismo milisegundo, Prisma captura `P2002` y devuelve `409 Conflict`.
  - En `BookingItem`, la restricción `@@unique([sessionId, seatId])` aprovecha que SQL permite múltiples filas con `seatId = NULL` (productos de bar) mientras bloquea a nivel de motor dos entradas confirmadas sobre una misma butaca y sesión.
  - Al confirmar (`POST /api/bookings`), se verifica que el `lockToken` siga vigente, se decrementa el stock del bar condicionalmente (`stock >= quantity`) y se consumen los bloqueos en una única transacción atómica.
  - El check-in en puerta (`PATCH /api/bookings/[code]`) usa `updateMany` con `checkedInAt: null` y validación de fecha de la sesión para evitar dobles validaciones concurrentes.
- **Por qué SQLite y cómo se resolvió su concurrencia:**
  - Elegido para ejecución local inmediata sin infraestructura externa (`npx prisma db push && npx prisma db seed`) y tests de integración reproducibles (`test.db`).
  - Bajo carga concurrente (20 peticiones simultáneas), SQLite con múltiples conexiones producía bloqueos (`P1008` / `SQLITE_BUSY`). Se resolvió serializando escrituras con `connection_limit=1` en el datasource, `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000` y reintentos cortos con backoff (`withSqliteRetry`).
  - **Límite conocido:** SQLite admite un único escritor simultáneo en un solo nodo; para escalar horizontalmente en producción se migraría a PostgreSQL.
- **Seguridad y privacidad:**
  - La vista pública de entradas (`GET /api/bookings/[code]` y `/reservas/[code]`) omite `customerName`, `customerEmail` y `customerPhone`; los datos personales solo se entregan al administrador autenticado.
  - En producción (`NODE_ENV=production`), la aplicación exige `ADMIN_PASSWORD` y `ADMIN_AUTH_SECRET` sin secretos por defecto en código, y `/api/auth/login` aplica límite de intentos por IP (`429 Too Many Requests`).
  - El pago pasa por un adaptador aislado (`src/lib/payment.ts`) con implementación simulada y aviso explícito en pantalla (`Pagament simulat — no es cobra res`).

---

## Cómo Ejecutar los Tests y Verificaciones

Los tests de integración usan **Vitest** contra una base SQLite aislada (`prisma/test.db`) que se recrea y siembra automáticamente antes de cada ejecución sin tocar `prisma/dev.db`:

```bash
# Instalar dependencias
npm install

# Generar cliente Prisma y preparar BD local de desarrollo
npx prisma generate
npx prisma db push
npx prisma db seed

# Verificaciones de calidad
npm run lint
npm run typecheck
npm test
```

La suite cubre concurrencia de 20 bloqueos simultáneos (`1×201` y `19×409`), reservas sin bloqueo (`409`), concurrencia de stock en barra, sesiones iniciadas, check-in atómico doble / fuera de fecha, cancelación y liberación de butacas, expiración de bloqueos, rate limiting de login, privacidad de PII en reservas y persistencia del pago simulado.

---

## Capturas / Demo

Añade las capturas o GIFs de demostración en `docs/screenshots/`:

- Cartelera semanal y portada: `docs/screenshots/01-cartellera.png`
- Selección de butacas sobre plano real 2D: `docs/screenshots/02-sala-butaques.png`
- Checkout con bloqueo de 5 min y pago simulado: `docs/screenshots/03-checkout-simulat.png`
- Entrada digital QR y panel privado Admin/POS: `docs/screenshots/04-entrada-qr-admin.png`

---

## Limitaciones Conocidas y Siguientes Pasos

- **Pago real:** Sustituir `SimulatedPaymentProvider` en [`src/lib/payment.ts`](./src/lib/payment.ts) por Stripe o Redsys confirmando la reserva mediante webhook firmado en servidor antes de emitir entradas.
- **Base de datos en producción:** Migrar el `provider` de Prisma de `sqlite` a **PostgreSQL** (Neon / Supabase / RDS) para soportar despliegue serverless/multi-instancia y backups automáticos.
- **Correos de confirmación:** Integrar envío transaccional (p. ej. Resend) con la entrada QR adjunta tras confirmar el pago.
- **Rate limiting distribuido y cuentas Admin:** Mover el contador en memoria de `src/lib/rate-limit.ts` a Redis/Upstash en entornos multi-instancia y añadir usuarios administradores en BD con hash Argon2/bcrypt.
- **Accesibilidad:** Auditar navegación completa por teclado, foco visible y lectores de pantalla (`aria-live`) en el plano interactivo de 257 localidades.

---

## Puesta en Marcha Local

```bash
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npx prisma db seed
npm run dev
```

- **Web pública:** `http://localhost:3000`
- **Entrada QR de demostración:** `http://localhost:3000/reservas/ALH-DEMO-0001`
- **Panel privado Admin:** `http://localhost:3000/admin` (contraseña de ejemplo en `.env.example`: `alhambra2026`)
