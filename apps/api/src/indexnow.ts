/**
 * IndexNow auto-submission (Ahrefs "Changed pages not submitted to
 * IndexNow"): every successful admin mutation that creates, updates,
 * publishes, unpublishes or deletes a public article / MER Tech
 * product / classified listing / food item enqueues its public URL
 * (plus the listing index page) for submission to IndexNow, instead
 * of relying on someone remembering `scripts/indexnow-submit.mjs`
 * after the fact. Deleted/unpublished URLs are submitted too — that
 * is how IndexNow engines learn a page is gone.
 *
 * Guarantees:
 *  - never blocks or fails the admin request: enqueue is synchronous
 *    bookkeeping only, the POST happens later on a timer, and every
 *    failure is logged, never thrown into the request path;
 *  - only valid public https URLs on the configured host are sent
 *    (slug shape + reserved/seed slugs fail closed, mirroring
 *    apps/web/app/sitemap.ts);
 *  - dedupe: a URL already queued, or submitted inside the dedupe
 *    window, is not sent again;
 *  - rate limit: mutations inside the batch window collapse into one
 *    POST, and POSTs are spaced by a minimum interval;
 *  - retry with exponential backoff on 429 / 5xx / network errors
 *    (other 4xx are permanent and logged once);
 *  - MER_INDEXNOW_ENABLED=0 disables everything (same switch as
 *    scripts/indexnow-submit.mjs and the deploy hook in manage.sh).
 *
 * The key is public by design: ownership is proven by serving it at
 * https://<host>/<key>.txt (apps/web/public/<key>.txt).
 */

export interface IndexNowConfig {
	enabled: boolean;
	host: string;
	key: string;
	endpoint: string;
	/** Retries after the first attempt (429/5xx/network only). */
	maxRetries: number;
	retryDelayMs: number;
	/** Mutations inside this window collapse into one POST. */
	batchWindowMs: number;
	/** Minimum spacing between two POSTs. */
	minIntervalMs: number;
	/** A URL submitted inside this window is not re-sent. */
	dedupeWindowMs: number;
	/** Hard cap on queued URLs; extras are dropped with a log line. */
	maxQueue: number;
	/**
	 * When set, only mutations of this organisation submit URLs — the
	 * demo/other tenants must never announce platform pages.
	 * Unset = single-organisation deployment, every org submits.
	 */
	ownerOrgId?: string;
}

const DEFAULT_KEY = "5451f28b0abe3ed33e065fa25e4adcbc";

