#!/usr/bin/env node
/**
 * Submit changed public URLs to IndexNow (Bing/Yandex/Seznam/Naver
 * share the index; Google does not use IndexNow).
 *
 * The key is public by design: IndexNow proves ownership by serving
 * the same key at https://mercms.shop/<key>.txt, which lives in
 * apps/web/public/<key>.txt — keep the two in sync when rotating.
 *
 * Usage (run on the VPS after a deploy that changed public pages):
 *   node scripts/indexnow-submit.mjs                # every sitemap URL
 *   node scripts/indexnow-submit.mjs /bang-gia /san-pham/pos-sales
 *   node scripts/indexnow-submit.mjs --dry-run      # print, do not POST
 *   node scripts/indexnow-submit.mjs --soft         # never fail a deploy
 *
 * Toggle: MER_INDEXNOW_ENABLED=0 disables submission entirely (the
 * MER Platform admin module mirrors this switch; env wins on the
 * server). MER_INDEXNOW_KEY overrides the key for rotation.
 */
const HOST = "mercms.shop";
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

async function main() {
	const urlList = paths.length
		? paths.map((path) => (path.startsWith("http") ? path : `https://${HOST}${path}`))
		: await sitemapUrls();
	const unique = [...new Set(urlList)].filter(
		(url) => url.startsWith(`https://${HOST}/`) || url === `https://${HOST}`,
	);
	console.log(`IndexNow: ${unique.length} URL(s) for ${HOST}`);
	if (dryRun) {
		for (const url of unique) console.log(`  ${url}`);
		return;
	}
	// IndexNow accepts up to 10,000 URLs per POST.
	for (let start = 0; start < unique.length; start += 10_000) {
		const chunk = unique.slice(start, start + 10_000);
		const response = await fetch("https://api.indexnow.org/indexnow", {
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
		if (response.status !== 200 && response.status !== 202) {
			throw new Error(
				`IndexNow rejected submission: HTTP ${response.status} ${await response.text()}`,
			);
		}
	}
}

main().catch((error) => {
	console.error(`IndexNow failed: ${error.message}`);
	process.exit(soft ? 0 : 1);
});
