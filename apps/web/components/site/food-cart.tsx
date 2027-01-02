"use client";

/**
 * MER Ăn Vặt cart (MARK3): multi-dish cart persisted in localStorage,
 * priced by the backend quote endpoint (menu prices + the delivery
 * fee of an admin-configured zone). When no zone is configured the
 * panel says so plainly — MER states the fee at confirmation — and
 * never shows an invented number. Checkout places a real food order
 * (pending kitchen confirmation) and returns its tracking code;
 * the tracking form reads the kitchen status by code + phone.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "../landing/landing.module.css";
import pillar from "./pillars.module.css";
import { useLanguage } from "./language";
import { ZALO_URL } from "./ui";
import { formatVnd, type FoodItem } from "./pillars-data";
import { isValidVnPhone } from "./pillar-forms";
import {
	fetchFoodDeliveryZones,
	placeFoodOrder,
	quoteFoodOrder,
	trackFoodOrder,
	type FoodDeliveryZone,
	type FoodOrderView,
	type FoodQuote,
} from "./storefront-api";
import { MoneyText } from "./money-ui";

const CART_KEY = "mer-food-cart-v1";
const CART_EVENT = "mer-food-cart-changed";

export interface FoodCartEntry {
	slug: string;
	quantity: number;
	note: string;
}

function readCart(): FoodCartEntry[] {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.localStorage.getItem(CART_KEY);
		const parsed = raw ? (JSON.parse(raw) as unknown) : [];
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter(
				(entry): entry is FoodCartEntry =>
					Boolean(entry) &&
					typeof entry === "object" &&
					typeof (entry as FoodCartEntry).slug === "string" &&
					Number.isInteger((entry as FoodCartEntry).quantity),
			)
			.map((entry) => ({
				slug: entry.slug,
				quantity: Math.min(99, Math.max(1, entry.quantity)),
				note: typeof entry.note === "string" ? entry.note : "",
			}))
			.slice(0, 50);
	} catch {
		return [];
	}
}

function writeCart(entries: FoodCartEntry[]): void {
	try {
		window.localStorage.setItem(CART_KEY, JSON.stringify(entries));
	} catch {
		// Storage full/blocked: the in-page state still works.
	}
	window.dispatchEvent(new Event(CART_EVENT));
}

/** Add one dish (or bump its quantity) from a card/detail button. */
export function addToFoodCart(slug: string, quantity = 1): void {
	const entries = readCart();
	const existing = entries.find((entry) => entry.slug === slug);
	if (existing) {
		existing.quantity = Math.min(99, existing.quantity + quantity);
	} else {
		entries.push({ slug, quantity, note: "" });
	}
	writeCart(entries);
}

function useFoodCart(): [FoodCartEntry[], (entries: FoodCartEntry[]) => void] {
	const [entries, setEntries] = useState<FoodCartEntry[]>([]);
	useEffect(() => {
		const sync = () => setEntries(readCart());
		sync();
		window.addEventListener(CART_EVENT, sync);
		window.addEventListener("storage", sync);
		return () => {
			window.removeEventListener(CART_EVENT, sync);
			window.removeEventListener("storage", sync);
		};
	}, []);
	const update = useCallback((next: FoodCartEntry[]) => {
		setEntries(next);
		writeCart(next);
	}, []);
	return [entries, update];
}

const STATUS_LABEL: Record<string, { vi: string; en: string }> = {
	pending: { vi: "Chờ MER xác nhận", en: "Awaiting MER confirmation" },
	confirmed: { vi: "MER đã xác nhận", en: "Confirmed by MER" },
	preparing: { vi: "Bếp đang chuẩn bị", en: "Kitchen is preparing" },
	delivering: { vi: "Đang giao", en: "Delivering" },
	done: { vi: "Đã giao xong", en: "Delivered" },
	cancelled: { vi: "Đã hủy", en: "Cancelled" },
};