function intEnv(
	env: Record<string, string | undefined>,
	name: string,
	fallback: number,
): number {
	const parsed = Number.parseInt(env[name] ?? "", 10);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

/** Hostname only: strips scheme/port/path, lowercases, rejects junk. */
export function normalizeIndexNowHost(raw: string | undefined): string {
	const host =
		(raw ?? "")
			.trim()
			.toLowerCase()
			.replace(/^https?:\/\//, "")
			.split(/[/?#:]/)[0] ?? "";
	const valid =
		/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(
			host,
		);
	if (!valid) return "mercms.com";
	// Legacy apex is never announced: IndexNow only ever submits the
	// canonical mercms.com host, even if env still carries .shop.
	return host === "mercms.shop" || host === "www.mercms.shop"
		? "mercms.com"
		: host;
}

export function resolveIndexNowConfig(
	env: Record<string, string | undefined> = process.env,
): IndexNowConfig {
	return {
		enabled: env.MER_INDEXNOW_ENABLED !== "0",
		host: normalizeIndexNowHost(
			env.MER_INDEXNOW_HOST || env.DOMAIN_ALIAS || "mercms.com",
		),
		key: (env.MER_INDEXNOW_KEY || DEFAULT_KEY).trim(),
		endpoint:
			env.MER_INDEXNOW_ENDPOINT || "https://api.indexnow.org/indexnow",
		maxRetries: intEnv(env, "MER_INDEXNOW_RETRIES", 3),
		retryDelayMs: intEnv(env, "MER_INDEXNOW_RETRY_DELAY_MS", 5_000),
		batchWindowMs: intEnv(env, "MER_INDEXNOW_BATCH_MS", 3_000),
		minIntervalMs: intEnv(env, "MER_INDEXNOW_MIN_INTERVAL_MS", 10_000),
		dedupeWindowMs: intEnv(env, "MER_INDEXNOW_DEDUPE_MS", 60_000),
		maxQueue: Math.max(1, intEnv(env, "MER_INDEXNOW_MAX_QUEUE", 1_000)),
		ownerOrgId:
			(
				env.MER_PLATFORM_OWNER_ORG_ID ||
				env.NEXT_PUBLIC_MER_ORG_ID ||
				""
			).trim() || undefined,
	};
}

/* ------------------------------------------------------------------ */
/* Mutation -> public URLs                                             */
/* ------------------------------------------------------------------ */

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Static sibling routes that shadow a detail slug (see sitemap.ts). */
const RESERVED_SLUGS: Record<string, ReadonlySet<string>> = {
	"/mer-tech": new Set([
		"gio-hang",
		"thanh-toan",
		"tra-cuu-don",
		"yeu-thich",
		"so-sanh",
	]),
	"/mer-market/an-vat": new Set(["tra-cuu-don"]),
	"/mer-market/rao-vat": new Set(),
	"/bai-viet": new Set(["module", "danh-muc"]),
};

/** MER Platform item kind -> public path prefix. */
const ITEM_KIND_PREFIX: Record<string, string> = {
	article: "/bai-viet",
	"food-item": "/mer-market/an-vat",
	"classified-listing": "/mer-market/rao-vat",
	"tech-product": "/mer-tech",
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

/** Seed/demo slugs never reach the public site, so never IndexNow. */
function isSeedSlug(slug: string): boolean {
	return /(^|-)(seed|demo)(-|$)/.test(slug);
}

/**
 * Detail + index URLs for one slug under a public prefix, or [] when
 * the slug could not be a live public page (bad shape, reserved
 * static route, seed/demo row).
 */
export function publicUrlsForSlug(
	host: string,
	prefix: string,
	slug: unknown,
): string[] {
	const clean = text(slug).toLowerCase();
	if (
		!SLUG_PATTERN.test(clean) ||
		isSeedSlug(clean) ||
		RESERVED_SLUGS[prefix]?.has(clean)
	) {
		return [];
	}
	return [`https://${host}${prefix}/${clean}`, `https://${host}${prefix}`];
}

export interface IndexNowMutation {
	method: string;
	/** Request path, with or without the /api/v1 prefix. */
	path: string;
	/** Parsed JSON response body of the successful mutation. */
	response: unknown;
}

/**
 * Public URLs a successful admin mutation changed, [] when the
 * mutation cannot affect a public page (drafts, non-public modules,
 * other tenants). Pure and total: malformed shapes yield [].
 */
export function publicUrlsForMutation(
	config: Pick<IndexNowConfig, "host" | "ownerOrgId">,
	mutation: IndexNowMutation,
): string[] {
	const method = mutation.method.toUpperCase();
	if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return [];
	const path = (mutation.path.split("?")[0] ?? "").replace(/\/+$/, "");
	const match = path.match(
		/^(?:\/api\/v1)?\/orgs\/([^/]+)\/(mer-platform|products|classifieds)(\/.*)?$/,
	);
	if (!match) return [];
	const [, orgId, moduleName, rest = ""] = match;
	if (config.ownerOrgId && orgId !== config.ownerOrgId) return [];
	const data = isRecord(mutation.response)
		? mutation.response.data
		: undefined;
	if (!isRecord(data)) return [];
	const host = config.host;

	if (moduleName === "mer-platform") {
		// Publishing site settings changes every public page; the
		// homepage is the honest single signal (deploy submits all).
		if (method === "POST" && rest === "/settings/publish") {
			return [`https://${host}/`];
		}
		const item = rest.match(/^\/items(?:\/[^/]+(\/transition)?)?$/);
		if (!item) return [];
		const prefix = ITEM_KIND_PREFIX[text(data.kind)];
		if (!prefix) return [];
		const status = text(data.status);
		// Submit when the item is (now) public, or when this mutation
		// removed it from public view: delete, or transition/update
		// away from published. A draft that was never public is not
		// announced; a slug rename also submits the old URL so the
		// engines drop it.
		const removed =
			// Deleting a draft removes nothing public; archived was
			// public once, published obviously is.
			(method === "DELETE" && status !== "draft") ||
			(data.deleted === true && status !== "draft") ||
			(method === "POST" &&
				item[1] === "/transition" &&
				status !== "published") ||
			(method === "PATCH" && text(data.previousSlug) !== "");
		if (status !== "published" && !removed) return [];
		return [
			...publicUrlsForSlug(host, prefix, data.slug),
			...publicUrlsForSlug(host, prefix, data.previousSlug),
		].filter((url, index, all) => all.indexOf(url) === index);
	}

	if (moduleName === "products") {
		// Create/update/close/duplicate + build/combo spec edits.
		// Variant/review/option/taxonomy sub-resources return other
		// shapes and are covered by the product save that follows.
		if (!/^(\/[^/]+(\/(build-spec|combo-spec|duplicate))?)?$/.test(rest)) {
			return [];
		}
		if (rest === "/import" || rest === "/bootstrap") return [];
		const storefront = isRecord(data.storefront) ? data.storefront : {};
		const publishStatus = text(storefront.publishStatus);
		const removed =
			(method === "DELETE" || text(data.status) === "closed") &&
			publishStatus !== "draft" &&
			publishStatus !== "pending";
		// Explicit publish only (public-catalog policy is fail-closed:
		// no publishStatus = not public). Removal always submits so a
		// closed/unpublished product drops out of the index.
		// PATCH always submits: an editor save is also how a product
		// is unpublished (published -> draft), and without a pre-read
		// the previous state is unknown. Announcing a never-public
		// draft URL reads as a removal to IndexNow — harmless.
		if (publishStatus !== "published" && !removed && method !== "PATCH") {
			return [];
		}
		return publicUrlsForSlug(host, "/mer-tech", data.slug);
	}

	// classifieds listings: create (pending = not public yet),
	// edit (a public listing returns to pending), approve/show/
	// renew/refresh (public), reject/hide (removal).
	const listing = rest.match(
		/^\/listings(?:\/[^/]+(\/(approve|reject|renew|refresh|hide|show))?)?$/,
	);
	if (!listing) return [];
	const action = listing[2] ?? "";
	const status = text(data.status);
	const removed = action === "reject" || action === "hide";
	if (status !== "approved" && !removed && method !== "PATCH") return [];
	return publicUrlsForSlug(host, "/mer-market/rao-vat", data.slug);
}

/** Only https URLs on the configured host, no query/hash/credentials. */
export function isSubmittableUrl(host: string, url: string): boolean {
	try {
		const parsed = new URL(url);
		return (
			parsed.protocol === "https:" &&
			parsed.hostname === host &&
			!parsed.username &&
			!parsed.password &&
			!parsed.search &&
			!parsed.hash
		);
	} catch {
		return false;
	}
}

/* ------------------------------------------------------------------ */
/* Batched, deduped, retrying submitter                                */
/* ------------------------------------------------------------------ */

export interface IndexNowSubmitterDeps {
	fetchImpl?: typeof fetch;
	sleep?: (ms: number) => Promise<void>;
	now?: () => number;
	log?: (message: string) => void;
	errorLog?: (message: string) => void;
}

export class IndexNowSubmitter {
	private readonly queue = new Set<string>();
	private readonly recentlySubmitted = new Map<string, number>();
	private timer: NodeJS.Timeout | undefined;
	private sending: Promise<void> | undefined;
	private lastSentAt = 0;

	constructor(
		private readonly config: IndexNowConfig,
		private readonly deps: IndexNowSubmitterDeps = {},
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	private log(message: string): void {
		(this.deps.log ?? console.log)(`[indexnow] ${message}`);
	}

	private errorLog(message: string): void {
		(this.deps.errorLog ?? console.error)(`[indexnow] ${message}`);
	}

	/** Queue URLs for the next batch. Never throws, never blocks. */
	enqueue(urls: readonly string[]): void {
		try {
			if (!this.config.enabled || urls.length === 0) return;
			const now = this.now();
			for (const [url, at] of this.recentlySubmitted) {
				if (now - at >= this.config.dedupeWindowMs) {
					this.recentlySubmitted.delete(url);
				}
			}
			let added = 0;
			for (const url of urls) {
				if (!isSubmittableUrl(this.config.host, url)) continue;
				if (this.queue.has(url) || this.recentlySubmitted.has(url)) {
					continue;
				}
				if (this.queue.size >= this.config.maxQueue) {
					this.errorLog(
						`queue full (${this.config.maxQueue}); dropping ${url}`,
					);
					continue;
				}
				this.queue.add(url);
				added += 1;
			}
			if (added > 0) this.schedule();
		} catch (error) {
			this.errorLog(
				`enqueue failed: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private schedule(): void {
		if (this.timer || this.sending) return;
		const wait = Math.max(
			this.config.batchWindowMs,
			this.lastSentAt + this.config.minIntervalMs - this.now(),
			0,
		);
		this.timer = setTimeout(() => {
			this.timer = undefined;
			void this.flush();
		}, wait);
		this.timer.unref?.();
	}

	/** Send everything queued now (tests / shutdown). Never throws. */
	async flush(): Promise<void> {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = undefined;
		}
		if (this.sending) return this.sending;
		if (this.queue.size === 0) return;
		const urls = [...this.queue];
		this.queue.clear();
		this.sending = this.submit(urls)
			.catch((error) => {
				this.errorLog(
					`submit failed: ${error instanceof Error ? error.message : String(error)}`,
				);
			})
			.finally(() => {
				this.sending = undefined;
				if (this.queue.size > 0) this.schedule();
			});
		return this.sending;
	}

	private async submit(urls: string[]): Promise<void> {
		const fetchImpl = this.deps.fetchImpl ?? fetch;
		const sleep =
			this.deps.sleep ??
			((ms: number) =>
				new Promise<void>((resolve) => setTimeout(resolve, ms)));
		for (let attempt = 0; ; attempt += 1) {
			let status = 0;
			let failure = "";
			try {
				const response = await fetchImpl(this.config.endpoint, {
					method: "POST",
					headers: {
						"Content-Type": "application/json; charset=utf-8",
					},
					body: JSON.stringify({
						host: this.config.host,
						key: this.config.key,
						keyLocation: `https://${this.config.host}/${this.config.key}.txt`,
						urlList: urls,
					}),
				});
				status = response.status;
				if (status === 200 || status === 202) {
					this.lastSentAt = this.now();
					for (const url of urls) {
						this.recentlySubmitted.set(url, this.lastSentAt);
					}
					this.log(
						`submitted ${urls.length} URL(s) HTTP ${status}: ${urls.join(", ")}`,
					);
					return;
				}
				failure = `HTTP ${status}`;
			} catch (error) {
				failure =
					error instanceof Error ? error.message : String(error);
			}
			const retryable = status === 0 || status === 429 || status >= 500;
			if (!retryable || attempt >= this.config.maxRetries) {
				this.errorLog(
					`submission failed (${failure}) after ${attempt + 1} attempt(s), ` +
						`${urls.length} URL(s) dropped: ${urls.join(", ")}`,
				);
				return;
			}
			const delay = this.config.retryDelayMs * 2 ** attempt;
			this.log(
				`submission ${failure}; retry ${attempt + 1}/${this.config.maxRetries} in ${delay}ms`,
			);
			await sleep(delay);
		}
	}
}

let sharedSubmitter: IndexNowSubmitter | undefined;

/** Process-wide submitter built from env on first use. */
export function sharedIndexNowSubmitter(): IndexNowSubmitter {
	sharedSubmitter ??= new IndexNowSubmitter(resolveIndexNowConfig());
	return sharedSubmitter;
}

/** Test hook: forget the process-wide submitter. */
export function resetSharedIndexNowSubmitter(): void {
	sharedSubmitter = undefined;
}
