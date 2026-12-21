// js-cookie ships no types; the frontend-api suites pull the real
// frontend client (frontend/src/lib/mer/api.ts) into the root program.
declare module "js-cookie" {
	const Cookies: {
		get(name: string): string | undefined;
		set(
			name: string,
			value: string,
			options?: { expires?: number | Date; path?: string },
		): string | undefined;
		remove(name: string, options?: { path?: string }): void;
	};
	export default Cookies;
}