/** Add-to-cart button for dish cards/detail; honest when not orderable. */
export function FoodAddButton({ item }: { item: FoodItem }) {
	const { pick } = useLanguage();
	const [added, setAdded] = useState(false);
	if (item.available === false || !item.priceVnd) {
		return (
			<a
				className={pillar.techAskBtn}
				href={ZALO_URL}
				target="_blank"
				rel="noopener noreferrer"
			>
				{item.available === false
					? pick({ vi: "Tạm hết — hỏi MER qua Zalo", en: "Temporarily out — ask on Zalo" })
					: pick({ vi: "Hỏi giá qua Zalo", en: "Ask the price on Zalo" })}
			</a>
		);
	}
	return (
		<button
			type="button"
			className={pillar.techAddBtn}
			aria-live="polite"
			onClick={() => {
				addToFoodCart(item.slug);
				setAdded(true);
				window.setTimeout(() => setAdded(false), 2000);
				document
					.getElementById("gio-mon")
					?.scrollIntoView({ behavior: "smooth", block: "start" });
			}}
		>
			{added
				? pick({ vi: "Đã thêm vào giỏ ✓", en: "Added to cart ✓" })
				: pick({ vi: "Thêm vào giỏ món", en: "Add to food cart" })}
		</button>
	);
}


/** Kitchen order summary shared by the cart panel and track page. */
function FoodOrderSummary({ order }: { order: FoodOrderView }) {
	const { pick } = useLanguage();
	return (
		<div className={pillar.foodOrderSummary}>
			<p>
				<strong>
					{pick({ vi: "Mã đơn", en: "Order code" })}: {order.code}
				</strong>{" "}
				· {pick(STATUS_LABEL[order.status] ?? { vi: order.status, en: order.status })}
			</p>
			<ul>
				{order.lines.map((line) => (
					<li key={line.slug}>
						{line.quantity} × {line.title} — {formatVnd(line.lineTotalVnd)}
					</li>
				))}
			</ul>
			<p>
				{pick({ vi: "Tiền món", en: "Subtotal" })}: {formatVnd(order.subtotalVnd)}
				{" · "}
				{pick({ vi: "Phí giao", en: "Delivery fee" })}:{" "}
				{order.deliveryFeeVnd === null
					? pick({ vi: "MER báo khi xác nhận", en: "stated by MER at confirmation" })
					: formatVnd(order.deliveryFeeVnd)}
				{order.totalVnd !== null
					? ` · ${pick({ vi: "Tổng", en: "Total" })}: ${formatVnd(order.totalVnd)}`
					: ""}
			</p>
			{order.cancelReason ? (
				<p>
					{pick({ vi: "Lý do hủy", en: "Cancel reason" })}: {order.cancelReason}
				</p>
			) : null}
			{order.timeline && order.timeline.length > 0 ? (
				<ol className={pillar.foodTimeline}>
					{order.timeline.map((entry, index) => (
						<li key={`${entry.status}-${index}`}>
							{pick(STATUS_LABEL[entry.status] ?? { vi: entry.status, en: entry.status })}
							{entry.note ? ` — ${entry.note}` : ""}
						</li>
					))}
				</ol>
			) : null}
		</div>
	);
}

/**
 * Dedicated kitchen-status lookup (code + phone), shared by the cart
 * panel and /mer-market/an-vat/tra-cuu-don so a customer who left the
 * menu page can still track. Prefill from the query string
 * (?ma=AV-XXXXXX&sdt=...) when arriving from the order success state.
 */
