import { getMigrations } from "better-auth/db/migration";
import { auth, pool } from "./auth";
try {
  const migration = await getMigrations(auth.options);
  await migration.runMigrations();
} finally {
  await pool.end();
}
