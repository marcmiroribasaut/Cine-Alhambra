# SPEC.md — Plataforma Web de Gestión y Venta de Entradas (Cine de Sala Única)

> **Proyecto:** Cine Alhambra (La Garriga) — Plataforma de Taquilla Online, Bar/Ambigú y Gestión Privada de Sala Única (**253 butacas + 4 plazas PMR = 257 localidades**)  
> **Versión:** 1.3.0 (Dos perfiles: Público / Admin Privado + Tarifas y Bar reales)  
> **Stack:** Next.js (App Router) · TypeScript Estricto · Tailwind CSS · Lucide Icons · Prisma ORM · SQLite

---

## 1. Visión General y Objetivos

Plataforma web integral con acabado de producción para un cine independiente de **sala única (253 localidades según plano real de sala)**. El sistema resuelve tanto la experiencia de compra del espectador (cartelera, selección interactiva de butacas fiel al plano arquitectónico asimétrico con bloqueo temporal anti-concurrencia, reserva opcional de productos del bar y emisión de entrada digital) como la operación diaria desde administración (programación de sesiones habituales y extraordinarias, gestión de tarifas, control de inventario del bar y monitorización de aforo).

### Principios de Diseño UI/UX
- **Estética Oscura Cinematográfica:** Paleta profunda (`#09090B` / `#111115`), acentos ámbar/dorado cálido (`#F59E0B`) inspirados en la iluminación de sala y estados semánticos claros de alto contraste para el plano de butacas (disponible, seleccionada, bloqueada temporalmente, vendida y PMR).
- **Fidelidad Espacial al Plano Real:** El renderizado en cuadrícula refleja los 4 bloques reales, el pasillo central vertical, el pasillo transversal derecho, el pasillo/acceso trasero izquierdo y la ubicación de los aseos (`Baño`) bajo el bloque derecho inferior.
- **Transparencia en Tiempo Real:** Cuenta atrás visible de **5:00 minutos** desde el instante en que las butacas pasan a estado `LOCKED` al avanzar al pago.

---

## 2. Arquitectura del Sistema

### 2.1 Stack Tecnológico
| Capa | Tecnología | Propósito |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | SSR/RSC para cartelera y sesiones, Route Handlers (`/api/*`) para transacciones atómicas |
| **Lenguaje** | TypeScript (`strict: true`) | Seguridad de tipos end-to-end entre UI, API y capa Prisma |
| **Estilos e Iconografía** | Tailwind CSS + Lucide React | Diseño responsivo oscuro cinematográfico e iconos vectoriales consistentes |
| **ORM y Persistencia** | Prisma ORM + SQLite | Modelado relacional normalizado con transacciones ACID y ejecución local inmediata |

### 2.2 Estructura de Directorios Planificada
```text
c:\projecte CINE/
├── prisma/
│   ├── schema.prisma          # Esquema relacional (7 modelos + enums)
│   └── seed.ts                # Semilla programática (253 butacas reales, películas, sesiones, bar)
├── src/
│   ├── app/
│   │   ├── globals.css        # Variables de tema oscuro cinematográfico y utilidades Tailwind
│   │   ├── layout.tsx         # Layout raíz, tipografía y metadatos
│   │   ├── page.tsx           # Cartelera principal y próximos pases
│   │   ├── sesiones/[id]/     # Selección interactiva de butacas (plano 2D real) + bar + checkout 5 min
│   │   ├── reservas/[code]/   # Confirmación y entrada digital descargable/imprimible
│   │   ├── admin/             # Panel de gestión (películas, sesiones, tarifas, bar, reservas)
│   │   └── api/
│   │       ├── sessions/      # Listado, detalle con mapa de ocupación y creación (admin)
│   │       ├── locks/         # Adquisición, renovación y liberación de SeatLock (5 min)
│   │       ├── bookings/      # Confirmación transaccional de reserva + decremento de stock
│   │       └── products/      # Catálogo del bar y actualización de stock (admin)
│   └── lib/
│       ├── prisma.ts          # Singleton de PrismaClient para Next.js
│       ├── cinema-layout.ts   # Definición canónica de las 253 butacas, zonas, pasillos y baño
│       └── pricing.ts         # Reglas de tarifas (General / Día del Espectador) y formateo EUR
├── next.config.ts
├── tsconfig.json
├── package.json
└── SPEC.md
```

---

## 3. Reglas de Negocio

