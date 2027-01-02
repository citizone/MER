"use client";

/**
 * MER Tech cart + checkout (TECH-P0-2112: server cart).
 *
 * The cart of record lives on the server (site-key scoped facade,
 * guest ownership token in localStorage); prices, coupon, shipping
 * and tax are always recomputed server-side from the catalog. The
 * legacy localStorage snapshot ("mer-tech-cart-v1") is only a render
 * cache + one-time migration source: its slug/variant/quantity move
 * to a server cart, its prices never do. Checkout creates a real
 * commerce order (idempotency key kept across retries); nothing here
 * invents a shipping fee, a promotion or a live payment gateway —
 * when shipping/tax are not configured in admin the quote says so
 * and MER confirms the delivery fee before any money moves.
 *
 * Contract for the catalogue/detail flows:
 *   addToTechCart(product, qty?, variant?) — merge, sync, notify UI
 *   <TechCartButton />                     — header/hero badge
 */
import React, {
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
	type JSX,
} from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import cart from "./tech-cart.module.css";
import { useLanguage } from "./language";
import { trackGaEvent } from "./analytics";
import { PageHero, ZALO_URL } from "./ui";
import { isValidVnPhone } from "./pillar-forms";
import {
	TECH_CATEGORIES,
	categoryOf,
	formatVnd,
	isSeedSlug,
	isSeedTitle,
	type Localized,
	type TechProduct,
} from "./pillars-data";
import {
	addTechServerCartItem,
	applyTechCoupon,
	clearTechIdempotencyKey,
	clearTechServerCart,
	createTechCheckout,
	createTechServerCart,
	fetchTechServerCart,
	forgetTechCart,
	placeTechOrder,
	quoteTechCheckout,
	rememberTechCart,
	rememberTechCheckout,
	storedTechCheckout,
	updateTechCheckout,
	removeTechCoupon,
	removeTechServerCartItem,
	storedTechCart,
	techIdempotencyKey,
	updateTechServerCartItem,
	type TechCartView,
	type TechQuote,
} from "./tech-commerce-api";
import { roundTo } from "@mer/i18n";
import { MoneyText } from "./money-ui";

export const TECH_CART_STORAGE_KEY = "mer-tech-cart-v1";
export const TECH_CART_EVENT = "mer-tech-cart-changed";
const MAX_QTY = 999;
const FALLBACK_COVER = "/images/mer-wide-img-electronics.svg";

export interface TechCartLine {
	slug: string;
	title: string;
	/** Server cart item id once synced; absent for local-only lines. */
	itemId?: string;
	/** Chosen variant SKU ("" / absent = product without variant choice). */
	variantSku?: string;
	variantLabel?: string;
	/** Real published selling price snapshot, VND. */
	priceVnd: number;
	/** Real struck-through price snapshot; null when none published. */
	compareAtPriceVnd: number | null;
	coverImageUrl: string;
	category: string;
	qty: number;
}

export interface TechCartTotals {
	count: number;
	subtotalVnd: number;
	/** Saved versus the real struck-through prices (informational:
	 * the subtotal already uses the selling price). */
	savingsVnd: number;
	/** Server-computed coupon discount (0 until a coupon applies). */
	discountVnd: number;
	couponCode: string | null;
	/** True once lines/totals mirror the server cart. */
	synced: boolean;
	syncError: string | null;
}

function clampQty(value: number): number {
	if (!Number.isFinite(value)) return 1;
	return Math.min(MAX_QTY, Math.max(1, Math.round(value)));
}

function positivePrice(value: unknown): number | null {
	const amount = typeof value === "number" ? value : Number(value);
	return Number.isFinite(amount) && amount > 0 ? roundTo(amount) : null;
}

/** Total parser for whatever sits in localStorage: bad rows drop out. */
function parseCart(raw: string | null): TechCartLine[] {
	if (!raw) return [];
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return [];
	}
	if (!Array.isArray(parsed)) return [];
	const lines: TechCartLine[] = [];
	for (const entry of parsed) {
		if (!entry || typeof entry !== "object") continue;
		const row = entry as Record<string, unknown>;
		const slug = typeof row.slug === "string" ? row.slug.trim() : "";
		const variantSku =
			typeof row.variantSku === "string" ? row.variantSku.trim() : "";
		const variantLabel =
			typeof row.variantLabel === "string" ? row.variantLabel.trim() : "";
		const itemId = typeof row.itemId === "string" ? row.itemId.trim() : "";
		const title = typeof row.title === "string" ? row.title.trim() : "";
		const priceVnd = positivePrice(row.priceVnd);
		if (!slug || !title || priceVnd === null) continue;
		// A cart snapshot taken before the seed gate closed must not
		// keep selling demo goods at checkout.
		if (isSeedSlug(slug) || isSeedTitle(title)) continue;
		const compareAt = positivePrice(row.compareAtPriceVnd);
		const existing = lines.find(
			(line) =>
				line.slug === slug && (line.variantSku ?? "") === variantSku,
		);
		if (existing) {
			existing.qty = clampQty(existing.qty + clampQty(Number(row.qty)));
			continue;
		}
		lines.push({
			slug,
			...(itemId ? { itemId } : {}),
			...(variantSku ? { variantSku } : {}),
			...(variantLabel ? { variantLabel } : {}),
			title,
			priceVnd,
			compareAtPriceVnd:
				compareAt !== null && compareAt > priceVnd ? compareAt : null,
			coverImageUrl:
				typeof row.coverImageUrl === "string" ? row.coverImageUrl : "",
			category: typeof row.category === "string" ? row.category : "",
			qty: clampQty(Number(row.qty)),
		});
	}
	return lines;
}

export function readTechCart(): TechCartLine[] {
	if (typeof window === "undefined") return [];
	try {
		return parseCart(window.localStorage.getItem(TECH_CART_STORAGE_KEY));
	} catch {
		return [];
	}
}

function writeTechCart(lines: TechCartLine[]): void {
	if (typeof window === "undefined") return;
	try {
		if (lines.length === 0)
			window.localStorage.removeItem(TECH_CART_STORAGE_KEY);
		else
			window.localStorage.setItem(
				TECH_CART_STORAGE_KEY,
				JSON.stringify(lines),
			);
	} catch {
		// Storage full/blocked: the in-page event below still updates
		// every mounted cart view for this session.
	}
	window.dispatchEvent(
		new CustomEvent(TECH_CART_EVENT, {
			detail: { count: cartTotals(lines).count },
		}),
	);
}

let serverCartState: TechCartView | null = null;
let serverSyncError: string | null = null;

export function cartTotals(lines: readonly TechCartLine[]): TechCartTotals {
	let count = 0;
	let subtotalVnd = 0;
	let savingsVnd = 0;
	for (const line of lines) {
		count += line.qty;
		subtotalVnd += line.priceVnd * line.qty;
		if (line.compareAtPriceVnd && line.compareAtPriceVnd > line.priceVnd)
			savingsVnd += (line.compareAtPriceVnd - line.priceVnd) * line.qty;
	}
	return {
		count,
		subtotalVnd,
		savingsVnd,
		discountVnd: serverCartState?.totals.discountVnd ?? 0,
		couponCode: serverCartState?.couponCode ?? null,
		synced: Boolean(serverCartState),
		syncError: serverSyncError,
	};
}

/* ------------------------------------------------------------------ */
/* Server cart sync (TECH-P0-2112)                                     */
/* ------------------------------------------------------------------ */

let syncInFlight: Promise<TechCartView | null> | null = null;

export function techLineKey(line: {
	slug: string;
	variantSku?: string;
}): string {
	return `${line.slug}|${line.variantSku ?? ""}`;
}

