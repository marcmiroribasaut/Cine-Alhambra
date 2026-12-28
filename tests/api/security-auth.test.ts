import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as bookingGet } from "@/app/api/bookings/[code]/route";
import { assertAdminEnvConfig } from "@/lib/admin-auth";
import { generateBookingCode } from "@/lib/cinema-service";
import { clearAllLoginRateLimits } from "@/lib/rate-limit";

function loginRequest(password: string, ip: string): NextRequest {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({ password }),
  });
}

describe("Seguridad, rate limiting y privacidad de reservas", () => {
  beforeEach(() => {
    clearAllLoginRateLimits();
    globalThis.__vitestIsAdmin = false;
  });

  it("Limita intentos de login de admin a 5 por IP cada 15 min y devuelve 429", async () => {
    const ip = "203.0.113.10";

    for (let i = 0; i < 5; i++) {
      const res = await loginPost(loginRequest("clave-incorrecta", ip));
      expect(res.status).toBe(401);
    }

    const blockedRes = await loginPost(loginRequest("clave-incorrecta", ip));
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();

    // Incluso con la contraseña correcta queda bloqueado mientras dure la ventana
    const blockedValidRes = await loginPost(
      loginRequest(process.env.ADMIN_PASSWORD!, ip)
    );
    expect(blockedValidRes.status).toBe(429);

    // Otra IP distinta no está bloqueada
    const otherIpRes = await loginPost(
      loginRequest(process.env.ADMIN_PASSWORD!, "203.0.113.11")
    );
    expect(otherIpRes.status).toBe(200);
  });

  it("GET /api/bookings/[code] no expone datos personales en vista pública, pero sí al admin", async () => {
    const publicRes = await bookingGet(
      new NextRequest("http://localhost/api/bookings/ALH-DEMO-0001"),
      { params: Promise.resolve({ code: "ALH-DEMO-0001" }) }
    );
    expect(publicRes.status).toBe(200);
    const publicData = (await publicRes.json()) as {
      booking: Record<string, unknown>;
    };
    expect(publicData.booking.bookingCode).toBe("ALH-DEMO-0001");
    expect(publicData.booking.customerName).toBeUndefined();
    expect(publicData.booking.customerEmail).toBeUndefined();
    expect(publicData.booking.customerPhone).toBeUndefined();

    globalThis.__vitestIsAdmin = true;
    const adminRes = await bookingGet(
      new NextRequest("http://localhost/api/bookings/ALH-DEMO-0001"),
      { params: Promise.resolve({ code: "ALH-DEMO-0001" }) }
    );
    expect(adminRes.status).toBe(200);
    const adminData = (await adminRes.json()) as {
      booking: Record<string, unknown>;
    };
    expect(adminData.booking.customerName).toBe("Marta Puig");
    expect(adminData.booking.customerEmail).toBe("marta.puig@example.com");
  });

  it("Exige ADMIN_PASSWORD y ADMIN_AUTH_SECRET en producción y genera códigos con formato ALH-XXXX-XXXX", () => {
    expect(() =>
      assertAdminEnvConfig({ NODE_ENV: "production" } as NodeJS.ProcessEnv)
    ).toThrow();

    expect(() =>
      assertAdminEnvConfig({
        NODE_ENV: "production",
        ADMIN_PASSWORD: "p",
      } as NodeJS.ProcessEnv)
    ).toThrow();

    const code = generateBookingCode();
    expect(code).toMatch(/^ALH-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});
