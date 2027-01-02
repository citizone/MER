import "reflect-metadata";
import { DataSource } from "typeorm";

export function createDatabase() {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error("DATABASE_URL is required");
	return new DataSource({
		type: "postgres",
		url,
		synchronize: false,
		migrationsRun: false,
		// DEPLOY-FIX-2212: bounded pool + timeouts. Without them a
		// bootstrap query waiting on a lock/pool waits forever and the
		// API never listens, with no log line to diagnose (22/12).
		extra: {
			max: Number(process.env.MER_DB_POOL_MAX ?? 10),
			connectionTimeoutMillis: Number(
				process.env.MER_DB_CONNECT_TIMEOUT_MS ?? 10_000,
			),
			query_timeout: Number(process.env.MER_DB_QUERY_TIMEOUT_MS ?? 60_000),
			statement_timeout: Number(
				process.env.MER_DB_QUERY_TIMEOUT_MS ?? 60_000,
			),
			idle_in_transaction_session_timeout: 60_000,
		},
	});
}
export const DATABASE = Symbol("MER database");

export * from "./api-standard";
export * from "./validation";
export { searchTextSqlExpression } from "./text-normalize";
export * from "./core";
export * from "./tenant";
export * from "./observability/redaction";
export * from "./observability/logger";
export * from "./observability/tracing";
export * from "./observability/metrics";
export * from "./observability/request-trace";
export * from "./observability/dev-console-db";
export * from "./audit/audit-event";
export * from "./audit/audit-context";
export * from "./audit/actor-identity";
export * from "./audit/diff";
export * from "./audit/audit-store";
export * from "./events/index";
export * from "./realtime";
export * from "./persistence/store-snapshots";
export * from "./route-registry";
export * from "./openapi";
export * from "./entitlements";
export * from "./settings";
export * from "./csv";
export * from "./xlsx";
