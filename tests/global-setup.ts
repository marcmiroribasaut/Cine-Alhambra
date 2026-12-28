import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export async function setup() {
  const prismaDir = path.resolve(process.cwd(), "prisma");
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    const dbFile = path.join(prismaDir, `test.db${suffix}`);
    if (fs.existsSync(dbFile)) {
      fs.rmSync(dbFile, { force: true });
    }
  }

  const testEnv = {
    ...process.env,
    DATABASE_URL: "file:./test.db",
  };

  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    stdio: "inherit",
    env: testEnv,
  });

  execSync("npx tsx prisma/seed.ts", {
    stdio: "inherit",
    env: testEnv,
  });
}