export function FoodTrackForm({
	initialCode = "",
	initialPhone = "",
	standalone = false,
}: {
	initialCode?: string;
	initialPhone?: string;
	/** Wrap in the light form card when not inside the cart panel. */
	standalone?: boolean;
}) {
	const { pick } = useLanguage();
	const [trackCode, setTrackCode] = useState(initialCode);
	const [trackPhone, setTrackPhone] = useState(initialPhone);
	const [tracked, setTracked] = useState<FoodOrderView | null>(null);
	const [trackError, setTrackError] = useState("");
	const [tracking, setTracking] = useState(false);
	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const code = params.get("ma");
		const phone = params.get("sdt");
		if (code) setTrackCode(code.slice(0, 40));
		if (phone) setTrackPhone(phone.slice(0, 20));
	}, []);
	const handleTrack = async (event: React.FormEvent) => {
		event.preventDefault();
		if (!trackCode.trim() || !isValidVnPhone(trackPhone)) {
			setTrackError(
				pick({
					vi: "Nhập mã đơn (dạng AV-XXXXXX) và số điện thoại đã đặt món.",
					en: "Enter the order code (AV-XXXXXX) and the phone you ordered with.",
				}),
			);
			return;
		}
		setTracking(true);
		setTrackError("");
		setTracked(null);
		try {
			const result = await trackFoodOrder(trackCode.trim(), trackPhone.trim());
			if (result.ok) {
				setTracked(result.order);
			} else {
				setTrackError(
					pick({
						vi: "Không thấy đơn với mã và số điện thoại này. Kiểm tra lại mã đơn (dạng AV-XXXXXX) và số điện thoại đã đặt.",
						en: "No order matches this code and phone. Check the order code (AV-XXXXXX) and the phone you ordered with.",
					}),
				);
			}
		} finally {
			setTracking(false);
		}
	};
	return (
		<form className={`${pillar.form} ${pillar.foodTrackForm} ${standalone ? pillar.formCard : ""}`} onSubmit={handleTrack} noValidate>
			<h4 className={pillar.full}>
				{pick({ vi: "Tra cứu trạng thái bếp", en: "Track kitchen status" })}
			</h4>
			<label>
				<span>{pick({ vi: "Mã đơn", en: "Order code" })}</span>
				<input
					type="text"
					placeholder="AV-XXXXXX"
					autoComplete="off"
					value={trackCode}
					onChange={(event) => setTrackCode(event.target.value)}
				/>
			</label>
			<label>
				<span>{pick({ vi: "Số điện thoại đã đặt", en: "Phone you ordered with" })}</span>
				<input
					type="tel"
					inputMode="tel"
					autoComplete="tel"
					value={trackPhone}
					onChange={(event) => setTrackPhone(event.target.value)}
				/>
			</label>
			<div className={`${pillar.full} ${pillar.formActions}`}>
				<button type="submit" className={styles.btnBrown} disabled={tracking}>
					{tracking
						? pick({ vi: "Đang tra cứu…", en: "Tracking…" })
						: pick({ vi: "Tra cứu đơn món", en: "Track food order" })}
				</button>
			</div>
			{trackError ? (
				<p className={`${pillar.full} ${pillar.formFailed}`} role="alert">
					{trackError}
				</p>
			) : null}
			{tracked ? (
				<div className={`${pillar.full} ${pillar.formSent}`} role="status">
					<FoodOrderSummary order={tracked} />
				</div>
			) : null}
		</form>
	);
}

