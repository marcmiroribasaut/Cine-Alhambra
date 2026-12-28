import { PrismaClient } from "@prisma/client";

function buildDatasourceUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  if (!raw.startsWith("file:")) return raw;
  if (raw.includes("connection_limit=")) return raw;
  const separator = raw.includes("?") ? "&" : "?";
  return `${raw}${separator}connection_limit=1`;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqlitePragmasApplied: boolean | undefined;
};

const datasourceUrl = buildDatasourceUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (!globalForPrisma.sqlitePragmasApplied && (!datasourceUrl || datasourceUrl.startsWith("file:"))) {
  globalForPrisma.sqlitePragmasApplied = true;
  void (async () => {
    try {
      await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
      await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
    } catch {
      // Ignorem si la base de dades encara no existeix (p. ex. durant el build estàtic)
    }
  })();
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
