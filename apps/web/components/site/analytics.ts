/**
 * GA4 + Google Tag Manager — one property/container for every MER domain.
 *
 * Peter's rule (2027-01-02): mercms.com is the professional/international
 * face, mercms.shop stays live (301 to .com), and NO domain or subdomain
 * is left untracked. The snippet therefore loads on mercms.com,
 * *.mercms.com, mercms.shop and *.mercms.shop (apex, www, admin, docs,
 * dev, ws, storefront...) and nowhere else, so localhost/preview traffic
 * never reaches production. Admin/dev consoles keep GA4 only (no GTM,
 * no usage-area capture) — see frontend/src/lib/mer/analytics.ts.
 *
 * IDs: GA4 from NEXT_PUBLIC_GA_MEASUREMENT_ID (default live property),
 * GTM from NEXT_PUBLIC_GTM_ID (default Peter's container GTM-TCJNDT48;
 * set NEXT_PUBLIC_GTM_ID=off to disable, NEXT_PUBLIC_GA_MEASUREMENT_ID=off
 * is NOT supported — to avoid double page_view, do NOT add a GA4 config
 * tag inside the GTM container while the direct gtag config below runs;
 * GTM should only consume the dataLayer events pushed here).
 *
 * Usage-area capture (layout/module level, no PII): every event carries
 * mer_host, mer_route, mer_module (first path segment or
 * [data-mer-module]), mer_region ([data-mer-region] or nearest section
 * heading) and mer_locale. Clicks, form submits (id/name only, never
 * field values), scroll depth and outbound links push to dataLayer and
 * mirror to GA4. Consent defaults: analytics granted, ads denied.
 */
export const GA_DEFAULT_MEASUREMENT_ID = "G-SS0HEQPR5S";
export const GTM_DEFAULT_CONTAINER_ID = "GTM-TCJNDT48";
export const GA_TRACKED_DOMAINS = ["mercms.com", "mercms.shop"] as const;

export function gaMeasurementId(
	raw: string | undefined = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
): string {
	const value = (raw ?? "").trim();
	return /^G-[A-Z0-9]+$/i.test(value)
		? value.toUpperCase()
		: GA_DEFAULT_MEASUREMENT_ID;
}

/** GTM container id, or "" when explicitly disabled with "off". */
export function gtmContainerId(
	raw: string | undefined = process.env.NEXT_PUBLIC_GTM_ID,
): string {
	const value = (raw ?? "").trim();
	if (/^off$/i.test(value)) return "";
	return /^GTM-[A-Z0-9]+$/i.test(value)
		? value.toUpperCase()
		: GTM_DEFAULT_CONTAINER_ID;
}

/** Trim/collapse text and strip anything email/phone-like. No PII. */
export function sanitizeTrackText(raw: string, max = 80): string {
	return raw
		.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
		.replace(/(?:\+?\d[\s.-]?){8,}\d/g, "[phone]")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, max);
}

/** Module slug from a pathname: first segment, "home" for apex. */
export function moduleFromPath(pathname: string): string {
	const seg = pathname.split("/").filter(Boolean)[0] ?? "";
	return sanitizeTrackText(seg, 60) || "home";
}