function linesFromServer(cart: TechCartView): TechCartLine[] {
	const previous = readTechCart();
	return cart.items
		.filter((item) => item.slug)
		.map((item) => {
			const before =
				previous.find(
					(line) =>
						line.slug === item.slug &&
						(line.variantSku ?? "") === item.sku,
				) ?? previous.find((line) => line.slug === item.slug);
			return {
				slug: item.slug as string,
				itemId: item.id,
				variantSku: item.sku,
				...(before?.variantLabel
					? { variantLabel: before.variantLabel }
					: {}),
				title: item.name,
				priceVnd: item.unitPriceVnd,
				compareAtPriceVnd: before?.compareAtPriceVnd ?? null,
				coverImageUrl: item.imageUrl || before?.coverImageUrl || "",
				category: before?.category ?? "",
				qty: item.quantity,
			};
		});
}

/** Mirror a server cart (e.g. wishlist move-to-cart) into local state. */
export function syncTechCartFromServer(cart: TechCartView): void {
	applyServerCart(cart);
}

function applyServerCart(cart: TechCartView): void {
	serverCartState = cart;
	serverSyncError = null;
	rememberTechCart(cart.id, cart.accessToken ?? storedTechCart().token);
	writeTechCart(linesFromServer(cart));
}

function markSyncError(code: string): void {
	serverSyncError = code;
	// Re-emit so mounted views re-read totals/sync state.
	writeTechCart(readTechCart());
}

/**
 * Resolve the server cart: stored id+token first, otherwise migrate
 * the legacy local lines (slug/variant/quantity only — prices are
 * re-read from the catalog). Lines that are no longer published are
 * dropped with a visible sync error, never silently repriced from
 * the old snapshot. Network failure keeps the local cache and
 * reports syncError; checkout re-runs this and refuses to place an
 * order without a server cart.
 */
export function ensureTechServerCart(
	locale: "vi" | "en" = "vi",
): Promise<TechCartView | null> {
	if (serverCartState) return Promise.resolve(serverCartState);
	if (syncInFlight) return syncInFlight;
	syncInFlight = (async () => {
		try {
			const stored = storedTechCart();
			if (stored.id && stored.token) {
				const fetched = await fetchTechServerCart(
					stored.id,
					stored.token,
				);
				if (fetched.ok && fetched.data.status === "active") {
					applyServerCart(fetched.data);
					return fetched.data;
				}
				if (fetched.ok) {
					// Converted/expired cart (order placed in another
					// tab, or the session aged out): applying it would
					// resurrect the old order's lines as a live cart
					// and every mutation would 409 CART_NOT_MUTABLE.
					// Forget it and migrate the local lines instead.
					forgetTechCart();
				} else if (fetched.status === 404 || fetched.status === 403) {
					forgetTechCart();
				} else {
					markSyncError(fetched.code);
					return null;
				}
			}
			const local = readTechCart();
			const created = await createTechServerCart(
				local.map((line) => ({
					slug: line.slug,
					...(line.variantSku ? { variantSku: line.variantSku } : {}),
					quantity: line.qty,
				})),
				locale,
			);
			if (created.ok) {
				applyServerCart(created.data);
				return created.data;
			}
			if (created.code === "VALIDATION_FAILED" && local.length > 0) {
				// Some legacy lines are no longer buyable: migrate the
				// rest one by one and surface the drop honestly.
				const empty = await createTechServerCart([], locale);
				if (!empty.ok) {
					markSyncError(empty.code);
					return null;
				}
				let cart = empty.data;
				let dropped = 0;
				for (const line of local) {
					const added = await addTechServerCartItem(
						cart.id,
						cart.accessToken ?? "",
						{
							slug: line.slug,
							...(line.variantSku
								? { variantSku: line.variantSku }
								: {}),
							quantity: line.qty,
						},
					);
					if (added.ok) cart = added.data;
					else dropped += 1;
				}
				applyServerCart(cart);
				if (dropped > 0) markSyncError("SOME_LINES_UNAVAILABLE");
				return cart;
			}
			markSyncError(created.code);
			return null;
		} finally {
			syncInFlight = null;
		}
	})();
	return syncInFlight;
}

/**
 * Add a published product to the cart. Products without a real
 * price (priceVnd null = "ask MER") are never added — those go
 * through the order/enquiry form or Zalo instead. The local line is
 * optimistic; the server cart then re-prices from the catalog.
 */
export function addToTechCart(
	product: TechProduct,
	qty?: number,
	variant?: { sku: string; label?: string; priceVnd?: number | null },
): void {
	if (typeof window === "undefined") return;
	const priceVnd = positivePrice(variant?.priceVnd ?? product.priceVnd);
	if (priceVnd === null || !product.slug || !product.title) return;
	if (isSeedSlug(product.slug) || isSeedTitle(product.title)) return;
	const amount = clampQty(qty ?? 1);
	const compareAt = positivePrice(product.compareAtPriceVnd);
	const variantSku = variant?.sku?.trim() ?? "";
	const lines = readTechCart();
	const existing = lines.find(
		(line) =>
			line.slug === product.slug &&
			(!variantSku || (line.variantSku ?? "") === variantSku),
	);
	if (existing) {
		existing.qty = clampQty(existing.qty + amount);
		existing.title = product.title;
		existing.priceVnd = priceVnd;
		existing.compareAtPriceVnd =
			compareAt !== null && compareAt > priceVnd ? compareAt : null;
		existing.coverImageUrl =
			product.coverImageUrl || existing.coverImageUrl;
		existing.category = product.category || existing.category;
		if (variant?.label) existing.variantLabel = variant.label;
	} else {
		lines.push({
			slug: product.slug,
			...(variantSku ? { variantSku } : {}),
			...(variant?.label ? { variantLabel: variant.label } : {}),
			title: product.title,
			priceVnd,
			compareAtPriceVnd:
				compareAt !== null && compareAt > priceVnd ? compareAt : null,
			coverImageUrl: product.coverImageUrl,
			category: product.category,
			qty: amount,
		});
	}
	const previousCartId = serverCartState?.id ?? storedTechCart().id;
	writeTechCart(lines);
	void (async () => {
		const cart = await ensureTechServerCart();
		// No previous cart, or ensure() just created/migrated one from
		// the local lines (which already include this optimistic add):
		// adding again would double the quantity on the server.
		if (!cart || !previousCartId || cart.id !== previousCartId) return;
		const added = await addTechServerCartItem(
			cart.id,
			cart.accessToken ?? storedTechCart().token,
			{
				slug: product.slug,
				...(variantSku ? { variantSku } : {}),
				quantity: amount,
			},
		);
		if (added.ok) applyServerCart(added.data);
		else markSyncError(added.code);
	})();
}

export function setTechCartQty(key: string, qty: number): void {
	const lines = readTechCart();
	const line = lines.find((entry) => techLineKey(entry) === key);
	writeTechCart(
		lines.map((entry) =>
			techLineKey(entry) === key
				? { ...entry, qty: clampQty(qty) }
				: entry,
		),
	);
	if (!line?.itemId) return;
	void (async () => {
		const cart = await ensureTechServerCart();
		if (!cart) return;
		const updated = await updateTechServerCartItem(
			cart.id,
			cart.accessToken ?? storedTechCart().token,
			line.itemId as string,
			clampQty(qty),
		);
		if (updated.ok) applyServerCart(updated.data);
		else markSyncError(updated.code);
	})();
}

export function removeFromTechCart(key: string): void {
	const line = readTechCart().find((entry) => techLineKey(entry) === key);
	writeTechCart(readTechCart().filter((entry) => techLineKey(entry) !== key));
	if (!line?.itemId) return;
	void (async () => {
		const cart = await ensureTechServerCart();
		if (!cart) return;
		const removed = await removeTechServerCartItem(
			cart.id,
			cart.accessToken ?? storedTechCart().token,
			line.itemId as string,
		);
		if (removed.ok) applyServerCart(removed.data);
		else markSyncError(removed.code);
	})();
}

