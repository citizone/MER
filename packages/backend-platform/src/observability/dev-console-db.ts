import { DataSource } from "typeorm";
import type { RequestTraceEntry } from "./request-trace";

/**
 * Dev Console's OWN database: a separate Postgres
 * (DEV_CONSOLE_DATABASE_URL; `dev-console-db` service in Docker
 * Compose) so developer telemetry never touches tenant data.
 * Optional at runtime — without the URL the console still works on
 * the in-process live tail, persistence simply stays off and status
 * reports it honestly.
 */
export class DevConsoleDatabase {
	private dataSource: DataSource | null = null;
	private ready: Promise<boolean> | null = null;

	get configured(): boolean {
		return Boolean(process.env.DEV_CONSOLE_DATABASE_URL);
	}

	private async ensure(): Promise<boolean> {
		if (!this.configured) return false;
		if (!this.ready) {
			this.ready = (async () => {
				try {
					this.dataSource = new DataSource({
						type: "postgres",
						url: process.env.DEV_CONSOLE_DATABASE_URL,
						synchronize: false,
						extra: { max: 4, connectionTimeoutMillis: 5_000 },
					});
					await this.dataSource.initialize();
					await this.dataSource.query(`
						CREATE TABLE IF NOT EXISTS dev_console_request_traces (
							id bigserial PRIMARY KEY,
							at timestamptz NOT NULL,
							request_id text NOT NULL,
							method text NOT NULL,
							path text NOT NULL,
							module text,
							org_id text,
							actor_id text,
							status int NOT NULL,
							duration_ms int NOT NULL
						);
						CREATE INDEX IF NOT EXISTS dev_console_traces_at_idx
							ON dev_console_request_traces (at DESC);
						CREATE TABLE IF NOT EXISTS dev_console_settings (
							key text PRIMARY KEY,
							value jsonb NOT NULL,
							updated_at timestamptz NOT NULL DEFAULT now()
						);
					`);
					return true;
				} catch (error) {
					console.error("dev-console database unavailable:", error);
					this.dataSource = null;
					return false;
				}
			})();
		}
		return this.ready;
	}

	async persist(entry: RequestTraceEntry): Promise<void> {
		if (!(await this.ensure()) || !this.dataSource) return;
		try {
			await this.dataSource.query(
				`INSERT INTO dev_console_request_traces
					(at, request_id, method, path, module, org_id, actor_id, status, duration_ms)
				 VALUES (to_timestamp($1 / 1000.0), $2, $3, $4, $5, $6, $7, $8, $9)`,
				[
					entry.at,
					entry.requestId,
					entry.method,
					entry.path,
					entry.module ?? null,
					entry.orgId ?? null,
					entry.actorId ?? null,
					entry.status,
					Math.round(entry.durationMs),
				],
			);
		} catch {
			// Telemetry persistence must never break request handling.
		}
	}

	async status(): Promise<{
		configured: boolean;
		connected: boolean;
		persistedTraces: number | null;
	}> {
		const connected = await this.ensure();
		let persistedTraces: number | null = null;
		if (connected && this.dataSource) {
			try {
				const rows = await this.dataSource.query(
					"SELECT count(*)::int AS count FROM dev_console_request_traces",
				);
				persistedTraces = rows[0]?.count ?? null;
			} catch {
				persistedTraces = null;
			}
		}
		return { configured: this.configured, connected, persistedTraces };
	}
}
