"use client";

/**
 * MER Tech cart + checkout (frontend only).
 *
 * The cart lives in localStorage (key "mer-tech-cart-v1") as price
 * snapshots of real published products: a line is only ever added
 * from a TechProduct that carries a real priceVnd, and the snapshot
 * keeps slug/title/prices/cover/category so the cart and checkout
 * pages render without refetching the catalogue. Nothing here
 * invents a shipping fee, a promotion or a live payment gateway:
 * checkout sends the order through the existing MER submission
 * inbox (kind "order", same endpoint/helper as pillar-forms) and
 * MER confirms stock, delivery fee and payment details with the
 * customer before any money moves.
 *
 * Contract for the catalogue/detail flows:
 *   addToTechCart(product, qty?) — merge into the cart, notify UI
 *   <TechCartButton />           — header/hero button with live badge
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
import { PageHero, ZALO_URL } from "./ui";
import { isValidVnPhone } from "./pillar-forms";
import {
	TECH_CATEGORIES,
	categoryOf,
	formatVnd,
	type Localized,
	type TechProduct,
} from "./pillars-data";
import {
	submissionErrorMessage,
	submitMerSubmission,
	type SubmissionFailure,
} from "./submissions";

export const TECH_CART_STORAGE_KEY = "mer-tech-cart-v1";
export const TECH_CART_EVENT = "mer-tech-cart-changed";
const MAX_QTY = 999;
const FALLBACK_COVER = "/images/mer-wide-img-electronics.svg";

export interface TechCartLine {
	slug: string;
	title: string;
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
}

function clampQty(value: number): number {
	if (!Number.isFinite(value)) return 1;
	return Math.min(MAX_QTY, Math.max(1, Math.round(value)));
}

function positivePrice(value: unknown): number | null {
	const amount = typeof value === "number" ? value : Number(value);
	return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null;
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
		const title = typeof row.title === "string" ? row.title.trim() : "";
		const priceVnd = positivePrice(row.priceVnd);
		if (!slug || !title || priceVnd === null) continue;
		const compareAt = positivePrice(row.compareAtPriceVnd);
		const existing = lines.find((line) => line.slug === slug);
		if (existing) {
			existing.qty = clampQty(existing.qty + clampQty(Number(row.qty)));
			continue;
		}
		lines.push({
			slug,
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
	return { count, subtotalVnd, savingsVnd };
}

/**
 * Add a published product to the cart. Products without a real
 * price (priceVnd null = "ask MER") are never added — those go
 * through the order/enquiry form or Zalo instead. Re-adding the
 * same slug merges quantities and refreshes the price snapshot.
 */
export function addToTechCart(product: TechProduct, qty?: number): void {
	if (typeof window === "undefined") return;
	const priceVnd = positivePrice(product.priceVnd);
	if (priceVnd === null || !product.slug || !product.title) return;
	const amount = clampQty(qty ?? 1);
	const compareAt = positivePrice(product.compareAtPriceVnd);
	const lines = readTechCart();
	const existing = lines.find((line) => line.slug === product.slug);
	if (existing) {
		existing.qty = clampQty(existing.qty + amount);
		existing.title = product.title;
		existing.priceVnd = priceVnd;
		existing.compareAtPriceVnd =
			compareAt !== null && compareAt > priceVnd ? compareAt : null;
		existing.coverImageUrl =
			product.coverImageUrl || existing.coverImageUrl;
		existing.category = product.category || existing.category;
	} else {
		lines.push({
			slug: product.slug,
			title: product.title,
			priceVnd,
			compareAtPriceVnd:
				compareAt !== null && compareAt > priceVnd ? compareAt : null,
			coverImageUrl: product.coverImageUrl,
			category: product.category,
			qty: amount,
		});
	}
	writeTechCart(lines);
}

export function setTechCartQty(slug: string, qty: number): void {
	writeTechCart(
		readTechCart().map((line) =>
			line.slug === slug ? { ...line, qty: clampQty(qty) } : line,
		),
	);
}

export function removeFromTechCart(slug: string): void {
	writeTechCart(readTechCart().filter((line) => line.slug !== slug));
}

export function clearTechCart(): void {
	writeTechCart([]);
}

export interface TechCartState extends TechCartTotals {
	lines: TechCartLine[];
	/** False until localStorage has been read on the client. */
	ready: boolean;
	setQty: (slug: string, qty: number) => void;
	remove: (slug: string) => void;
	clear: () => void;
}