export function clearTechCart(): void {
	writeTechCart([]);
	void (async () => {
		const cart = serverCartState;
		if (!cart) return;
		const cleared = await clearTechServerCart(
			cart.id,
			cart.accessToken ?? storedTechCart().token,
		);
		if (cleared.ok) applyServerCart(cleared.data);
	})();
}

/** After a placed order: forget cart/checkout/idempotency entirely. */
export function resetTechCartAfterOrder(): void {
	serverCartState = null;
	serverSyncError = null;
	forgetTechCart();
	writeTechCart([]);
}

export async function applyTechCartCoupon(
	couponCode: string,
	locale: "vi" | "en",
): Promise<{ ok: boolean; code?: string }> {
	const cart = await ensureTechServerCart(locale);
	if (!cart) return { ok: false, code: serverSyncError ?? "NETWORK" };
	const token = cart.accessToken ?? storedTechCart().token;
	const result = couponCode.trim()
		? await applyTechCoupon(cart.id, token, couponCode.trim())
		: await removeTechCoupon(cart.id, token);
	if (result.ok) {
		applyServerCart(result.data);
		return { ok: true };
	}
	return { ok: false, code: result.code };
}

export interface TechCartState extends TechCartTotals {
	lines: TechCartLine[];
	/** False until localStorage has been read on the client. */
	ready: boolean;
	setQty: (key: string, qty: number) => void;
	remove: (key: string) => void;
	clear: () => void;
}

/** Live cart state: same-tab custom event + cross-tab storage event. */
export function useTechCart(): TechCartState {
	const { language } = useLanguage();
	const [lines, setLines] = useState<TechCartLine[]>([]);
	const [ready, setReady] = useState(false);
	useEffect(() => {
		const sync = () => {
			setLines(readTechCart());
			setReady(true);
		};
		sync();
		void ensureTechServerCart(language === "en" ? "en" : "vi");
		const onStorage = (event: StorageEvent) => {
			if (event.key === null || event.key === TECH_CART_STORAGE_KEY)
				sync();
		};
		window.addEventListener(TECH_CART_EVENT, sync);
		window.addEventListener("storage", onStorage);
		return () => {
			window.removeEventListener(TECH_CART_EVENT, sync);
			window.removeEventListener("storage", onStorage);
		};
		// language only seeds the first server-cart creation locale.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const totals = useMemo(() => cartTotals(lines), [lines]);
	return {
		lines,
		ready,
		...totals,
		setQty: useCallback((key, qty) => setTechCartQty(key, qty), []),
		remove: useCallback((key) => removeFromTechCart(key), []),
		clear: useCallback(() => clearTechCart(), []),
	};
}

function lineCover(line: TechCartLine): string {
	return (
		line.coverImageUrl ||
		categoryOf(TECH_CATEGORIES, line.category)?.image ||
		FALLBACK_COVER
	);
}

function CartIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			width="20"
			height="20"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<circle cx="9" cy="20" r="1.6" />
			<circle cx="17" cy="20" r="1.6" />
			<path d="M3 3h2l2.4 12.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.2L20 7H6" />
		</svg>
	);
}

/** Cart entry point for header/hero: live quantity badge, hidden at 0. */
export function TechCartButton(): JSX.Element {
	const { pick } = useLanguage();
	const { count } = useTechCart();
	const label = pick({ vi: "Giỏ hàng", en: "Cart" });
	return (
		<Link
			href="/mer-tech/gio-hang"
			className={cart.cartButton}
			aria-label={
				count > 0
					? `${label} (${count} ${pick({ vi: "sản phẩm", en: "items" })})`
					: label
			}
		>
			<CartIcon />
			<span>{label}</span>
			{count > 0 ? (
				<span className={cart.cartBadge} aria-hidden="true">
					{count > 99 ? "99+" : count}
				</span>
			) : null}
		</Link>
	);
}

function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
	const { pick } = useLanguage();
	const steps: Localized[] = [
		{ vi: "Giỏ hàng", en: "Cart" },
		{ vi: "Thanh toán", en: "Checkout" },
		{ vi: "Hoàn tất", en: "Done" },
	];
	return (
		<ol className={cart.steps}>
			{steps.map((step, index) => {
				const state =
					index + 1 < current
						? cart.stepDone
						: index + 1 === current
							? cart.stepCurrent
							: "";
				return (
					<li
						key={step.vi}
						className={`${cart.step} ${state}`}
						aria-current={
							index + 1 === current ? "step" : undefined
						}
					>
						<span className={cart.stepDot} aria-hidden="true">
							{index + 1 < current ? "✓" : index + 1}
						</span>
						{pick(step)}
					</li>
				);
			})}
		</ol>
	);
}

function QtyStepper({
	line,
	onChange,
}: {
	line: TechCartLine;
	onChange: (qty: number) => void;
}) {
	const { pick } = useLanguage();
	const [text, setText] = useState(String(line.qty));
	const inputRef = useRef<HTMLInputElement>(null);
	useEffect(() => {
		if (document.activeElement !== inputRef.current)
			setText(String(line.qty));
	}, [line.qty]);
	return (
		<div className={cart.stepper}>
			<button
				type="button"
				onClick={() => onChange(clampQty(line.qty - 1))}
				disabled={line.qty <= 1}
				aria-label={pick({
					vi: `Giảm số lượng ${line.title}`,
					en: `Decrease quantity of ${line.title}`,
				})}
			>
				−
			</button>
			<input
				ref={inputRef}
				type="text"
				inputMode="numeric"
				value={text}
				aria-label={pick({
					vi: `Số lượng ${line.title}`,
					en: `Quantity of ${line.title}`,
				})}
				onChange={(event) => {
					const digits = event.target.value
						.replace(/[^\d]/g, "")
						.slice(0, 3);
					setText(digits);
					const parsed = Number(digits);
					if (digits && parsed >= 1) onChange(clampQty(parsed));
				}}
				onBlur={() => setText(String(line.qty))}
			/>
			<button
				type="button"
				onClick={() => onChange(clampQty(line.qty + 1))}
				disabled={line.qty >= MAX_QTY}
				aria-label={pick({
					vi: `Tăng số lượng ${line.title}`,
					en: `Increase quantity of ${line.title}`,
				})}
			>
				+
			</button>
		</div>
	);
}

function SummaryRows({
	totals,
	quote,
}: {
	totals: TechCartTotals;
	quote?: TechQuote | null;
}) {
	const { pick, language } = useLanguage();
	return (
		<dl className={cart.sumRows}>
			<div className={cart.sumRow}>
				<dt>
					{pick({ vi: "Tạm tính", en: "Subtotal" })} ({totals.count}{" "}
					{pick({ vi: "sản phẩm", en: "items" })})
				</dt>
				<dd>
					<MoneyText value={totals.subtotalVnd} locale={language} />
				</dd>
			</div>
			{totals.savingsVnd > 0 ? (
				<div className={`${cart.sumRow} ${cart.sumSavings}`}>
					<dt>
						{pick({
							vi: "Đã tiết kiệm so với giá gạch",
							en: "Saved versus struck-through prices",
						})}
					</dt>
					<dd>
						<MoneyText value={totals.savingsVnd} locale={language} />
					</dd>
				</div>
			) : null}
			{totals.discountVnd > 0 ? (
				<div className={`${cart.sumRow} ${cart.sumSavings}`}>
					<dt>
						{pick({ vi: "Giảm giá (mã", en: "Discount (code" })}{" "}
						{totals.couponCode ?? ""})
					</dt>
					<dd>
						−<MoneyText value={totals.discountVnd} locale={language} />
					</dd>
				</div>
			) : null}
			<div className={cart.sumRow}>
				<dt>{pick({ vi: "Phí giao hàng", en: "Delivery fee" })}</dt>
				<dd className={quote?.shippingConfigured ? "" : cart.sumMuted}>
					{quote?.shippingConfigured
						? quote.shippingFeeVnd > 0
							? formatVnd(quote.shippingFeeVnd)
							: pick({ vi: "Miễn phí", en: "Free" })
						: pick({
								vi: "MER xác nhận khi liên hệ",
								en: "Confirmed by MER on contact",
							})}
				</dd>
			</div>
			{quote?.taxConfigured && quote.taxVnd > 0 ? (
				<div className={cart.sumRow}>
					<dt>
						{pick({ vi: "Thuế", en: "Tax" })}
						{quote.taxClassName ? ` (${quote.taxClassName})` : ""}
					</dt>
					<dd>
							<MoneyText value={quote.taxVnd} locale={language} />
						</dd>
				</div>
			) : null}
			<div className={`${cart.sumRow} ${cart.sumTotal}`}>
				<dt>
					{quote
						? pick({ vi: "Tổng thanh toán", en: "Grand total" })
						: pick({ vi: "Tổng tạm tính", en: "Estimated total" })}
				</dt>
				<dd>
					<MoneyText
						value={
							quote
								? quote.grandTotalVnd
								: totals.subtotalVnd - totals.discountVnd
						}
						locale={language}
					/>
				</dd>
			</div>
		</dl>
	);
}

