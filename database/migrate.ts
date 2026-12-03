import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { createDatabase } from "../packages/backend-platform/src";

async function migrate() {
    const db = await createDatabase().initialize();
    try {
        await db.transaction(async (manager) => {
            await manager.query("SELECT pg_advisory_xact_lock(790412)");
            await manager.query(
                "CREATE TABLE IF NOT EXISTS mer_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())",
            );
            for (const name of (await readdir("database/migrations"))
                .filter((n) => n.endsWith(".sql"))
                .sort()) {
                const existing = await manager.query(
                    "SELECT name FROM mer_migrations WHERE name = $1",
                    [name],
                );
                if (existing.length) continue;
                await manager.query(
                    await readFile(join("database/migrations", name), "utf8"),
                );
                await manager.query(
                    "INSERT INTO mer_migrations(name) VALUES ($1)",
                    [name],
                );
            }
        });
    } finally {
        await db.destroy();
    }
}
void migrate();
