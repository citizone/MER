/** Minimal XML escaping shared by the sitemap and Merchant feed builders. */
export function escapeXml(value: string): string {
	return value
		// Strip characters XML 1.0 forbids (control chars, lone
		// surrogates, U+FFFE/U+FFFF) so one bad record cannot
		// invalidate the whole sitemap/feed document.
		.replace(
			/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,
			"",
		)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

/** Joins a base URL and a path with exactly one slash between them. */
export function joinUrl(baseUrl: string, path: string): string {
	const base = baseUrl.replace(/\/+$/, "");
	const suffix = path.startsWith("/") ? path : `/${path}`;
	return `${base}${suffix}`;
}