function EmptyCart({ title, lead }: { title: Localized; lead: Localized }) {
	const { pick } = useLanguage();
	return (
		<div className={cart.empty}>
			<span className={cart.emptyMedia} aria-hidden="true">
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={FALLBACK_COVER}
					alt=""
					width={800}
					height={450}
					loading="lazy"
					decoding="async"
				/>
			</span>
			<div className={cart.emptyBody}>
				<h2>{pick(title)}</h2>
				<p>{pick(lead)}</p>
				<div className={cart.emptyActions}>
					<Link href="/mer-tech" className={styles.btnGold}>
						{pick({
							vi: "Xem sản phẩm MER Tech",
							en: "Browse MER Tech products",
						})}
					</Link>
					<a
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={styles.btnBrown}
					>
						{pick({
							vi: "Nhắn Zalo hỏi hàng",
							en: "Ask on Zalo",
						})}
					</a>
				</div>
			</div>
		</div>
	);
}

/** Coupon entry: the discount is always computed by the server. */
export function TechCouponBox() {
	const { pick, language } = useLanguage();
	const { couponCode } = useTechCart();
	const [code, setCode] = useState("");
	const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
	const apply = async (value: string) => {
		setState("saving");
		const result = await applyTechCartCoupon(
			value,
			language === "en" ? "en" : "vi",
		);
		setState(result.ok ? "idle" : "failed");
		if (result.ok) setCode("");
	};
	return (
		<div className={cart.couponBox}>
			{couponCode ? (
				<p className={cart.couponApplied} role="status">
					{pick({ vi: "Đã áp dụng mã", en: "Coupon applied" })}{" "}
					<strong>{couponCode}</strong>{" "}
					<button
						type="button"
						className={cart.couponRemove}
						disabled={state === "saving"}
						onClick={() => void apply("")}
					>
						{pick({ vi: "Gỡ mã", en: "Remove" })}
					</button>
				</p>
			) : (
				<div className={cart.couponRow}>
					<input
						type="text"
						value={code}
						onChange={(event) => {
							setCode(event.target.value.toUpperCase());
							setState("idle");
						}}
						placeholder={pick({
							vi: "Mã giảm giá (nếu có)",
							en: "Coupon code (if any)",
						})}
						aria-label={pick({
							vi: "Mã giảm giá",
							en: "Coupon code",
						})}
						autoComplete="off"
					/>
					<button
						type="button"
						className={styles.btnBrown}
						disabled={state === "saving" || !code.trim()}
						onClick={() => void apply(code)}
					>
						{state === "saving"
							? pick({ vi: "Đang áp dụng…", en: "Applying…" })
							: pick({ vi: "Áp dụng", en: "Apply" })}
					</button>
				</div>
			)}
			{state === "failed" ? (
				<p className={cart.fieldError} role="alert">
					{pick({
						vi: "Mã giảm giá chưa áp dụng được — mã có thể đã hết hạn, chưa đủ điều kiện, hoặc kết nối đang lỗi. Giỏ hàng của bạn vẫn nguyên.",
						en: "That coupon could not be applied — it may be expired, not eligible yet, or the connection failed. Your cart is unchanged.",
					})}
				</p>
			) : null}
		</div>
	);
}

/** Honest note when the server cart could not be reached/synced. */
export function TechCartSyncNote() {
	const { pick } = useLanguage();
	const { syncError, synced } = useTechCart();
	if (!syncError) return null;
	return (
		<p className={cart.syncNote} role="status">
			{syncError === "SOME_LINES_UNAVAILABLE"
				? pick({
						vi: "Một số sản phẩm trong giỏ cũ không còn bán nên đã được gỡ khỏi giỏ. Giá các sản phẩm còn lại đã được cập nhật theo giá hiện tại của MER Tech.",
						en: "Some items from your old cart are no longer sold and were removed. Remaining prices were refreshed to current MER Tech prices.",
					})
				: synced
					? pick({
							vi: "Thay đổi gần nhất chưa đồng bộ được với hệ thống MER — giá cuối cùng sẽ được hệ thống tính lại khi thanh toán.",
							en: "Your latest change has not synced with MER yet — the final price is always recomputed by the system at checkout.",
						})
					: pick({
							vi: "Chưa kết nối được hệ thống giỏ hàng MER — bạn vẫn xem được giỏ đã lưu, giá sẽ được hệ thống xác nhận lại khi thanh toán.",
							en: "Could not reach the MER cart system yet — you can still review your saved cart; prices are re-confirmed by the system at checkout.",
						})}
		</p>
	);
}

