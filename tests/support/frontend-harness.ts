import type { TestApi, TestActor } from "./api-harness";

/**
 * Wire the real frontend API client (frontend/src/lib/mer) to the test API.
 * Must be called BEFORE importing any frontend lib module, because
 * MER_API_URL is read at module load.
 */
export function wireFrontendClient(api: TestApi, actor: TestActor): void {
	process.env.NEXT_PUBLIC_MER_API_URL = api.baseUrl;
	process.env.NEXT_PUBLIC_MER_ORG_ID = actor.tenantId;
	const store = new Map<string, string>();
	store.set(
		"authUser",
		JSON.stringify({
			token: actor.token,
			sessionId: actor.token,
			id: actor.accountId,
			email: actor.email,
			orgId: actor.tenantId,
		}),
	);
	(globalThis as any).window = {
		sessionStorage: {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => void store.set(k, v),
			removeItem: (k: string) => void store.delete(k),
		},
		location: { pathname: "/dashboard", assign: () => undefined },
	};
}