/** Live cart state: same-tab custom event + cross-tab storage event. */
export function useTechCart(): TechCartState {
	const [lines, setLines] = useState<TechCartLine[]>([]);
	const [ready, setReady] = useState(false);
	useEffect(() => {
		const sync = () => {
			setLines(readTechCart());
			setReady(true);
		};
		sync();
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
	}, []);
	const totals = useMemo(() => cartTotals(lines), [lines]);
	return {
		lines,
		ready,
		...totals,
		setQty: useCallback((slug, qty) => setTechCartQty(slug, qty), []),
		remove: useCallback((slug) => removeFromTechCart(slug), []),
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

function SummaryRows({ totals }: { totals: TechCartTotals }) {
	const { pick } = useLanguage();
	return (
		<dl className={cart.sumRows}>
			<div className={cart.sumRow}>
				<dt>
					{pick({ vi: "Tạm tính", en: "Subtotal" })} ({totals.count}{" "}
					{pick({ vi: "sản phẩm", en: "items" })})
				</dt>
				<dd>{formatVnd(totals.subtotalVnd)}</dd>
			</div>
			{totals.savingsVnd > 0 ? (
				<div className={`${cart.sumRow} ${cart.sumSavings}`}>
					<dt>
						{pick({
							vi: "Đã tiết kiệm so với giá gạch",
							en: "Saved versus struck-through prices",
						})}
					</dt>
					<dd>{formatVnd(totals.savingsVnd)}</dd>
				</div>
			) : null}
			<div className={cart.sumRow}>
				<dt>{pick({ vi: "Phí giao hàng", en: "Delivery fee" })}</dt>
				<dd className={cart.sumMuted}>
					{pick({
						vi: "MER xác nhận khi liên hệ",
						en: "Confirmed by MER on contact",
					})}
				</dd>
			</div>
			<div className={`${cart.sumRow} ${cart.sumTotal}`}>
				<dt>{pick({ vi: "Tổng tạm tính", en: "Estimated total" })}</dt>
				<dd>{formatVnd(totals.subtotalVnd)}</dd>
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
				<img src={FALLBACK_COVER} alt="" />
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
												key={line.slug}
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
														loading="lazy"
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
																	line.slug,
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
																	line.slug,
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

type PaymentMethod = "cod" | "bank-transfer" | "zalo";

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
	{
		id: "zalo",
		title: { vi: "Liên hệ Zalo chốt đơn", en: "Confirm via Zalo" },
		desc: {
			vi: "Gửi đơn tại đây rồi nhắn Zalo cho MER để chốt hàng, cách giao và thanh toán trực tiếp với team.",
			en: "Send the order here, then message MER on Zalo to settle stock, delivery and payment directly with the team.",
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
				<path d="M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12Z" />
				<path d="M8.5 11h.01M12 11h.01M15.5 11h.01" />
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
	name: string;
	phone: string;
	email: string;
	address: string;
	province: string;
	payment: Localized;
	lines: TechCartLine[];
	totals: TechCartTotals;
}

export function TechCheckoutView() {
	const { t, pick, language } = useLanguage();
	const { lines, ready, clear, ...totals } = useTechCart();
	const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
	const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");
	const [failure, setFailure] = useState<SubmissionFailure | null>(null);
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
		note: "",
	});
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
	if (form.address.trim().length < 8)
		errors.address = pick({
			vi: "Vui lòng nhập địa chỉ nhận hàng đầy đủ (số nhà, đường, phường/xã, quận/huyện).",
			en: "Please enter your full delivery address (street, ward, district).",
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

	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (savingRef.current || lines.length === 0) return;
		setTouched({
			name: true,
			phone: true,
			email: true,
			address: true,
			province: true,
		});
		const firstError = [
			"name",
			"phone",
			"email",
			"address",
			"province",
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
		const snapshotTotals = { ...totals };
		try {
			const result = await submitMerSubmission({
				kind: "order",
				name: form.name,
				phone: form.phone,
				email: form.email.trim() || undefined,
				subject: `${pick({ vi: "Đặt hàng MER Tech (giỏ hàng)", en: "MER Tech cart order" })}: ${snapshotTotals.count} ${pick({ vi: "sản phẩm", en: "items" })} — ${formatVnd(snapshotTotals.subtotalVnd)}`,
				message: [
					pick({
						vi: "Đơn hàng từ giỏ MER Tech:",
						en: "Order from the MER Tech cart:",
					}),
					...snapshotLines.map(
						(line) =>
							`- ${line.title} × ${line.qty} = ${formatVnd(line.priceVnd * line.qty)} (${pick({ vi: "đơn giá", en: "unit price" })} ${formatVnd(line.priceVnd)})`,
					),
					`${pick({ vi: "Tạm tính", en: "Subtotal" })}: ${formatVnd(snapshotTotals.subtotalVnd)}`,
					snapshotTotals.savingsVnd > 0
						? `${pick({ vi: "Đã tiết kiệm so với giá gạch", en: "Saved versus struck-through prices" })}: ${formatVnd(snapshotTotals.savingsVnd)}`
						: "",
					`${pick({ vi: "Phí giao hàng", en: "Delivery fee" })}: ${pick({ vi: "MER xác nhận khi liên hệ", en: "to be confirmed by MER" })}`,
					`${pick({ vi: "Tổng tạm tính", en: "Estimated total" })}: ${formatVnd(snapshotTotals.subtotalVnd)}`,
					`${pick({ vi: "Phương thức thanh toán", en: "Payment method" })}: ${pick(method.title)}`,
					`${pick({ vi: "Họ tên", en: "Name" })}: ${form.name.trim()}`,
					`${pick({ vi: "Số điện thoại", en: "Phone" })}: ${form.phone.trim()}`,
					form.email.trim() ? `Email: ${form.email.trim()}` : "",
					`${pick({ vi: "Địa chỉ nhận hàng", en: "Delivery address" })}: ${form.address.trim()}, ${form.province.trim()}`,
					form.note.trim()
						? `${pick({ vi: "Ghi chú", en: "Note" })}: ${form.note.trim()}`
						: "",
				]
					.filter(Boolean)
					.join("\n"),
				channel: "form",
				locale: language,
				honeypot,
				payload: {
					pillar: "mer-tech",
					source: "cart-checkout",
					items: snapshotLines.map((line) => ({
						slug: line.slug,
						title: line.title,
						category: line.category,
						priceVnd: line.priceVnd,
						compareAtPriceVnd: line.compareAtPriceVnd,
						quantity: line.qty,
						lineTotalVnd: line.priceVnd * line.qty,
					})),
					itemCount: snapshotTotals.count,
					subtotalVnd: snapshotTotals.subtotalVnd,
					savingsVnd: snapshotTotals.savingsVnd,
					totalVnd: snapshotTotals.subtotalVnd,
					paymentMethod: method.id,
					paymentMethodLabel: method.title.vi,
					address: form.address.trim(),
					province: form.province.trim(),
					note: form.note.trim(),
				},
			});
			if (result.ok) {
				setPlaced({
					name: form.name.trim(),
					phone: form.phone.trim(),
					email: form.email.trim(),
					address: form.address.trim(),
					province: form.province.trim(),
					payment: method.title,
					lines: snapshotLines,
					totals: snapshotTotals,
				});
				clear();
				setStatus("idle");
				window.scrollTo({ top: 0, behavior: "smooth" });
			} else {
				setStatus("failed");
				setFailure(result);
			}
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
									vi: "MER Tech đã nhận đơn của bạn và đưa vào hộp thư xử lý. Bước tiếp theo: MER liên hệ qua số điện thoại bạn để lại để xác nhận tình trạng hàng, phí giao và tổng tiền cuối cùng — bạn chưa cần thanh toán gì lúc này.",
									en: "MER Tech received your order. Next step: MER contacts you on the phone number provided to confirm stock, the delivery fee and the final total — no payment is needed now.",
								})}
							</p>
							<ul className={cart.successLines}>
								{placed.lines.map((line) => (
									<li key={line.slug}>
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
									<dd>
										{placed.address}, {placed.province}
									</dd>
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
									<dd>
										{formatVnd(placed.totals.subtotalVnd)}
									</dd>
								</div>
							</dl>
							<p className={cart.summaryNote}>
								{pick({
									vi: "Phí giao hàng được MER xác nhận trong cuộc gọi/nhắn tin xác nhận đơn. Muốn chốt nhanh hơn, nhắn Zalo cho MER kèm số điện thoại bạn vừa đặt.",
									en: "The delivery fee is confirmed in MER's confirmation call/message. To speed things up, message MER on Zalo with the phone number you ordered with.",
								})}
							</p>
							<div className={cart.emptyActions}>
								<Link
									href="/mer-tech"
									className={styles.btnGold}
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
													vi: "Số nhà, đường, phường/xã, quận/huyện",
													en: "Street, ward, district",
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
											key={line.slug}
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
													loading="lazy"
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
								<SummaryRows totals={totals} />
								<div className={cart.summaryActions}>
									<button
										type="submit"
										className={styles.btnGold}
										disabled={saving}
									>
										{saving
											? t("mer.landing.submitSaving")
											: `${pick({ vi: "Đặt hàng", en: "Place order" })} · ${formatVnd(totals.subtotalVnd)}`}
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
										{failure
											? submissionErrorMessage(
													failure,
													t,
													t(
														"mer.landing.submitFailed",
													),
												)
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