/** Inline GA4+GTM bootstrap with usage-area capture; lazy defers load. */
export function googleTagSnippet(
	measurementId: string = gaMeasurementId(),
	lazy = true,
	gtmId: string = gtmContainerId(),
): string {
	const id = gaMeasurementId(measurementId);
	const gtm = gtmContainerId(gtmId);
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
    var clean = function (text, max) {
        return String(text || "")
            .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi, "[email]")
            .replace(/(?:\\+?\\d[\\s.-]?){8,}\\d/g, "[phone]")
            .replace(/\\s+/g, " ").trim().slice(0, max || 80);
    };
    var context = function (el) {
        var moduleEl = el && el.closest ? el.closest("[data-mer-module]") : null;
        var regionEl = el && el.closest ? el.closest("[data-mer-region]") : null;
        var section = el && el.closest ? el.closest("section,header,footer,nav,main,aside") : null;
        var heading = section ? section.querySelector("h1,h2,h3") : null;
        var seg = window.location.pathname.split("/").filter(Boolean)[0] || "home";
        return {
            mer_host: host,
            mer_route: window.location.pathname,
            mer_module: clean(moduleEl ? moduleEl.getAttribute("data-mer-module") : seg, 60),
            mer_region: clean(regionEl ? regionEl.getAttribute("data-mer-region")
                : (heading ? heading.textContent : (section ? section.tagName.toLowerCase() : "page")), 80),
            mer_locale: document.documentElement.lang || ""
        };
    };
    var push = function (event, params, el) {
        var payload = context(el || null);
        for (var key in params) payload[key] = params[key];
        payload.event = event;
        window.dataLayer.push(payload);
        var gaParams = {};
        for (var k in payload) if (k !== "event") gaParams[k] = payload[k];
        gtag("event", event, gaParams);
    };
    window.merTrack = push;
    // Enriched first page_view context for GTM (GA4 config already sent
    // its own page_view; this is a dataLayer-only context event).
    window.dataLayer.push(Object.assign({ event: "mer_page_context" }, context(null)));
    var lastPath = window.location.pathname + window.location.search;
    var pageView = function () {
        var path = window.location.pathname + window.location.search;
        if (path === lastPath) return;
        lastPath = path;
        push("page_view", {
            page_path: path,
            page_location: window.location.origin + path,
            page_title: clean(document.title, 120)
        }, null);
        scrollSent = {};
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
    document.addEventListener("click", function (event) {
        var el = event.target && event.target.closest
            ? event.target.closest("a,button,[role=button],[data-mer-track]") : null;
        if (!el) return;
        var href = el.getAttribute ? (el.getAttribute("href") || "") : "";
        var outbound = false;
        try { outbound = !!href && new URL(href, window.location.href).hostname !== host; } catch (e) {}
        push(outbound ? "mer_outbound_click" : "mer_click", {
            mer_element: el.tagName.toLowerCase(),
            mer_label: clean(el.getAttribute("data-mer-track") || el.getAttribute("aria-label") || el.textContent, 80),
            mer_href: outbound ? clean(href.split("?")[0], 120) : clean(href.split("?")[0], 120)
        }, el);
    }, true);
    document.addEventListener("submit", function (event) {
        var form = event.target;
        if (!form || !form.tagName || form.tagName !== "FORM") return;
        // Form identity only — never field names' values, never PII.
        push("mer_form_submit", {
            mer_form: clean(form.id || form.getAttribute("name") || "form", 60)
        }, form);
    }, true);
    var scrollSent = {};
    var onScroll = function () {
        var doc = document.documentElement;
        var max = doc.scrollHeight - window.innerHeight;
        if (max <= 0) return;
        var pct = Math.round((window.scrollY / max) * 100);
        [25, 50, 75, 100].forEach(function (mark) {
            if (pct >= mark && !scrollSent[mark]) {
                scrollSent[mark] = true;
                push("mer_scroll_depth", { mer_scroll_percent: mark }, null);
            }
        });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    void ${gtm ? "1" : "0"}; // GTM id present: head tag owns loading
    var load = function () {
        var script = document.createElement("script");
        script.async = true;
        script.src = "https://www.googletagmanager.com/gtag/js?id=${id}";
        document.head.appendChild(script);
        // GTM itself is rendered SSR in <head> by app/layout.tsx
        // (direct async gtm.js tag) so Google's tag detector sees
        // it; this lazy loader only fetches GA4 gtag.js.
    };
    ${lazy ? 'if ("requestIdleCallback" in window) { window.requestIdleCallback(load, { timeout: 2500 }); } else { window.setTimeout(load, 2500); }' : "load();"}
})();`;
}

/** Inline head bootstrap BEFORE the direct async gtm.js tag: consent
 * default first, then dataLayer + gtm.start. Rendered SSR in layout so
 * Google's tag detector finds gtm.js?id=GTM-TCJNDT48 in the HTML head
 * (011-017: lazy/dynamic GTM load was reported "tag wasn't detected"). */
export function gtmHeadSnippet(gtmId: string = gtmContainerId()): string {
	if (!gtmContainerId(gtmId)) return "";
	return `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});window.dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});`;
}

/** Fire an event to dataLayer (GTM) + GA4 when present; no-op elsewhere. */
export function trackGaEvent(
	name: string,
	params: Record<string, string | number | boolean> = {},
): void {
	if (typeof window === "undefined") return;
	const w = window as unknown as {
		gtag?: (command: string, ...args: unknown[]) => void;
		merTrack?: (
			event: string,
			params: Record<string, string | number | boolean>,
			el: null,
		) => void;
		dataLayer?: Record<string, unknown>[];
	};
	if (typeof w.merTrack === "function") {
		w.merTrack(name, params, null);
		return;
	}
	if (Array.isArray(w.dataLayer)) w.dataLayer.push({ event: name, ...params });
	if (typeof w.gtag === "function") w.gtag("event", name, params);
}