### 3.1 Sala Única de 253 Butacas + 4 Plazas PMR (257 Localidades)
- La sala única sigue exactamente la distribución asimétrica en **4 bloques de butacas**, un pasillo central, un pasillo transversal derecho habilitado para sillas de ruedas, la puerta grande de **Entrada Principal** detrás de todas las filas y la zona de aseos (`Baño`):
  - **Bloque Izquierdo Principal (`LEFT_MAIN`):** 19 filas × 7 butacas = **133 localidades**.
  - **Bloque Izquierdo Trasero (`LEFT_REAR`):** 2 filas × 4 butacas = **8 localidades** (pegadas a la pared izquierda).
  - **Bloque Derecho Superior (`RIGHT_FRONT`):** 11 filas × 7 butacas = **77 localidades**.
  - **Pasillo Accesible PMR (`RIGHT_PMR_AISLE`):** **4 espacios PMR** (`PMR-1` a `PMR-4`) situados en el pasillo transversal del bloque derecho (`gridRow 12`, junto al pasillo central).
  - **Bloque Derecho Inferior (`RIGHT_REAR`):** 5 filas × 7 butacas = **35 localidades** (ubicado sobre la zona de `Baño`).
  - **Total:** `253` butacas fijas estándar + `4` espacios PMR = **257 localidades reservables**.

### 3.2 Programación Flexible
- **Programación habitual:** Sesiones regulares de **viernes a lunes**.
- **Programación extraordinaria:** Desde administración se puede crear cualquier sesión en **cualquier día de la semana** (martes a jueves, matinales o sesiones golfa):
  - `REGULAR` · `EXTRAORDINARY` · `MATINEE` · `LATE_NIGHT`.
- Validación de solapamiento: Al programar una sesión en sala única, la API verifica que el rango `[startsAt, endsAt]` no se solape con otra sesión activa.

### 3.3 Tarifas Simples y Configurables (`CinemaSettings`)
Tres tipos de tarifa configurables globalmente desde `/admin` (y por sesión individual):
1. **`GENERAL` ("Entrada General"):** Por defecto **8,00 €** (`800` céntimos).
2. **`SPECTATOR_DAY` ("Día del Espectador"):** Aplicada habitualmente los **lunes** (**5,00 €** / `500` céntimos).
3. **`SPECIAL` ("Sesión Especial"):** Eventos, ciclos o pases especiales (**10,00 €** / `1000` céntimos).

### 3.4 Bar / Ambigú (Productos Individuales sin Combos)
- Productos individuales (palomitas pequeñas/grandes, refrescos, agua, golosinas) con cantidades unitarias (`>= 1`) y **sin combos**.
- Control estricto de `stock` con descuento atómico dentro de la transacción de compra.

### 3.5 Control de Concurrencia (`LOCKED` — 5 minutos)
1. Al pasar al pago (`POST /api/locks`), se purgan los bloqueos caducados de la sesión, se valida disponibilidad y se crean registros `SeatLock` con `expiresAt = now + 5 minutos` (`300` s) vinculados al `lockToken` del usuario.
2. El resto de usuarios ven esas butacas en estado **`LOCKED`**. El propietario visualiza una cuenta atrás en vivo (`MM:SS`).
3. Al confirmar (`POST /api/bookings`), se valida el `lockToken` vigente, se registran `Booking` + `BookingItem` (`@@unique([sessionId, seatId])`), se descuenta stock del bar y se liberan los `SeatLock`.

---

## 4. Esquema de Base de Datos (Prisma + SQLite)

