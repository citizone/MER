"use client";

/**
 * One-touch entry into the public read-only admin demo.
 *
 * A tap asks the API for a single-use, 90-second ticket and hands it
 * to the admin origin in the URL *fragment* (`/login?demo=1#ticket=…`
 * — fragments are never sent to a server, so the ticket cannot land
 * in access logs or Referer headers), where the login screen
 * exchanges it once for a read-only demo session and lands on the
 * dashboard. No demo password exists in this bundle or in any URL,
 * and the visitor never registers or types anything.
 *
 * Failure is never a trap: if the ticket call fails (API down, CORS,
 * timeout) the tap still navigates to the admin's own one-touch
 * entry (`/login?demo=1`), which mints+exchanges there and shows a
 * friendly inline error with home/demo/Zalo exits if that fails too.
 */
import React, { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLanguage } from "./language";

export const DEMO_ORG_ID =
	process.env.NEXT_PUBLIC_MER_DEMO_ORG_ID ||
	"457d18c5-f962-5c77-b6c7-cc075302f3d8";

function apiBase(): string {
	const fromEnv = process.env.NEXT_PUBLIC_MER_API_URL;
	if (fromEnv) return fromEnv.replace(/\/+$/, "");
	if (typeof window !== "undefined") {
		const host = window.location.hostname;
		if (host === "localhost" || host === "127.0.0.1") {
			return "http://localhost:13001/api/v1";
		}
		if (host === "mercms.shop" || host.endsWith(".mercms.shop")) {
			return "https://api.mercms.shop/api/v1";
		}
	}
	return "https://api.mercms.shop/api/v1";
}

function adminBase(): string {
	const fromEnv = process.env.NEXT_PUBLIC_MER_ADMIN_URL;
	if (fromEnv) return fromEnv.replace(/\/+$/, "");
	if (typeof window !== "undefined") {
		const host = window.location.hostname;
		if (host === "localhost" || host === "127.0.0.1") {
			return "http://localhost:13002";
		}
	}
	return "https://admin.mercms.shop";
}

/** Mint a one-time demo ticket and navigate to the admin demo. */
export async function enterDemoAdmin(): Promise<void> {
	const admin = adminBase();
	try {
		const controller = new AbortController();
		const timer = window.setTimeout(() => controller.abort(), 4000);
		try {
			const response = await fetch(
				`${apiBase()}/orgs/${DEMO_ORG_ID}/user-accounts/auth/demo-ticket`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: "{}",
					signal: controller.signal,
				},
			);
			if (!response.ok) throw new Error(`demo-ticket ${response.status}`);
			const payload = (await response.json()) as {
				data?: { ticket?: string };
			};
			const ticket = payload?.data?.ticket;
			if (typeof ticket !== "string" || !ticket) {
				throw new Error("demo-ticket missing");
			}
			window.location.assign(
				`${admin}/login?demo=1#ticket=${encodeURIComponent(ticket)}`,
			);
			return;
		} finally {
			window.clearTimeout(timer);
		}
	} catch {
		// Fall through to the admin's own one-touch entry: it mints and
		// exchanges a ticket on the admin origin and surfaces any
		// failure inline with escape actions. The tap never dead-ends.
		window.location.assign(`${admin}/login?demo=1`);
	}
}

export function DemoEnterButton({
	className,
	style,
	children,
	ariaLabel,
}: {
	className?: string;
	style?: CSSProperties;
	children: ReactNode;
	ariaLabel?: string;
}) {
	const { pick } = useLanguage();
	const [busy, setBusy] = useState(false);
	const started = useRef(false);
	return (
		<button
			type="button"
			className={className}
			style={style}
			aria-label={ariaLabel}
			aria-busy={busy}
			disabled={busy}
			onClick={() => {
				if (started.current) return;
				started.current = true;
				setBusy(true);
				void enterDemoAdmin();
			}}
		>
			{busy
				? pick({ vi: "Đang vào demo…", en: "Opening the demo…" })
				: children}
		</button>
	);
}
