import { getMigrations } from "better-auth/db/migration";
import { auth, pool } from "./auth";
try {
  const migration = await getMigrations(auth.options);
  await migration.runMigrations();
  await pool.query(
    await Bun.file(new URL("./schema.sql", import.meta.url)).text(),
  );
} finally {
  await pool.end();
}
