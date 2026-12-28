import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "alhambra_admin_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function assertAdminEnvConfig(
  env: NodeJS.ProcessEnv = process.env
): { password: string; secret: string } {
  const password = env.ADMIN_PASSWORD?.trim() ?? "";
  const secret = env.ADMIN_AUTH_SECRET?.trim() ?? "";

  if (env.NODE_ENV === "production") {
    if (!password || !secret) {
      throw new Error(
        "Configuració de seguretat incompleta: ADMIN_PASSWORD i ADMIN_AUTH_SECRET són obligatoris quan NODE_ENV=production."
      );
    }
    return { password, secret };
  }

  // Només en desenvolupament / test es permeten els valors d'exemple de .env.example
  return {
    password: password || "alhambra2026",
    secret: secret || "replace-with-random-secret-key",
  };
}

// Validació en arrencar el mòdul en producció
if (process.env.NODE_ENV === "production") {
  assertAdminEnvConfig();
}

function getSecret(): string {
  return assertAdminEnvConfig().secret;
}

function getConfiguredPassword(): string {
  return assertAdminEnvConfig().password;
}

function signPayload(payloadB64: string): string {
  return createHmac("sha256", getSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function verifyAdminPassword(candidate: string): boolean {
  const expectedHash = createHash("sha256")
    .update(getConfiguredPassword())
    .digest();
  const candidateHash = createHash("sha256").update(candidate).digest();
  return timingSafeEqual(expectedHash, candidateHash);
}

export function createAdminSessionToken(): string {
  const payload = JSON.stringify({
    role: "admin",
    exp: Date.now() + SESSION_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { role?: string; exp?: number };
    if (parsed.role !== "admin") return false;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export async function requireAdminApi(): Promise<NextResponse | null> {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return NextResponse.json(
      { error: "Accés restringit. Inicia sessió com a administrador." },
      { status: 401 }
    );
  }
  return null;
}
