/**
 * Dev Console module (single packaged module): server status, REST
 * route inventory + try-it, live request tail over WebSocket, and
 * its OWN database (DEV_CONSOLE_DATABASE_URL, separate Postgres in
 * Docker Compose) holding persisted request traces + settings.
 * Platform-operator surface; permissions reuse the platform family.
 */
export const DEV_CONSOLE_PERMISSIONS = {
	read: "platform.tenants.read",
	manage: "platform.tenants.manage",
} as const;
