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
	private lastError: string | null = null;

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
					this.lastError =
						error instanceof Error ? error.message : String(error);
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

	/**
	 * Bounded history read for smart insights. Returns null when the
	 * own database is not configured/connected or the query fails, so
	 * the caller can fall back to the in-process ring buffer and say
	 * so honestly. Newest `limit` rows in the window, oldest first.
	 */
	async listTraces(input: {
		fromMs: number;
		toMs: number;
		limit: number;
	}): Promise<RequestTraceEntry[] | null> {
		if (!(await this.ensure()) || !this.dataSource) return null;
		const limit = Math.min(Math.max(Math.floor(input.limit) || 1, 1), 5_000);
		try {
			const rows = await this.dataSource.query(
				`SELECT extract(epoch from at) * 1000 AS at_ms, request_id, method,
						path, module, org_id, actor_id, status, duration_ms
				   FROM dev_console_request_traces
				  WHERE at >= to_timestamp($1 / 1000.0)
				    AND at <= to_timestamp($2 / 1000.0)
				  ORDER BY at DESC
				  LIMIT $3`,
				[input.fromMs, input.toMs, limit],
			);
			return rows
				.map((row: Record<string, unknown>) => ({
					at: Math.round(Number(row.at_ms)),
					requestId: String(row.request_id),
					method: String(row.method),
					path: String(row.path),
					module: row.module ? String(row.module) : undefined,
					orgId: row.org_id ? String(row.org_id) : undefined,
					actorId: row.actor_id ? String(row.actor_id) : undefined,
					status: Number(row.status),
					durationMs: Number(row.duration_ms),
				}))
				.reverse();
		} catch {
			return null;
		}
	}

	/**
	 * Lightweight measured ping (SELECT 1) with a hard timeout, so the
	 * status card shows real latency and an honest error instead of a
	 * guessed "connected". Never throws.
	 */
	async ping(timeoutMs = 1_000): Promise<{
		configured: boolean;
		ok: boolean;
		latencyMs: number | null;
		error: string | null;
	}> {
		if (!this.configured) {
			return {
				configured: false,
				ok: false,
				latencyMs: null,
				error: "DEV_CONSOLE_DATABASE_URL not configured",
			};
		}
		const bounded = Math.min(Math.max(Math.floor(timeoutMs) || 1, 1), 5_000);
		const startedAt = Date.now();
		try {
			const connected = await Promise.race([
				this.ensure(),
				new Promise<false>((resolve) =>
					setTimeout(() => resolve(false), bounded),
				),
			]);
			if (!connected || !this.dataSource) {
				return {
					configured: true,
					ok: false,
					latencyMs: null,
					error: this.lastError ?? "database connection unavailable",
				};
			}
			await Promise.race([
				this.dataSource.query("SELECT 1"),
				new Promise((_, reject) =>
					setTimeout(
						() => reject(new Error(`ping timeout after ${bounded}ms`)),
						bounded,
					),
				),
			]);
			return {
				configured: true,
				ok: true,
				latencyMs: Math.max(0, Date.now() - startedAt),
				error: null,
			};
		} catch (error) {
			return {
				configured: true,
				ok: false,
				latencyMs: null,
				error: error instanceof Error ? error.message : String(error),
			};
		}
	}

	/**
	 * Settings read (saved collections live here). Returns undefined
	 * when the own database is unavailable so callers can fail
	 * honestly instead of pretending an empty store; null = no row.
	 */
	async getSetting(key: string): Promise<unknown> {
		if (!(await this.ensure()) || !this.dataSource) return undefined;
		try {
			const rows = await this.dataSource.query(
				"SELECT value FROM dev_console_settings WHERE key = $1",
				[key],
			);
			return rows.length === 0 ? null : rows[0].value;
		} catch {
			return undefined;
		}
	}

	/** Settings upsert. False when unavailable — never fakes success. */
	async setSetting(key: string, value: unknown): Promise<boolean> {
		if (!(await this.ensure()) || !this.dataSource) return false;
		try {
			await this.dataSource.query(
				`INSERT INTO dev_console_settings (key, value, updated_at)
				 VALUES ($1, $2::jsonb, now())
				 ON CONFLICT (key) DO UPDATE
				 SET value = EXCLUDED.value, updated_at = now()`,
				[key, JSON.stringify(value)],
			);
			return true;
		} catch {
			return false;
		}
	}

	/** Settings delete (reset to defaults). False when unavailable. */
	async deleteSetting(key: string): Promise<boolean> {
		if (!(await this.ensure()) || !this.dataSource) return false;
		try {
			await this.dataSource.query(
				"DELETE FROM dev_console_settings WHERE key = $1",
				[key],
			);
			return true;
		} catch {
			return false;
		}
	}

	/**
	 * Retention dry-run count: persisted traces older than the
	 * cutoff. Null when the own database is unavailable — callers
	 * must fail honestly instead of reporting zero.
	 */
	async countTracesBefore(cutoffMs: number): Promise<number | null> {
		if (!(await this.ensure()) || !this.dataSource) return null;
		try {
			const rows = await this.dataSource.query(
				`SELECT count(*)::int AS count FROM dev_console_request_traces
				  WHERE at < to_timestamp($1 / 1000.0)`,
				[cutoffMs],
			);
			return rows[0]?.count ?? null;
		} catch {
			return null;
		}
	}

	/**
	 * Retention cleanup, one bounded batch: deletes at most `limit`
	 * oldest traces older than the cutoff (never settings or
	 * collections) and reports how many expired rows remain, so a
	 * huge backlog drains over repeated runs instead of one
	 * unbounded DELETE. Null when unavailable.
	 */
	async deleteTracesBefore(
		cutoffMs: number,
		limit: number,
	): Promise<{ deleted: number; remaining: number } | null> {
		if (!(await this.ensure()) || !this.dataSource) return null;
		const bounded = Math.min(Math.max(Math.floor(limit) || 1, 1), 50_000);
		try {
			const rows = await this.dataSource.query(
				`WITH doomed AS (
					SELECT id FROM dev_console_request_traces
					 WHERE at < to_timestamp($1 / 1000.0)
					 ORDER BY at ASC
					 LIMIT $2
				), deleted AS (
					DELETE FROM dev_console_request_traces
					 WHERE id IN (SELECT id FROM doomed)
					RETURNING id
				)
				SELECT count(*)::int AS deleted FROM deleted`,
				[cutoffMs, bounded],
			);
			const deleted = rows[0]?.deleted ?? 0;
			const remaining = await this.countTracesBefore(cutoffMs);
			if (remaining === null) return null;
			return { deleted, remaining };
		} catch {
			return null;
		}
	}

	async status(): Promise<{
		configured: boolean;
		connected: boolean;
		persistedTraces: number | null;
		ok: boolean;
		latencyMs: number | null;
		error: string | null;
	}> {
		const ping = await this.ping();
		let persistedTraces: number | null = null;
		if (ping.ok && this.dataSource) {
			try {
				const rows = await this.dataSource.query(
					"SELECT count(*)::int AS count FROM dev_console_request_traces",
				);
				persistedTraces = rows[0]?.count ?? null;
			} catch {
				persistedTraces = null;
			}
		}
		return {
			configured: ping.configured,
			connected: ping.ok,
			persistedTraces,
			ok: ping.ok,
			latencyMs: ping.latencyMs,
			error: ping.error,
		};
	}
}