export function TechCartView() {
	const { pick } = useLanguage();
	const { lines, ready, setQty, remove, clear, ...totals } = useTechCart();
	const [confirmClear, setConfirmClear] = useState(false);

	return (
		<>
			<PageHero
				compact
				kicker="MER Tech"
				title={pick({ vi: "Giỏ hàng của bạn", en: "Your cart" })}
				lead={pick({
					vi: "Kiểm tra lại sản phẩm và số lượng trước khi thanh toán. MER sẽ liên hệ xác nhận tình trạng hàng, phí giao và tổng tiền cuối cùng trước khi bạn trả bất cứ khoản nào.",
					en: "Review your items and quantities before checkout. MER will contact you to confirm stock, the delivery fee and the final total before you pay anything.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-tech", label: "MER Tech" },
					{ label: pick({ vi: "Giỏ hàng", en: "Cart" }) },
				]}
				visualSlug="mer-tech"
				visualSrc={FALLBACK_COVER}
				visualAlt="MER Tech"
			>
				<CheckoutSteps current={1} />
			</PageHero>

			<section className={styles.section}>
				<div className={styles.container}>
					{!ready ? (
						<p className={cart.loading} role="status">
							{pick({
								vi: "Đang tải giỏ hàng…",
								en: "Loading your cart…",
							})}
						</p>
					) : lines.length === 0 ? (
						<EmptyCart
							title={{
								vi: "Giỏ hàng đang trống",
								en: "Your cart is empty",
							}}
							lead={{
								vi: "Bạn chưa thêm sản phẩm nào. Xem linh kiện, laptop, PC, điện thoại và máy tính bảng đang đăng tại MER Tech, hoặc nhắn Zalo để MER tư vấn đúng cấu hình bạn cần.",
								en: "You have not added anything yet. Browse the components, laptops, PCs, phones and tablets listed at MER Tech, or message MER on Zalo for advice on the right setup.",
							}}
						/>
					) : (
						<div className={cart.layout}>
							<div className={cart.panel}>
								<div className={cart.panelHead}>
									<h2>
										{pick({
											vi: "Sản phẩm trong giỏ",
											en: "Items in your cart",
										})}{" "}
										<span className={cart.panelCount}>
											({totals.count})
										</span>
									</h2>
									{confirmClear ? (
										<span className={cart.clearConfirm}>
											{pick({
												vi: "Xóa toàn bộ giỏ?",
												en: "Clear the whole cart?",
											})}
											<button
												type="button"
												className={cart.clearYes}
												onClick={() => {
													clear();
													setConfirmClear(false);
												}}
											>
												{pick({
													vi: "Xóa hết",
													en: "Clear all",
												})}
											</button>
											<button
												type="button"
												className={cart.clearNo}
												onClick={() =>
													setConfirmClear(false)
												}
											>
												{pick({
													vi: "Giữ lại",
													en: "Keep",
												})}
											</button>
										</span>
									) : (
										<button
											type="button"
											className={cart.clearBtn}
											onClick={() =>
												setConfirmClear(true)
											}
										>
											{pick({
												vi: "Xóa toàn bộ giỏ",
												en: "Clear cart",
											})}
										</button>
									)}
								</div>
								<ul className={cart.lineList}>
									{lines.map((line) => {
										const category = categoryOf(
											TECH_CATEGORIES,
											line.category,
										);
										return (
											<li
												key={techLineKey(line)}
												className={cart.line}
											>
												<Link
													href={`/mer-tech/${line.slug}`}
													className={cart.lineMedia}
													aria-label={line.title}
												>
													{/* eslint-disable-next-line @next/next/no-img-element */}
													<img
														src={lineCover(line)}
														alt={line.title}
														width={400}
														height={300}
														loading="lazy"
														decoding="async"
													/>
												</Link>
												<div className={cart.lineBody}>
													{category ? (
														<p
															className={
																cart.lineCategory
															}
														>
															{pick(
																category.label,
															)}
														</p>
													) : null}
													<h3
														className={
															cart.lineTitle
														}
													>
														<Link
															href={`/mer-tech/${line.slug}`}
														>
															{line.title}
														</Link>
													</h3>
													<p
														className={
															cart.linePrice
														}
													>
														<strong>
															{formatVnd(
																line.priceVnd,
															)}
														</strong>
														{line.compareAtPriceVnd ? (
															<span
																className={
																	cart.comparePrice
																}
															>
																{formatVnd(
																	line.compareAtPriceVnd,
																)}
															</span>
														) : null}
													</p>
													<div
														className={
															cart.lineControls
														}
													>
														<QtyStepper
															line={line}
															onChange={(qty) =>
																setQty(
																	techLineKey(
																		line,
																	),
																	qty,
																)
															}
														/>
														<button
															type="button"
															className={
																cart.removeBtn
															}
															onClick={() =>
																remove(
																	techLineKey(
																		line,
																	),
																)
															}
														>
															{pick({
																vi: "Xóa",
																en: "Remove",
															})}
														</button>
													</div>
												</div>
												<p className={cart.lineTotal}>
													<span>
														{pick({
															vi: "Thành tiền",
															en: "Line total",
														})}
													</span>
													<strong>
														{formatVnd(
															line.priceVnd *
																line.qty,
														)}
													</strong>
												</p>
											</li>
										);
									})}
								</ul>
								<Link
									href="/mer-tech"
									className={cart.continueLink}
								>
									←{" "}
									{pick({
										vi: "Tiếp tục xem sản phẩm",
										en: "Continue browsing products",
									})}
								</Link>
							</div>

							<aside className={`${cart.panel} ${cart.summary}`}>
								<h2>
									{pick({
										vi: "Tóm tắt đơn hàng",
										en: "Order summary",
									})}
								</h2>
								<SummaryRows totals={totals} />
								<TechCouponBox />
								<TechCartSyncNote />
								<p className={cart.summaryNote}>
									{pick({
										vi: "Phí giao hàng và tình trạng hàng được MER xác nhận khi liên hệ với bạn — tổng cuối cùng chỉ chốt sau bước xác nhận đó.",
										en: "The delivery fee and stock are confirmed when MER contacts you — the final total is only set after that confirmation.",
									})}
								</p>
								<div className={cart.summaryActions}>
									<Link
										href="/mer-tech/thanh-toan"
										className={styles.btnGold}
									>
										{pick({
											vi: "Thanh toán",
											en: "Checkout",
										})}{" "}
										→
									</Link>
									<Link
										href="/mer-tech"
										className={styles.btnBrown}
									>
										{pick({
											vi: "Tiếp tục xem sản phẩm",
											en: "Continue browsing",
										})}
									</Link>
									<a
										href={ZALO_URL}
										target="_blank"
										rel="noopener noreferrer"
										className={cart.zaloLink}
									>
										{pick({
											vi: "Hỏi nhanh qua Zalo",
											en: "Ask quickly on Zalo",
										})}
									</a>
								</div>
							</aside>
						</div>
					)}
				</div>
			</section>
		</>
	);
}

type PaymentMethod = "cod" | "bank-transfer";

const PAYMENT_METHODS: {
	id: PaymentMethod;
	title: Localized;
	desc: Localized;
	icon: JSX.Element;
}[] = [
	{
		id: "cod",
		title: {
			vi: "Thanh toán khi nhận hàng (COD)",
			en: "Cash on delivery (COD)",
		},
		desc: {
			vi: "Kiểm tra hàng rồi mới trả tiền cho người giao, sau khi MER xác nhận đơn với bạn.",
			en: "Check the goods first, then pay the courier, after MER confirms your order.",
		},
		icon: (
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.7"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
			>
				<rect x="2.5" y="6" width="19" height="12" rx="2" />
				<circle cx="12" cy="12" r="2.8" />
				<path d="M6 9.5h.01M18 14.5h.01" />
			</svg>
		),
	},
	{
		id: "bank-transfer",
		title: { vi: "Chuyển khoản ngân hàng", en: "Bank transfer" },
		desc: {
			vi: "MER gửi thông tin chuyển khoản khi xác nhận đơn — bạn chỉ chuyển sau khi đã chốt hàng và tổng tiền với MER.",
			en: "MER sends the transfer details when confirming your order — you only transfer after stock and total are agreed.",
		},
		icon: (
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.7"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
			>
				<path d="M3 9.5 12 4l9 5.5" />
				<path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3.5 20.5h17" />
			</svg>
		),
	},
];

const HONEYPOT_STYLE: React.CSSProperties = {
	position: "absolute",
	left: "-9999px",
	width: 1,
	height: 1,
	opacity: 0,
	pointerEvents: "none",
};

interface PlacedOrder {
	code: string;
	name: string;
	phone: string;
	email: string;
	address: string;
	payment: Localized;
	lines: TechCartLine[];
	subtotalVnd: number;
	discountVnd: number;
	shippingFeeVnd: number;
	shippingConfigured: boolean;
	taxVnd: number;
	grandTotalVnd: number;
}