export function FoodCartPanel({ items }: { items: FoodItem[] }) {
	const { pick, language } = useLanguage();
	const [entries, setEntries] = useFoodCart();
	const [zones, setZones] = useState<FoodDeliveryZone[] | null>(null);
	const [zonesConfigured, setZonesConfigured] = useState<boolean | null>(null);
	const [zoneCode, setZoneCode] = useState("");
	const [quote, setQuote] = useState<FoodQuote | null>(null);
	const [quoteError, setQuoteError] = useState("");
	const [form, setForm] = useState({
		name: "",
		phone: "",
		address: "",
		area: "",
		date: "",
		time: "",
		note: "",
	});
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [honeypot, setHoneypot] = useState("");
	const [placing, setPlacing] = useState(false);
	const [placed, setPlaced] = useState<FoodOrderView | null>(null);
	const [placeError, setPlaceError] = useState("");
	const quoteSeq = useRef(0);

	const bySlug = useMemo(
		() => new Map(items.map((item) => [item.slug, item])),
		[items],
	);
	const lines = useMemo(
		() =>
			entries.map((entry) => ({ entry, item: bySlug.get(entry.slug) })),
		[entries, bySlug],
	);
	const orderable = lines.filter(
		({ item }) => item && item.available !== false && item.priceVnd,
	);
	const localSubtotal = orderable.reduce(
		(sum, { entry, item }) => sum + (item!.priceVnd ?? 0) * entry.quantity,
		0,
	);

	useEffect(() => {
		let cancelled = false;
		void fetchFoodDeliveryZones().then((result) => {
			if (cancelled) return;
			if (result) {
				setZones(result.zones);
				setZonesConfigured(result.configured);
			} else {
				setZones([]);
				setZonesConfigured(false);
			}
		});
		return () => {
			cancelled = true;
		};
	}, []);

	// Server quote whenever the cart / zone / area changes.
	useEffect(() => {
		if (orderable.length === 0) {
			setQuote(null);
			setQuoteError("");
			return;
		}
		const seq = ++quoteSeq.current;
		const timer = window.setTimeout(() => {
			void quoteFoodOrder({
				lines: orderable.map(({ entry }) => ({
					slug: entry.slug,
					quantity: entry.quantity,
					note: entry.note || undefined,
				})),
				zoneCode: zoneCode || undefined,
				deliveryArea: form.area || undefined,
				locale: language,
			}).then((result) => {
				if (quoteSeq.current !== seq) return;
				if (result.ok) {
					setQuote(result.quote);
					setQuoteError("");
				} else {
					setQuote(null);
					setQuoteError(
						result.status === 400
							? pick({
									vi: "Giỏ món hoặc khu vực giao chưa hợp lệ (có thể chưa đạt đơn tối thiểu của khu vực). Kiểm tra lại hoặc nhắn Zalo cho MER.",
									en: "The cart or delivery area is not valid yet (the zone minimum may not be met). Check again or message MER on Zalo.",
								})
							: pick({
									vi: "Chưa tính được phí giao lúc này. Bạn vẫn gửi đơn được — MER xác nhận tổng tiền trước khi chuẩn bị.",
									en: "The delivery fee cannot be calculated right now. You can still send the order — MER confirms the total before preparing.",
								}),
					);
				}
			});
		}, 350);
		return () => window.clearTimeout(timer);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [entries, zoneCode, form.area]);

	const setQuantity = (slug: string, quantity: number) => {
		setEntries(
			entries
				.map((entry) =>
					entry.slug === slug
						? { ...entry, quantity: Math.min(99, Math.max(0, quantity)) }
						: entry,
				)
				.filter((entry) => entry.quantity > 0),
		);
	};
	const removeLine = (slug: string) =>
		setEntries(entries.filter((entry) => entry.slug !== slug));

	const update =
		(field: keyof typeof form) =>
		(
			event: React.ChangeEvent<
				HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
			>,
		) =>
			setForm((current) => ({ ...current, [field]: event.target.value }));

	const handlePlace = async (event: React.FormEvent) => {
		event.preventDefault();
		const nextErrors: Record<string, string> = {};
		if (form.name.trim().length < 2)
			nextErrors.name = pick({ vi: "Nhập tên của bạn", en: "Enter your name" });
		if (!isValidVnPhone(form.phone))
			nextErrors.phone = pick({
				vi: "Số điện thoại chưa đúng (di động Việt Nam)",
				en: "Enter a valid Vietnamese mobile number",
			});
		if (!form.address.trim())
			nextErrors.address = pick({
				vi: "Nhập địa chỉ giao hàng",
				en: "Enter the delivery address",
			});
		if (orderable.length === 0)
			nextErrors.cart = pick({
				vi: "Giỏ món đang trống — thêm món từ thực đơn trước",
				en: "Your food cart is empty — add dishes from the menu first",
			});
		setErrors(nextErrors);
		if (Object.keys(nextErrors).length > 0) return;
		setPlacing(true);
		setPlaceError("");
		try {
			const result = await placeFoodOrder({
				name: form.name.trim(),
				phone: form.phone.trim(),
				address: form.address.trim(),
				deliveryArea: form.area.trim() || undefined,
				zoneCode: zoneCode || undefined,
				note: form.note.trim() || undefined,
				preferredDate: form.date || undefined,
				preferredTime: form.time || undefined,
				locale: language,
				honeypot,
				lines: orderable.map(({ entry }) => ({
					slug: entry.slug,
					quantity: entry.quantity,
					note: entry.note || undefined,
				})),
			});
			if (result.ok) {
				setPlaced(result.order);
				setEntries([]);
			} else {
				setPlaceError(
					result.status === 429
						? pick({
								vi: "Bạn gửi hơi nhanh. Chờ một chút rồi thử lại, hoặc nhắn Zalo cho MER.",
								en: "Too many attempts. Wait a moment and retry, or message MER on Zalo.",
							})
						: pick({
								vi: "Chưa gửi được đơn. Kiểm tra lại thông tin món/khu vực, hoặc nhắn Zalo cho MER để đặt trực tiếp.",
								en: "The order could not be sent. Check the dishes/area, or order directly via Zalo.",
							}),
				);
			}
		} finally {
			setPlacing(false);
		}
	};

	const feeLine = () => {
		if (quote?.feeStatus === "free")
			return pick({ vi: "Miễn phí giao", en: "Free delivery" });
		if (quote?.feeStatus === "configured" && quote.deliveryFeeVnd !== null)
			return `${formatVnd(quote.deliveryFeeVnd)}${quote.deliveryZoneName ? ` (${quote.deliveryZoneName})` : ""}`;
		if (zonesConfigured === false)
			return pick({
				vi: "Chưa cấu hình — MER báo phí khi xác nhận đơn",
				en: "Not configured yet — MER states the fee at confirmation",
			});
		return pick({
			vi: "Chọn khu vực giao để xem phí — hoặc MER báo khi xác nhận",
			en: "Pick a delivery area to see the fee — or MER states it at confirmation",
		});
	};

	const orderSummary = (order: FoodOrderView) => <FoodOrderSummary order={order} />;

	return (
		<div className={pillar.formCard} id="gio-mon">
			<h3>{pick({ vi: "Giỏ món & đặt giao tận nơi", en: "Food cart & delivery order" })}</h3>
			<p className={pillar.formLead}>
				{pick({
					vi: "Thêm nhiều món vào giỏ, chọn khu vực giao để xem phí giao thật do MER cấu hình. MER xác nhận món, tổng tiền và giờ giao trước khi bếp chuẩn bị — bạn chưa cần thanh toán lúc gửi đơn.",
					en: "Add several dishes, pick a delivery area to see the real fee MER configured. MER confirms items, total and delivery time before the kitchen prepares — no payment is needed when you send the order.",
				})}
			</p>

			{placed ? (
				<div className={pillar.formSent} role="status">
					<p>
						{pick({
							vi: "MER Ăn Vặt đã nhận đơn của bạn và đang chờ xác nhận. Giữ mã đơn để tra cứu trạng thái bếp bên dưới.",
							en: "MER Ăn Vặt received your order, awaiting confirmation. Keep the order code to track the kitchen status below.",
						})}
					</p>
					{orderSummary(placed)}
					<p>
						<a href={`/mer-market/an-vat/tra-cuu-don?ma=${encodeURIComponent(placed.code)}&sdt=${encodeURIComponent(form.phone.trim())}`}>
							{pick({ vi: "Mở trang tra cứu đơn món để theo dõi trạng thái bếp →", en: "Open the food order tracking page to follow the kitchen →" })}
						</a>
					</p>
				</div>
			) : lines.length === 0 ? (
				<p className={pillar.formNote} role="status">
					{pick({
						vi: "Giỏ món đang trống. Bấm “Thêm vào giỏ món” ở món bạn thích trong thực đơn, hoặc gửi yêu cầu đặt món theo nhu cầu ở form bên cạnh.",
						en: "Your food cart is empty. Tap “Add to food cart” on dishes you like, or send a custom order request in the form beside this panel.",
					})}
				</p>
			) : (
				<form className={pillar.form} onSubmit={handlePlace} noValidate>
					<input
						type="text"
						name="website"
						value={honeypot}
						onChange={(event) => setHoneypot(event.target.value)}
						style={{
							position: "absolute",
							left: "-9999px",
							width: 1,
							height: 1,
							opacity: 0,
							pointerEvents: "none",
						}}
						tabIndex={-1}
						autoComplete="off"
						aria-hidden="true"
					/>
					<ul className={`${pillar.full} ${pillar.foodCartList}`}>
						{lines.map(({ entry, item }) => (
							<li key={entry.slug} className={pillar.foodCartLine}>
								<div className={pillar.foodCartLineMain}>
									<strong>{item?.title ?? entry.slug}</strong>
									<span>
										{item?.priceVnd
											? `${formatVnd(item.priceVnd)}${item.unit ? ` / ${item.unit}` : ""}`
											: pick({
													vi: "Món không còn trên thực đơn hoặc chưa có giá — xóa khỏi giỏ hoặc hỏi MER qua Zalo",
													en: "Dish no longer on the menu or unpriced — remove it or ask MER on Zalo",
												})}
									</span>
								</div>
								<div className={pillar.foodQty}>
									<button
										type="button"
										aria-label={pick({ vi: "Giảm số lượng", en: "Decrease quantity" })}
										onClick={() => setQuantity(entry.slug, entry.quantity - 1)}
									>
										−
									</button>
									<span aria-live="polite">{entry.quantity}</span>
									<button
										type="button"
										aria-label={pick({ vi: "Tăng số lượng", en: "Increase quantity" })}
										onClick={() => setQuantity(entry.slug, entry.quantity + 1)}
									>
										+
									</button>
								</div>
								<strong className={pillar.foodCartLineTotal}>
									{item?.priceVnd
										? formatVnd(item.priceVnd * entry.quantity)
										: "—"}
								</strong>
								<button
									type="button"
									className={pillar.foodRemoveBtn}
									onClick={() => removeLine(entry.slug)}
								>
									{pick({ vi: "Xóa", en: "Remove" })}
								</button>
							</li>
						))}
					</ul>
					{errors.cart ? (
						<p className={`${pillar.full} ${pillar.fieldError}`} role="alert">
							{errors.cart}
						</p>
					) : null}
					<div className={`${pillar.full} ${pillar.foodTotals}`} role="status">
						<p>
							{pick({ vi: "Tiền món", en: "Subtotal" })}:{" "}
							<strong><MoneyText value={quote?.subtotalVnd ?? localSubtotal} locale={language} /></strong>
						</p>
						<p>
							{pick({ vi: "Phí giao", en: "Delivery fee" })}: <strong>{feeLine()}</strong>
						</p>
						<p>
							{pick({ vi: "Tổng tiền", en: "Total" })}:{" "}
							<strong>
								{quote?.totalVnd !== null && quote?.totalVnd !== undefined
									? (<MoneyText value={quote.totalVnd} locale={language} />)
									: pick({
											vi: "MER xác nhận sau khi báo phí giao",
											en: "confirmed by MER once the fee is stated",
										})}
							</strong>
						</p>
						{quoteError ? <p className={pillar.fieldError}>{quoteError}</p> : null}
					</div>

					<label>
						<span>{pick({ vi: "Tên của bạn", en: "Your name" })} *</span>
						<input
							type="text"
							autoComplete="name"
							value={form.name}
							onChange={update("name")}
							aria-invalid={Boolean(errors.name)}
						/>
						{errors.name ? <p className={pillar.fieldError}>{errors.name}</p> : null}
					</label>
					<label>
						<span>{pick({ vi: "Số điện thoại", en: "Phone" })} *</span>
						<input
							type="tel"
							autoComplete="tel"
							inputMode="tel"
							value={form.phone}
							onChange={update("phone")}
							aria-invalid={Boolean(errors.phone)}
						/>
						{errors.phone ? <p className={pillar.fieldError}>{errors.phone}</p> : null}
					</label>
					<label className={pillar.full}>
						<span>{pick({ vi: "Địa chỉ giao hàng", en: "Delivery address" })} *</span>
						<input
							type="text"
							autoComplete="street-address"
							placeholder={pick({
								vi: "Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành",
								en: "Street, ward, district, city/province",
							})}
							value={form.address}
							onChange={update("address")}
							aria-invalid={Boolean(errors.address)}
						/>
						{errors.address ? (
							<p className={pillar.fieldError}>{errors.address}</p>
						) : null}
					</label>
					{zones && zones.length > 0 ? (
						<label>
							<span>{pick({ vi: "Khu vực giao", en: "Delivery area" })}</span>
							<select
								value={zoneCode}
								onChange={(event) => setZoneCode(event.target.value)}
							>
								<option value="">
									{pick({
										vi: "Tự nhận theo địa chỉ / khu vực khác",
										en: "Match from my address / another area",
									})}
								</option>
								{zones.map((zone) => (
									<option key={zone.code} value={zone.code}>
										{zone.name} — {formatVnd(zone.feeVnd)}
										{zone.minOrderVnd
											? ` (${pick({ vi: "đơn từ", en: "min" })} ${formatVnd(zone.minOrderVnd)})`
											: ""}
									</option>
								))}
							</select>
						</label>
					) : null}
					<label>
						<span>
							{pick({ vi: "Quận/huyện, phường/xã", en: "District / ward" })}
						</span>
						<input
							type="text"
							placeholder={pick({ vi: "Ví dụ: Quận 1", en: "E.g. District 1" })}
							value={form.area}
							onChange={update("area")}
						/>
					</label>
					<label>
						<span>{pick({ vi: "Ngày giao mong muốn", en: "Preferred date" })}</span>
						<input type="date" value={form.date} onChange={update("date")} />
					</label>
					<label>
						<span>{pick({ vi: "Giờ giao mong muốn", en: "Preferred time" })}</span>
						<input type="time" value={form.time} onChange={update("time")} />
					</label>
					<label className={pillar.full}>
						<span>{pick({ vi: "Ghi chú cho bếp", en: "Note for the kitchen" })}</span>
						<input
							type="text"
							placeholder={pick({
								vi: "Ít cay, không đậu phộng, giao trước 18h…",
								en: "Less spicy, no peanuts, deliver before 6pm…",
							})}
							value={form.note}
							onChange={update("note")}
						/>
					</label>
					<div className={`${pillar.full} ${pillar.formActions}`}>
						<button type="submit" className={styles.btnGold} disabled={placing}>
							{placing
								? pick({ vi: "Đang gửi đơn…", en: "Sending order…" })
								: pick({ vi: "Đặt món giao tận nơi", en: "Place delivery order" })}
						</button>
						<a
							className={styles.btnBrown}
							href={ZALO_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							{pick({ vi: "Đặt qua Zalo", en: "Order via Zalo" })}
						</a>
					</div>
					{placeError ? (
						<p className={`${pillar.full} ${pillar.formFailed}`} role="alert">
							{placeError}
						</p>
					) : null}
				</form>
			)}

			<FoodTrackForm
				key={placed?.code ?? "track"}
				initialCode={placed?.code ?? ""}
				initialPhone={placed ? form.phone.trim() : ""}
			/>
		</div>
	);
}
