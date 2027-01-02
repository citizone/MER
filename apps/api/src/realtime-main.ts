import "reflect-metadata";
import { createDatabase, listenRealtimeEvents } from "@mer/backend-platform";
import {
	createRealtimeAuditWriter,
	createRealtimeGateway,
} from "./realtime-gateway";

/**
 * Realtime service entry (011-009): dedicated process/container
 * (`realtime` in compose, localhost 13003 -> 3003, ws.* vhosts).
 * Shares the app image with api/worker; distinct command only.
 * DATABASE_URL is required (session auth + audit + LISTEN).
 */
async function bootstrap(): Promise<void> {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) throw new Error("DATABASE_URL is required");
	const db = createDatabase();
	await db.initialize();
	const gateway = createRealtimeGateway({
		db,
		audit: createRealtimeAuditWriter(db),
		maxClients: Number(process.env.REALTIME_MAX_CLIENTS ?? 1_000),
		maxClientsPerTenant: Number(
			process.env.REALTIME_MAX_CLIENTS_PER_TENANT ?? 200,
		),
		maxClientsPerAccount: Number(
			process.env.REALTIME_MAX_CLIENTS_PER_ACCOUNT ?? 10,
		),
	});
	const listener = listenRealtimeEvents(databaseUrl, (message) => {
		gateway.publish(message);
	});
	const port = Number(process.env.REALTIME_PORT ?? 3003);
	await new Promise<void>((resolve) =>
		gateway.server.listen(port, "0.0.0.0", resolve),
	);
	console.log(`realtime listening on 0.0.0.0:${port} (/healthz, ws /ws)`);
	for (const signal of ["SIGTERM", "SIGINT"] as const) {
		process.once(signal, () => {
			void (async () => {
				await listener.close();
				await gateway.close();
				await db.destroy().catch(() => undefined);
				process.exit(0);
			})();
		});
	}
}

void bootstrap().catch((error) => {
	console.error("realtime bootstrap failed:", error);
	process.exit(1);
});
