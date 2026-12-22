# Cine Alhambra (La Garriga) — Plataforma Web Oficial de Taquilla y Gestión

Aplicación web full-stack desarrollada para simular la digitalización completa de un cine real de **sala única en La Garriga (253 butacas + 4 espacios PMR)**. Separa claramente dos perfiles:

1. **Perfil Cliente (Público):** Consulta de cartelera real, filtro por fechas y tarifas, selección interactiva de localidades sobre el plano arquitectónico exacto de la sala, bloqueo temporal anti-concurrencia de 5 minutos, reserva de artículos individuales del bar y emisión de entrada digital con código QR.
2. **Perfil Administrador (Privado — protegido por sesión HMAC):** Acceso restringido (`/admin/login`) para editar cartelera (títulos, sinopsis, pósters), modificar tarifas globales (`General`, `Día del Espectador`, `Sesión Especial`), ajustar precios y stock del bar, operar la **Taquilla Física (POS)** y validar códigos QR en puerta.

---

## Características Principales

- **Plano Arquitectónico Real (257 Localidades):**
  - **Bloque Izquierdo Principal:** 19 filas × 7 butacas (`133`).
  - **Bloque Izquierdo Trasero:** 2 filas × 4 butacas pegadas a pared izquierda (`8`).
  - **Bloque Derecho Superior:** 11 filas × 7 butacas (`77`).
  - **Pasillo Accesible PMR:** `4` espacios reservados para silla de ruedas (`PMR-1` a `PMR-4`) en el pasillo transversal derecho.
  - **Bloque Derecho Inferior:** 5 filas × 7 butacas (`35`), ubicado sobre la zona de `Baño`, con **Entrada Principal trasera** detrás de todas las localidades.
- **Tarifas Reales Configurables desde Admin:**
  - **Entrada General:** `8,00 €`
  - **Día del Espectador:** `5,00 €`
  - **Sesión Especial:** `10,00 €`
- **Bar / Ambigú (Productos Individuales sin Combos y con Stock Atómico):**
  - Bolsa única palomitas (`2,00 €`), Bolsa chuches (`2,00 €`), Snack pequeño (`1,00 €`), Botella de agua (`2,00 €`), Refresco (`2,50 €`) y Cerveza (`3,00 €`).
  - Precios y stock editables en vivo desde `/admin`, con descuento condicional atómico (`stock >= quantity`) dentro de la transacción de compra (`POST /api/bookings`).
- **Control de Concurrencia (`LOCKED` 5 minutos):**
  - Al avanzar al pago (`POST /api/locks`), las localidades quedan bloqueadas transaccionalmente durante **300 segundos** con cuenta atrás visible (`MM:SS`) y limpieza automática de bloqueos caducados.
  - Restricciones únicas en SQLite (`@@unique([sessionId, seatId])` en `SeatLock` y `BookingItem`) para impedir la doble venta simultánea.
- **Entrada Digital con Código QR (`ALH-XXXX-XXXX`):**
  - Generación de QR SVG escaneable, resumen de localidades y bar, y vista imprimible/PDF.

---

## Stack Tecnológico

- **Framework:** Next.js 15 (App Router) · React 19
- **Lenguaje:** TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Estilos e Iconos:** Tailwind CSS v4 · Lucide React · QRCode SVG
- **Persistencia:** Prisma ORM + SQLite
- **Seguridad Admin:** Cookie `HttpOnly` firmada con HMAC-SHA256 (`src/lib/admin-auth.ts`)

---

## Puesta en Marcha Local

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno (.env)
cp .env.example .env

# 3. Generar cliente Prisma y crear base de datos SQLite
npx prisma generate
npx prisma db push

# 4. Cargar las 257 localidades, ciclo Alfred Hitchcock, bar y reservas demo
npx prisma db seed

# 5. Arrancar servidor de desarrollo
npm run dev
```

- **Web pública:** `http://localhost:3000`
- **Entrada QR demo:** `http://localhost:3000/reservas/ALH-DEMO-0001`
- **Panel privado Admin:** `http://localhost:3000/admin` (contraseña por defecto en `.env`: `alhambra2026`, cámbiala antes de desplegar).

---

## Autor

Desarrollado por **Marc** · Proyecto de portfolio inspirado en la operativa real del **Cine Alhambra (La Garriga)**.  
Consulta [`SPEC.md`](./SPEC.md) para revisar la arquitectura, el mapa de 257 localidades y el modelo relacional completo.
