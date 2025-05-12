export const APP_MESSAGES = {
	BOOTSTRAP_SUCCESS: (port: number) => `Application started successfully on port ${port}`,
	BOOTSTRAP_FAILED: 'Failed to start application',
	DATABASE_CONFIG_LOG: 'Database config',
	SERVER_PORT_LOG: (port: number) => `Server running on port: ${port}`,
} as const;