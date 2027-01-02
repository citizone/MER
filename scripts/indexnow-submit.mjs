#!/usr/bin/env node
/**
 * Submit changed public URLs to IndexNow (Bing/Yandex/Seznam/Naver
 * share the index; Google does not use IndexNow).
 *
 * The key is public by design: IndexNow proves ownership by serving
 * the same key at https://mercms.com/<key>.txt, which lives in
 * apps/web/public/<key>.txt — keep the two in sync when rotating.
 *
 * Automation: manage.sh deploy/update runs this with --soft after
 * a successful deploy, and the api auto-submits the changed URL on
 * every admin publish/update/delete (apps/api/src/indexnow.ts).
 * Manual use stays available for backfills:
 *   node scripts/indexnow-submit.mjs                # every sitemap URL
 *   node scripts/indexnow-submit.mjs /bang-gia /san-pham/pos-sales
 *   node scripts/indexnow-submit.mjs --dry-run      # print, do not POST
 *   node scripts/indexnow-submit.mjs --soft         # never fail a deploy
 *
 * Toggle: MER_INDEXNOW_ENABLED=0 disables submission entirely (the
 * MER Platform admin module mirrors this switch; env wins on the
 * server). MER_INDEXNOW_KEY overrides the key for rotation.
 *
 * Right after the key file is first deployed, IndexNow answers
 * HTTP 403 SiteVerificationNotCompleted until it has fetched and
 * verified https://mercms.com/<key>.txt (usually 30-60 minutes).
 * That is not a site error: this script retries a few times with
 * backoff, then reports clearly and (with --soft) never fails a
 * deploy. Re-run it later to submit. MER_INDEXNOW_RETRIES and
 * MER_INDEXNOW_RETRY_DELAY_MS tune the retry loop;
 * MER_INDEXNOW_ENDPOINT overrides the API URL (tests).
 */
const HOST = (process.env.MER_INDEXNOW_HOST || process.env.DOMAIN_ALIAS || "mercms.com")
	.trim()
	.toLowerCase()
	.replace(/^https?:\/\//, "")
	.split(/[/?#:]/)[0]
	// Legacy apex is never announced (canonical host is mercms.com).
	.replace(/^(www\.)?mercms\.shop$/, "mercms.com");
const KEY = process.env.MER_INDEXNOW_KEY || "5451f28b0abe3ed33e065fa25e4adcbc";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const soft = args.includes("--soft");
const paths = args.filter((arg) => !arg.startsWith("--"));

if (process.env.MER_INDEXNOW_ENABLED === "0") {
	console.log("IndexNow disabled (MER_INDEXNOW_ENABLED=0); skipping.");
	process.exit(0);
}

async function sitemapUrls() {
	const response = await fetch(`https://${HOST}/sitemap.xml`);
	if (!response.ok) {
		throw new Error(`sitemap fetch failed: HTTP ${response.status}`);
	}
	const xml = await response.text();
	return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
}

const ENDPOINT =
	process.env.MER_INDEXNOW_ENDPOINT || "https://api.indexnow.org/indexnow";
const MAX_RETRIES = Math.max(
	0,
	Number.parseInt(process.env.MER_INDEXNOW_RETRIES || "3", 10) || 0,
);
const RETRY_DELAY_MS = Math.max(
	0,
	Number.parseInt(process.env.MER_INDEXNOW_RETRY_DELAY_MS || "20000", 10) || 0,
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function submitChunk(chunk) {
	for (let attempt = 0; ; attempt += 1) {
		const response = await fetch(ENDPOINT, {
			method: "POST",
			headers: { "Content-Type": "application/json; charset=utf-8" },
			body: JSON.stringify({
				host: HOST,
				key: KEY,
				keyLocation: `https://${HOST}/${KEY}.txt`,
				urlList: chunk,
			}),
		});
		// 200 = accepted, 202 = accepted, key validation pending.
		console.log(`IndexNow POST ${chunk.length} URL(s): HTTP ${response.status}`);
		if (response.status === 200 || response.status === 202) return;
		const body = await response.text();
		const waitingVerification =
			response.status === 403 && body.includes("SiteVerificationNotCompleted");
		const retryable =
			waitingVerification || response.status === 429 || response.status >= 500;
		if (!retryable || attempt >= MAX_RETRIES) {
			if (waitingVerification) {
				console.error(
					"IndexNow: site verification not completed yet — the key file " +
						`https://${HOST}/${KEY}.txt is live, IndexNow just has not ` +
						"verified it. This does not affect the website; re-run " +
						"`node scripts/indexnow-submit.mjs --soft` in 30-60 minutes.",
				);
			}
			throw new Error(
				`IndexNow rejected submission: HTTP ${response.status} ${body}`,
			);
		}
		const delay = RETRY_DELAY_MS * 2 ** attempt;
		console.log(
			`IndexNow: ${waitingVerification ? "waiting for site verification" : `HTTP ${response.status}`}, ` +
				`retry ${attempt + 1}/${MAX_RETRIES} in ${Math.round(delay / 1000)}s...`,
		);
		await sleep(delay);
	}
}

async function main() {
	const urlList = paths.length
		? paths.map((path) => (path.startsWith("http") ? path : `https://${HOST}${path}`))
		: await sitemapUrls();
	// Only valid public https URLs on this host: no query/hash
	// variants (canonical is the clean page), no credentials, no
	// foreign hosts — same gate as the api auto-submit hook.
	const unique = [...new Set(urlList)].filter((url) => {
		try {
			const parsed = new URL(url);
			return (
				parsed.protocol === "https:" &&
				parsed.hostname === HOST &&
				!parsed.username &&
				!parsed.password &&
				!parsed.search &&
				!parsed.hash
			);
		} catch {
			return false;
		}
	});
	console.log(`IndexNow: ${unique.length} URL(s) for ${HOST}`);
	if (dryRun) {
		for (const url of unique) console.log(`  ${url}`);
		return;
	}
	// IndexNow accepts up to 10,000 URLs per POST.
	for (let start = 0; start < unique.length; start += 10_000) {
		const chunk = unique.slice(start, start + 10_000);
		await submitChunk(chunk);
	}
}

main().catch((error) => {
	console.error(`IndexNow failed: ${error.message}`);
	process.exit(soft ? 0 : 1);
});