export function TechCheckoutView() {
	const { t, pick, language } = useLanguage();
	const { lines, ready, ...totals } = useTechCart();
	const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
	const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");
	const [failure, setFailure] = useState<string | null>(null);
	const [placed, setPlaced] = useState<PlacedOrder | null>(null);
	const [honeypot, setHoneypot] = useState("");
	const [touched, setTouched] = useState<Record<string, boolean>>({});
	const [payment, setPayment] = useState<PaymentMethod>("cod");
	const [form, setForm] = useState({
		name: "",
		phone: "",
		email: "",
		address: "",
		province: "",
		district: "",
		ward: "",
		note: "",
	});
	const [quote, setQuote] = useState<TechQuote | null>(null);
	const [shippingMethod, setShippingMethod] = useState("");
	const savingRef = useRef(false);

	const errors: Record<string, string> = {};
	if (form.name.trim().length < 2)
		errors.name = pick({
			vi: "Vui lòng nhập họ tên của bạn.",
			en: "Please enter your name.",
		});
	if (!isValidVnPhone(form.phone)) errors.phone = t("mer.landing.errPhone");
	if (
		form.email.trim() &&
		!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())
	)
		errors.email = pick({
			vi: "Email chưa đúng định dạng, ví dụ: ban@email.com.",
			en: "That email does not look right, e.g. you@email.com.",
		});
	if (form.address.trim().length < 4)
		errors.address = pick({
			vi: "Vui lòng nhập số nhà và tên đường.",
			en: "Please enter your street address.",
		});
	if (form.district.trim().length < 2)
		errors.district = pick({
			vi: "Vui lòng nhập quận/huyện nhận hàng.",
			en: "Please enter the delivery district.",
		});
	if (form.ward.trim().length < 2)
		errors.ward = pick({
			vi: "Vui lòng nhập phường/xã nhận hàng.",
			en: "Please enter the delivery ward.",
		});
	if (form.province.trim().length < 2)
		errors.province = pick({
			vi: "Vui lòng nhập tỉnh/thành phố nhận hàng.",
			en: "Please enter the delivery province/city.",
		});

	const update =
		(field: keyof typeof form) =>
		(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
			let value = event.target.value;
			// Block letters in the phone field while typing, same rule
			// as the existing order forms.
			if (field === "phone") value = value.replace(/[^\d+\s.()-]/g, "");
			if (field === "email") value = value.replace(/\s/g, "");
			setForm((current) => ({ ...current, [field]: value }));
			setTouched((current) => ({ ...current, [field]: true }));
			setStatus((current) => (current === "saving" ? current : "idle"));
			setFailure(null);
		};

	const fieldError = (field: string) =>
		touched[field] && errors[field] ? (
			<p className={cart.fieldError} role="alert">
				{errors[field]}
			</p>
		) : null;

	// Server quote (shipping options/fee + tax) refreshed as the
	// cart, province or chosen method changes. No quote = shipping
	// not configured/reachable; the UI says MER confirms the fee.
	useEffect(() => {
		if (lines.length === 0 || placed) return;
		let cancelled = false;
		const timer = window.setTimeout(() => {
			void (async () => {
				const cart = await ensureTechServerCart(
					language === "en" ? "en" : "vi",
				);
				if (!cart || cancelled) return;
				const result = await quoteTechCheckout(
					cart.accessToken ?? storedTechCart().token,
					{
						cartId: cart.id,
						province: form.province.trim() || undefined,
						shippingMethod: shippingMethod || undefined,
					},
				);
				if (!cancelled && result.ok) setQuote(result.data);
			})();
		}, 450);
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [
		lines.length,
		totals.subtotalVnd,
		totals.discountVnd,
		form.province,
		shippingMethod,
		language,
		placed,
	]);

	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (savingRef.current || lines.length === 0) return;
		setTouched({
			name: true,
			phone: true,
			email: true,
			address: true,
			province: true,
			district: true,
			ward: true,
		});
		const firstError = [
			"name",
			"phone",
			"email",
			"province",
			"district",
			"ward",
			"address",
		].find((field) => errors[field]);
		if (firstError) {
			document
				.getElementById(`mer-checkout-${uid}-${firstError}`)
				?.focus({ preventScroll: false });
			return;
		}
		savingRef.current = true;
		setStatus("saving");
		setFailure(null);
		const method =
			PAYMENT_METHODS.find((item) => item.id === payment) ??
			PAYMENT_METHODS[0]!;
		const snapshotLines = lines.map((line) => ({ ...line }));
		const locale: "vi" | "en" = language === "en" ? "en" : "vi";
		try {
			if (honeypot.trim()) {
				// Bot trap: behave like a soft failure, create nothing.
				setStatus("failed");
				setFailure("HONEYPOT");
				return;
			}
			const cart = await ensureTechServerCart(locale);
			if (!cart || cart.items.length === 0) {
				setStatus("failed");
				setFailure("CART_UNAVAILABLE");
				return;
			}
			const cartToken = cart.accessToken ?? storedTechCart().token;
			const details = {
				customer: {
					name: form.name.trim(),
					phone: form.phone.trim(),
					...(form.email.trim() ? { email: form.email.trim() } : {}),
				},
				address: {
					province: form.province.trim(),
					district: form.district.trim(),
					ward: form.ward.trim(),
					detail: form.address.trim(),
					...(form.note.trim() ? { note: form.note.trim() } : {}),
				},
				paymentMethod: payment,
				...(shippingMethod ? { shippingMethod } : {}),
				...(form.note.trim() ? { customerNote: form.note.trim() } : {}),
				locale,
			};
			// Reuse the stored session for this cart when there is one:
			// a retry after a lost place-order response must replay the
			// same session + idempotency key (the backend returns the
			// original order), not mint a new session that the replay
			// guard then rejects as another shopper's. PATCH carries
			// any details the shopper edited between attempts; a stale
			// session (different cart, placed, expired) falls through
			// to a fresh create with a fresh idempotency key.
			const storedSession = storedTechCheckout();
			let session =
				storedSession.id && storedSession.token
					? await updateTechCheckout(
							storedSession.id,
							storedSession.token,
							details,
						)
					: null;
			if (
				session &&
				(!session.ok ||
					session.data.cartId !== cart.id ||
					session.data.status !== "open")
			) {
				session = null;
			}
			if (!session) {
				session = await createTechCheckout(cartToken, {
					cartId: cart.id,
					...details,
				});
			}
			if (!session.ok) {
				setStatus("failed");
				setFailure(
					session.fields.length > 0
						? session.fields.map((field) => field.message).join(" ")
						: session.code,
				);
				return;
			}
			const sessionToken =
				session.data.accessToken ?? storedTechCheckout().token;
			rememberTechCheckout(session.data.id, sessionToken);
			const placedResult = await placeTechOrder(
				session.data.id,
				sessionToken,
				techIdempotencyKey(),
			);
			if (!placedResult.ok) {
				setStatus("failed");
				setFailure(
					placedResult.fields.length > 0
						? placedResult.fields
								.map((field) => field.message)
								.join(" ")
						: placedResult.code,
				);
				return;
			}
			const order = placedResult.data.order;
			// GA4 purchase on the server-confirmed order only; totals are
			// server-recomputed, no buyer PII leaves the page. Fires once
			// per successful place (idempotent replay returns the same
			// order, and the key is cleared right after below).
			trackGaEvent("purchase", {
				transaction_id: order.code,
				value: order.totals.grandTotalVnd,
				currency: "VND",
			});
			setPlaced({
				code: order.code,
				name: form.name.trim(),
				phone: form.phone.trim(),
				email: form.email.trim(),
				address: `${form.address.trim()}, ${form.ward.trim()}, ${form.district.trim()}, ${form.province.trim()}`,
				payment: method.title,
				lines: snapshotLines,
				subtotalVnd: order.totals.subtotalVnd,
				discountVnd: order.totals.discountVnd,
				shippingFeeVnd: order.totals.shippingFeeVnd,
				shippingConfigured: Boolean(
					session.data.quote?.shippingConfigured,
				),
				taxVnd: order.totals.taxVnd,
				grandTotalVnd: order.totals.grandTotalVnd,
			});
			clearTechIdempotencyKey();
			resetTechCartAfterOrder();
			setStatus("idle");
			window.scrollTo({ top: 0, behavior: "smooth" });
		} finally {
			savingRef.current = false;
		}
	};

	const saving = status === "saving";

	return (
		<>
			<PageHero
				compact
				kicker="MER Tech"
				title={
					placed
						? pick({
								vi: "Đặt hàng thành công",
								en: "Order placed",
							})
						: pick({ vi: "Thanh toán", en: "Checkout" })
				}
				lead={pick({
					vi: "Điền thông tin nhận hàng và chọn cách thanh toán. MER sẽ liên hệ xác nhận hàng, phí giao và tổng tiền trước khi bạn thanh toán bất cứ khoản nào.",
					en: "Fill in your delivery details and choose how to pay. MER will contact you to confirm stock, the delivery fee and the total before you pay anything.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-tech", label: "MER Tech" },
					{
						href: "/mer-tech/gio-hang",
						label: pick({ vi: "Giỏ hàng", en: "Cart" }),
					},
					{ label: pick({ vi: "Thanh toán", en: "Checkout" }) },
				]}
				visualSlug="mer-tech"
				visualSrc={FALLBACK_COVER}
				visualAlt="MER Tech"
			>
				<CheckoutSteps current={placed ? 3 : 2} />
			</PageHero>

			<section className={styles.section}>
				<div className={styles.container}>
					{placed ? (
						<div className={cart.success} role="status">
							<span
								className={cart.successCheck}
								aria-hidden="true"
							>
								<svg
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="2.4"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<path d="M4.5 12.5 9.5 17.5 19.5 6.5" />
								</svg>
							</span>
							<h2>
								{pick({
									vi: "Đặt hàng thành công!",
									en: "Your order is in!",
								})}
							</h2>
							<p className={cart.successLead}>
								{pick({
									vi: `MER Tech đã tạo đơn ${placed.code} cho bạn. Bước tiếp theo: MER liên hệ qua số điện thoại bạn để lại để xác nhận tình trạng hàng và thời gian giao — bạn chưa cần thanh toán gì lúc này. Lưu mã đơn để tra cứu trạng thái bất cứ lúc nào.`,
									en: `MER Tech created order ${placed.code} for you. Next step: MER contacts you on the phone number provided to confirm stock and delivery time — no payment is needed now. Keep the order code to track its status anytime.`,
								})}
							</p>
							<ul className={cart.successLines}>
								{placed.lines.map((line) => (
									<li key={techLineKey(line)}>
										<span>
											{line.title} × {line.qty}
										</span>
										<strong>
											{formatVnd(
												line.priceVnd * line.qty,
											)}
										</strong>
									</li>
								))}
							</ul>
							<dl className={cart.successMeta}>
								<div>
									<dt>
										{pick({ vi: "Họ tên", en: "Name" })}
									</dt>
									<dd>{placed.name}</dd>
								</div>
								<div>
									<dt>
										{pick({
											vi: "Số điện thoại",
											en: "Phone",
										})}
									</dt>
									<dd>{placed.phone}</dd>
								</div>
								{placed.email ? (
									<div>
										<dt>Email</dt>
										<dd>{placed.email}</dd>
									</div>
								) : null}
								<div>
									<dt>
										{pick({
											vi: "Địa chỉ nhận hàng",
											en: "Delivery address",
										})}
									</dt>
									<dd>{placed.address}</dd>
								</div>
								<div>
									<dt>
										{pick({
											vi: "Phương thức thanh toán",
											en: "Payment method",
										})}
									</dt>
									<dd>{pick(placed.payment)}</dd>
								</div>
								<div className={cart.successTotal}>
									<dt>
										{pick({
											vi: "Tổng tạm tính",
											en: "Estimated total",
										})}
									</dt>
									<dd>{formatVnd(placed.grandTotalVnd)}</dd>
								</div>
							</dl>
							<p className={cart.summaryNote}>
								{pick({
									vi: placed.shippingConfigured
										? "Phí giao hàng và thuế (nếu có) đã được hệ thống tính trong tổng trên. Muốn chốt nhanh hơn, nhắn Zalo cho MER kèm mã đơn."
										: "Phí giao hàng sẽ được MER xác nhận trong cuộc gọi/nhắn tin xác nhận đơn trước khi bạn thanh toán. Muốn chốt nhanh hơn, nhắn Zalo cho MER kèm mã đơn.",
									en: placed.shippingConfigured
										? "Delivery fee and tax (if any) are already included in the total above. To speed things up, message MER on Zalo with your order code."
										: "The delivery fee will be confirmed in MER confirmation call/message before you pay. To speed things up, message MER on Zalo with your order code.",
								})}
							</p>
							<div className={cart.emptyActions}>
								<Link
									href="/mer-tech/tra-cuu-don"
									className={styles.btnGold}
								>
									{pick({
										vi: "Tra cứu đơn hàng",
										en: "Track your order",
									})}
								</Link>
								<Link
									href="/mer-tech"
									className={styles.btnBrown}
								>
									{pick({
										vi: "Tiếp tục xem MER Tech",
										en: "Keep browsing MER Tech",
									})}
								</Link>
								<a
									href={ZALO_URL}
									target="_blank"
									rel="noopener noreferrer"
									className={styles.btnBrown}
								>
									{pick({
										vi: "Nhắn Zalo cho MER",
										en: "Message MER on Zalo",
									})}
								</a>
							</div>
						</div>
					) : !ready ? (
						<p className={cart.loading} role="status">
							{pick({
								vi: "Đang tải giỏ hàng…",
								en: "Loading your cart…",
							})}
						</p>
					) : lines.length === 0 ? (
						<EmptyCart
							title={{
								vi: "Giỏ hàng đang trống",
								en: "Your cart is empty",
							}}
							lead={{
								vi: "Chưa có sản phẩm nào để thanh toán. Thêm sản phẩm từ MER Tech vào giỏ, hoặc nhắn Zalo để MER tư vấn và chốt đơn trực tiếp với bạn.",
								en: "There is nothing to check out yet. Add products from MER Tech to your cart, or message MER on Zalo and we will help you directly.",
							}}
						/>
					) : (
						<form
							className={cart.checkoutLayout}
							onSubmit={handleSubmit}
							noValidate
						>
							<input
								type="text"
								name="website"
								value={honeypot}
								onChange={(event) =>
									setHoneypot(event.target.value)
								}
								style={HONEYPOT_STYLE}
								tabIndex={-1}
								autoComplete="off"
								aria-hidden="true"
							/>
							<div className={cart.checkoutMain}>
								<div className={cart.panel}>
									<h2>
										{pick({
											vi: "Thông tin nhận hàng",
											en: "Delivery details",
										})}
									</h2>
									<div className={cart.form}>
										<label>
											<span>
												{t("mer.landing.formName")} *
											</span>
											<input
												id={`mer-checkout-${uid}-name`}
												type="text"
												autoComplete="name"
												placeholder={t(
													"mer.landing.formNamePlaceholder",
												)}
												value={form.name}
												onChange={update("name")}
												aria-invalid={Boolean(
													touched.name && errors.name,
												)}
											/>
											{fieldError("name")}
										</label>
										<label>
											<span>
												{t("mer.landing.formPhone")} *
											</span>
											<input
												id={`mer-checkout-${uid}-phone`}
												type="tel"
												autoComplete="tel"
												inputMode="tel"
												placeholder={t(
													"mer.landing.formPhonePlaceholder",
												)}
												value={form.phone}
												onChange={update("phone")}
												aria-invalid={Boolean(
													touched.phone &&
													errors.phone,
												)}
											/>
											{fieldError("phone")}
										</label>
										<label className={cart.full}>
											<span>
												Email{" "}
												<em className={cart.optional}>
													{pick({
														vi: "(không bắt buộc)",
														en: "(optional)",
													})}
												</em>
											</span>
											<input
												id={`mer-checkout-${uid}-email`}
												type="email"
												autoComplete="email"
												inputMode="email"
												placeholder="ban@email.com"
												value={form.email}
												onChange={update("email")}
												aria-invalid={Boolean(
													touched.email &&
													errors.email,
												)}
											/>
											{fieldError("email")}
										</label>
										<label className={cart.full}>
											<span>
												{pick({
													vi: "Địa chỉ nhận hàng",
													en: "Delivery address",
												})}{" "}
												*
											</span>
											<input
												id={`mer-checkout-${uid}-address`}
												type="text"
												autoComplete="street-address"
												placeholder={pick({
													vi: "Số nhà, tên đường",
													en: "House number and street",
												})}
												value={form.address}
												onChange={update("address")}
												aria-invalid={Boolean(
													touched.address &&
													errors.address,
												)}
											/>
											{fieldError("address")}
										</label>
										<label>
											<span>
												{pick({
													vi: "Tỉnh / Thành phố",
													en: "Province / City",
												})}{" "}
												*
											</span>
											<input
												id={`mer-checkout-${uid}-province`}
												type="text"
												autoComplete="address-level1"
												placeholder={pick({
													vi: "Ví dụ: TP. Hồ Chí Minh",
													en: "E.g. Ho Chi Minh City",
												})}
												value={form.province}
												onChange={update("province")}
												aria-invalid={Boolean(
													touched.province &&
													errors.province,
												)}
											/>
											{fieldError("province")}
										</label>
										<label>
											<span>
												{pick({
													vi: "Quận / Huyện",
													en: "District",
												})}{" "}
												*
											</span>
											<input
												id={`mer-checkout-${uid}-district`}
												type="text"
												autoComplete="address-level2"
												placeholder={pick({
													vi: "Ví dụ: Quận 1",
													en: "E.g. District 1",
												})}
												value={form.district}
												onChange={update("district")}
												aria-invalid={Boolean(
													touched.district &&
													errors.district,
												)}
											/>
											{fieldError("district")}
										</label>
										<label>
											<span>
												{pick({
													vi: "Phường / Xã",
													en: "Ward",
												})}{" "}
												*
											</span>
											<input
												id={`mer-checkout-${uid}-ward`}
												type="text"
												autoComplete="address-level3"
												placeholder={pick({
													vi: "Ví dụ: Phường Bến Nghé",
													en: "E.g. Ben Nghe Ward",
												})}
												value={form.ward}
												onChange={update("ward")}
												aria-invalid={Boolean(
													touched.ward && errors.ward,
												)}
											/>
											{fieldError("ward")}
										</label>
										<label>
											<span>
												{pick({
													vi: "Ghi chú thêm",
													en: "Extra note",
												})}
											</span>
											<input
												type="text"
												placeholder={pick({
													vi: "Thời gian nhận hàng mong muốn, yêu cầu riêng…",
													en: "Preferred delivery time, special requests…",
												})}
												value={form.note}
												onChange={update("note")}
											/>
										</label>
									</div>
								</div>

								{quote?.shippingConfigured &&
								quote.shippingOptions.length > 0 ? (
									<div className={cart.panel}>
										<h2>
											{pick({
												vi: "Phương thức giao hàng",
												en: "Delivery method",
											})}
										</h2>
										<div
											className={cart.payGrid}
											role="radiogroup"
											aria-label={pick({
												vi: "Phương thức giao hàng",
												en: "Delivery method",
											})}
										>
											{quote.shippingOptions.map(
												(option) => (
													<label
														key={option.name}
														className={`${cart.payCard} ${
															(shippingMethod ||
																quote.shippingMethod) ===
															option.name
																? cart.payCardActive
																: ""
														}`}
													>
														<input
															type="radio"
															name="mer-tech-shipping"
															value={option.name}
															checked={
																(shippingMethod ||
																	quote.shippingMethod) ===
																option.name
															}
															onChange={() =>
																setShippingMethod(
																	option.name,
																)
															}
														/>
														<span
															className={
																cart.payText
															}
														>
															<strong>
																{option.name}
															</strong>
															<span>
																{option.feeVnd >
																0
																	? formatVnd(
																			option.feeVnd,
																		)
																	: pick({
																			vi: "Miễn phí giao hàng",
																			en: "Free delivery",
																		})}
																{option.estimatedDaysMin
																	? ` · ${option.estimatedDaysMin}–${option.estimatedDaysMax ?? option.estimatedDaysMin} ${pick({ vi: "ngày", en: "days" })}`
																	: ""}
															</span>
														</span>
														<span
															className={
																cart.payDot
															}
															aria-hidden="true"
														/>
													</label>
												),
											)}
										</div>
									</div>
								) : null}

								<div className={cart.panel}>
									<h2>
										{pick({
											vi: "Phương thức thanh toán",
											en: "Payment method",
										})}
									</h2>
									<div
										className={cart.payGrid}
										role="radiogroup"
										aria-label={pick({
											vi: "Phương thức thanh toán",
											en: "Payment method",
										})}
									>
										{PAYMENT_METHODS.map((method) => (
											<label
												key={method.id}
												className={`${cart.payCard} ${
													payment === method.id
														? cart.payCardActive
														: ""
												}`}
											>
												<input
													type="radio"
													name="mer-tech-payment"
													value={method.id}
													checked={
														payment === method.id
													}
													onChange={() =>
														setPayment(method.id)
													}
												/>
												<span
													className={cart.payIcon}
													aria-hidden="true"
												>
													{method.icon}
												</span>
												<span className={cart.payText}>
													<strong>
														{pick(method.title)}
													</strong>
													<span>
														{pick(method.desc)}
													</span>
												</span>
												<span
													className={cart.payDot}
													aria-hidden="true"
												/>
											</label>
										))}
									</div>
									<p className={cart.summaryNote}>
										{pick({
											vi: "MER không thu tiền trực tuyến trên trang này: mọi khoản thanh toán chỉ thực hiện sau khi MER liên hệ xác nhận hàng và tổng tiền với bạn.",
											en: "MER does not collect payment online on this page: you only pay after MER contacts you to confirm stock and the total.",
										})}
									</p>
								</div>
							</div>

							<aside className={`${cart.panel} ${cart.summary}`}>
								<h2>
									{pick({
										vi: "Tóm tắt đơn hàng",
										en: "Order summary",
									})}
								</h2>
								<ul className={cart.sumLines}>
									{lines.map((line) => (
										<li
											key={techLineKey(line)}
											className={cart.sumLine}
										>
											<span
												className={cart.sumThumb}
												aria-hidden="true"
											>
												{/* eslint-disable-next-line @next/next/no-img-element */}
												<img
													src={lineCover(line)}
													alt=""
													width={96}
													height={96}
													loading="lazy"
													decoding="async"
												/>
												<em>{line.qty}</em>
											</span>
											<span className={cart.sumLineTitle}>
												{line.title}
											</span>
											<strong>
												{formatVnd(
													line.priceVnd * line.qty,
												)}
											</strong>
										</li>
									))}
								</ul>
								<SummaryRows totals={totals} quote={quote} />
								<TechCouponBox />
								<TechCartSyncNote />
								<div className={cart.summaryActions}>
									<button
										type="submit"
										className={styles.btnGold}
										disabled={saving}
									>
										{saving
											? t("mer.landing.submitSaving")
											: `${pick({ vi: "Đặt hàng", en: "Place order" })} · ${formatVnd(quote ? quote.grandTotalVnd : totals.subtotalVnd - totals.discountVnd)}`}
									</button>
									<Link
										href="/mer-tech/gio-hang"
										className={styles.btnBrown}
									>
										←{" "}
										{pick({
											vi: "Quay lại giỏ hàng",
											en: "Back to cart",
										})}
									</Link>
								</div>
								{status === "failed" ? (
									<p className={cart.formFailed} role="alert">
										{failure && failure !== "HONEYPOT"
											? failure === "CART_UNAVAILABLE"
												? pick({
														vi: "Chưa kết nối được hệ thống đặt hàng của MER nên đơn chưa được tạo.",
														en: "Could not reach MER's ordering system, so no order was created yet.",
													})
												: failure
											: t(
													"mer.landing.submitFailed",
												)}{" "}
										{pick({
											vi: "Giỏ hàng và thông tin bạn đã điền vẫn được giữ nguyên — thử gửi lại, hoặc",
											en: "Your cart and details are kept as-is — try again, or",
										})}{" "}
										<a
											href={ZALO_URL}
											target="_blank"
											rel="noopener noreferrer"
										>
											{pick({
												vi: "nhắn Zalo cho MER",
												en: "message MER on Zalo",
											})}
										</a>
										.
									</p>
								) : null}
							</aside>
						</form>
					)}
				</div>
			</section>
		</>
	);
}