Modelos normalizados definidos en [`prisma/schema.prisma`](file:///c:/projecte%20CINE/prisma/schema.prisma):

```text
Movie 1 ──< Session 1 ──< SeatLock >── 1 Seat
               │                           ▲
               │                           │
               └──< Booking 1 ──< BookingItem >── (opcional) Product
```

- **`Seat`** incorpora `zone` (`LEFT_MAIN | LEFT_REAR | RIGHT_FRONT | RIGHT_PMR_AISLE | RIGHT_REAR`), `block` (`LEFT | RIGHT`), `gridRow` (`1..22`) y `gridCol` (`1..15`) para posicionar cada localidad con exactitud respecto al pasillo central (`col 8`), el pasillo transversal PMR (`row 12`), la entrada principal trasera y el área de `Baño` (`rows 18..22, cols 9..15`).
- **`Booking`** incluye `paymentChannel` (`ONLINE | BOX_OFFICE`) y `checkedInAt` para soportar tanto compras web como venta directa en taquilla y validación QR en puerta.

---

## 5. Mapa Exacto de las 253 Butacas (Croquis Real)

### 5.1 Resumen por Bloques y Zonas

| Zona (`SeatZone`) | Bloque | Filas (Etiquetas) | Ancho | Localidades | PMR | Ubicación en Cuadrícula (`gridRow` × `gridCol`) |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| **`LEFT_MAIN`** | Izquierdo | 19 filas (`F1`–`F19`) | 7 | **133** | 0 | Filas `1..19`, Cols `1..7` |
| **`LEFT_REAR`** | Izquierdo | 2 filas (`F20`–`F21`) | 4 | **8** | 0 | Filas `21..22`, Cols `1..4` (pegado a pared izq.) |
| **`RIGHT_FRONT`** | Derecho | 11 filas (`F1`–`F11`) | 7 | **77** | 0 | Filas `1..11`, Cols `9..15` |
| **`RIGHT_PMR_AISLE`** | Derecho | Pasillo PMR (`PMR`) | 4 | **4** | **4** (`PMR-1`..`PMR-4`) | Fila `12`, Cols `9..12` (espacio silla de ruedas) |
| **`RIGHT_REAR`** | Derecho | 5 filas (`F13`–`F17`) | 7 | **35** | 0 | Filas `13..17`, Cols `9..15` (tras pasillo PMR) |
| **Total Sala** | — | **21 filas + pasillo PMR** | — | **257** | **4** | `15` columnas × `22` filas + `Entrada Principal` trasera |

### 5.2 Convención de Códigos y Numeración
- **Formato de código:** `F{fila}-{asiento}` (ejemplo: `F1-1`, `F11-14`, `F17-10`, `F21-4`).
- **Numeración por columna:**
  - Bloque Izquierdo (`LEFT_MAIN`): asientos **`1` a `7`** (de izquierda a derecha; el `7` linda con el pasillo central).
  - Bloque Izquierdo Trasero (`LEFT_REAR`): asientos **`1` a `4`** (alineados a la izquierda en filas `F20` y `F21`).
  - Bloque Derecho (`RIGHT_FRONT` y `RIGHT_REAR`): asientos **`8` a `14`** (el `8` linda con el pasillo central).
- Las filas `F13`–`F17` del bloque derecho inferior conservan la misma etiqueta de fila que el bloque izquierdo situado al otro lado del pasillo central, dejando `gridRow 12` libre como **pasillo transversal derecho**.

### 5.3 Diagrama Esquemático de la Sala (253 Butacas + 4 Plazas PMR)
```text
           [========================= PANTALLA =========================]

F1..F11:   [1][2][3][4][5][6][7]   ||   [8][9][10][11][12][13][14]   (77 izq + 77 der)
                                   ||
F12:       [1][2][3][4][5][6][7]  ||   [♿][♿][♿][♿]  PASILLO PMR  (7 izq + 4 PMR der)
                                   ||
F13..F17:  [1][2][3][4][5][6][7]   ||   [8][9][10][11][12][13][14]   (35 izq + 35 der)
F18..F19:  [1][2][3][4][5][6][7]   ||   [         BAÑO             ]  (14 izq)
                                   ||   [                          ]
F20..F21:  [1][2][3][4]            ||   [         BAÑO             ]  (8 izq trasero)

           [=============== ENTRADA PRINCIPAL DE SALA ==================]
```

---

## 6. Flujos de Usuario y Datos Semilla

- **Flujo del Espectador (`/` → `/sesiones/[id]` → `/reservas/[code]`):** Cartelera con pases V–L y extraordinarios, plano 2D fiel de 253 butacas con zonas diferenciadas y referencia visual de `PANTALLA` y `Baño`, bar opcional sin combos, bloqueo `LOCKED` de 5 minutos con cuenta atrás y entrada digital.
- **Flujo de Administración (`/admin`):** Gestión de cartelera, programación flexible de sesiones (V–L + extraordinarias/matinales/golfas), tarifas (`Entrada General` / `Día del Espectador`), stock de bar y control de reservas.
- **Datos semilla (`prisma/seed.ts`):** 253 butacas programáticas, 4 películas, 13 sesiones V–L + extraordinaria, 8 productos individuales de bar y 1 reserva demo (`LUM-DEMO-0001`).
