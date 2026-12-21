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
	});
}
export const DATABASE = Symbol("MER database");

export * from "./api-standard";
export * from "./validation";
export * from "./text-normalize";
export * from "./tenant";
export * from "./observability/redaction";
export * from "./observability/logger";
export * from "./observability/tracing";
export * from "./observability/metrics";
export * from "./audit/audit-event";
export * from "./audit/diff";
export * from "./audit/audit-store";
export * from "./events/index";
export * from "./persistence/store-snapshots";
export * from "./route-registry";
export * from "./openapi";
export * from "./entitlements";
export * from "./csv";
