/**
 * Google Analytics 4 (gtag.js) — one property for every MER domain.
 *
 * Peter's rule (2027-01-02): mercms.com is the professional/international
 * face, mercms.shop stays live, and NO domain or subdomain is left
 * untracked. The snippet therefore loads on mercms.com, *.mercms.com,
 * mercms.shop and *.mercms.shop (apex, www, admin, docs, dev,
 * storefront...) and nowhere else, so localhost/preview traffic never
 * reaches the production property.
 *
 * Measurement ID comes from NEXT_PUBLIC_GA_MEASUREMENT_ID at build time
 * and defaults to the live property so tracking never silently stops.
 * Cross-domain linker joins .com <-> .shop sessions; SPA route changes
 * send page_view; consent defaults keep analytics granted (as before)
 * and ads denied. Never send PII or secrets as event parameters.
 *
 * Copies of this snippet: apps/web/components/site/analytics.ts,
 * frontend/src/lib/mer/analytics.ts and the static docs pages
 * (infra/docs-site/*.html, default ID baked in — no env there).
 * Keep all copies in sync; tests/contract/google-analytics.test.ts
 * enforces the shared host allowlist, linker and consent defaults.
 */
export const GA_DEFAULT_MEASUREMENT_ID = "G-SS0HEQPR5S";
export const GA_TRACKED_DOMAINS = ["mercms.com", "mercms.shop"] as const;

export function gaMeasurementId(
	raw: string | undefined = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
): string {
	const value = (raw ?? "").trim();
	return /^G-[A-Z0-9]+$/i.test(value)
		? value.toUpperCase()
		: GA_DEFAULT_MEASUREMENT_ID;
}

/** Inline gtag bootstrap; `lazy` defers the script load to idle time. */
export function googleTagSnippet(
	measurementId: string = gaMeasurementId(),
	lazy = true,
): string {
	const id = gaMeasurementId(measurementId);
	return `(function () {
    var host = window.location.hostname;
    if (!/(^|\\.)mercms\\.(com|shop)$/.test(host)) return;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag("consent", "default", {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied"
    });
    gtag("js", new Date());
    gtag("config", "${id}", {
        linker: { domains: ["mercms.com", "mercms.shop"] }
    });
    // SPA route changes (Next.js client navigation) never reload the
    // page, so hook history and report page_view ourselves. The first
    // page_view comes from the config call above.
    var lastPath = window.location.pathname + window.location.search;
    var pageView = function () {
        var path = window.location.pathname + window.location.search;
        if (path === lastPath) return;
        lastPath = path;
        gtag("event", "page_view", {
            page_path: path,
            page_location: window.location.origin + path,
            page_title: document.title
        });
    };
    ["pushState", "replaceState"].forEach(function (method) {
        var original = window.history[method];
        window.history[method] = function () {
            var result = original.apply(this, arguments);
            window.setTimeout(pageView, 0);
            return result;
        };
    });
    window.addEventListener("popstate", pageView);
    var load = function () {
        var script = document.createElement("script");
        script.async = true;
        script.src = "https://www.googletagmanager.com/gtag/js?id=${id}";
        document.head.appendChild(script);
    };
    ${lazy ? 'if ("requestIdleCallback" in window) { window.requestIdleCallback(load, { timeout: 2500 }); } else { window.setTimeout(load, 2500); }' : "load();"}
})();`;
}

/** Fire a GA4 event when gtag is present; no-op elsewhere. No PII. */
export function trackGaEvent(
	name: string,
	params: Record<string, string | number | boolean> = {},
): void {
	if (typeof window === "undefined") return;
	const gtag = (
		window as unknown as {
			gtag?: (command: string, ...args: unknown[]) => void;
		}
	).gtag;
	if (typeof gtag === "function") gtag("event", name, params);
}
