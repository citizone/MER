import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { createDatabase } from "../packages/backend-platform/src";

/**
 * Destructive database reset (operator-only): drops the public
 * schema, recreates it and re-applies every migration, leaving an
 * empty MER database ready for first-run bootstrap (the admin
 * account is then created by BOOTSTRAP_* env on API start — see
 * docs/runbooks/first-run-bootstrap.md).
 *
 * Guards, all required:
 *   DATABASE_URL                 target database
 *   MER_RESET_CONFIRM=reset-mer-database
 *   MER_RESET_ALLOW_PRODUCTION=yes   (only when NODE_ENV=production)
 *
 * Usage: MER_RESET_CONFIRM=reset-mer-database pnpm db:reset
 */
async function reset() {
	if (process.env.MER_RESET_CONFIRM !== "reset-mer-database") {
		console.error(
			"Refusing to reset: set MER_RESET_CONFIRM=reset-mer-database to confirm this destructive operation.",
		);
		process.exit(1);
	}
	if (
		process.env.NODE_ENV === "production" &&
		process.env.MER_RESET_ALLOW_PRODUCTION !== "yes"
	) {
		console.error(
			"Refusing to reset a production database: set MER_RESET_ALLOW_PRODUCTION=yes if this is really intended.",
		);
		process.exit(1);
	}
	const db = await createDatabase().initialize();
	try {
		await db.transaction(async (manager) => {
			await manager.query("SELECT pg_advisory_xact_lock(790412)");
			await manager.query("DROP SCHEMA public CASCADE");
			await manager.query("CREATE SCHEMA public");
			await manager.query(
				"CREATE TABLE mer_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())",
			);
			for (const name of (await readdir("database/migrations"))
				.filter((n) => n.endsWith(".sql"))
				.sort()) {
				await manager.query(
					await readFile(join("database/migrations", name), "utf8"),
				);
				await manager.query(
					"INSERT INTO mer_migrations(name) VALUES ($1)",
					[name],
				);
				console.log(`applied ${name}`);
			}
		});
		console.log(
			"Database reset complete. Start the API with BOOTSTRAP_* env set to create the organisation and admin account.",
		);
	} finally {
		await db.destroy();
	}
}
void reset();
