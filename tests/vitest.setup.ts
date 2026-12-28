import { vi } from "vitest";
import { ADMIN_COOKIE_NAME, createAdminSessionToken } from "@/lib/admin-auth";

process.env.DATABASE_URL = "file:./test.db";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "test-admin-password";
process.env.ADMIN_AUTH_SECRET =
  process.env.ADMIN_AUTH_SECRET || "test-admin-secret-key-for-vitest";

declare global {
  var __vitestIsAdmin: boolean | undefined;
}

globalThis.__vitestIsAdmin = false;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      if (name === ADMIN_COOKIE_NAME && globalThis.__vitestIsAdmin) {
        return { name, value: createAdminSessionToken() };
      }
      return undefined;
    },
  }),
}));
