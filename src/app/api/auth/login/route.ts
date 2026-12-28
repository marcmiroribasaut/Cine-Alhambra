import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import {
  checkLoginRateLimit,
  getClientIpFromHeaders,
  recordFailedLoginAttempt,
  resetLoginRateLimit,
} from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const ip = getClientIpFromHeaders(request.headers);
  const rateCheck = checkLoginRateLimit(ip);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error:
          "Massa intents fallits d'inici de sessió. Espera uns minuts abans de tornar-ho a provar.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  try {
    const body = await request.json();
    const password = String(body.password ?? "");

    if (!password || !verifyAdminPassword(password)) {
      recordFailedLoginAttempt(ip);
      return NextResponse.json(
        { error: "Contrasenya incorrecta." },
        { status: 401 }
      );
    }

    resetLoginRateLimit(ip);

    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttps =
      forwardedProto === "https" || request.nextUrl.protocol === "https:";

    const token = createAdminSessionToken();
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "No s'ha pogut processar l'inici de sessió." },
      { status: 400 }
    );
  }
}
