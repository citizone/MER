"use client";

/**
 * MER Tech wishlist / compare / reviews (TECH-P0-2112).
 *
 * All state lives on the server under a guest token; prices and
 * availability are re-read from the catalog on every list fetch, so
 * an unpublished product shows as unavailable with no stale price.
 * Reviews are catalog reviews: only approved ones render, the
 * verified badge is decided server-side from a delivered order, and
 * a fresh submission is pending moderation.
 */
import React, { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import lists from "./tech-lists.module.css";
import { useLanguage } from "./language";
import { PageHero, ZALO_URL } from "./ui";
import { formatVnd, type TechProduct } from "./pillars-data";
import {
	addTechCompare,
	addTechWishlist,
	clearTechCompare,
	fetchTechCompare,
	fetchTechReviews,
	fetchTechWishlist,
	moveTechWishlistToCart,
	removeTechCompare,
	removeTechWishlist,
	storedTechCart,
	submitTechReview,
	type TechListItem,
	type TechReviewsResult,
} from "./tech-commerce-api";
import {
	addToTechCart,
	ensureTechServerCart,
	syncTechCartFromServer,
} from "./tech-cart";
import { formatDecimalPlain } from "./money";

const FALLBACK_COVER = "/images/mer-wide-img-electronics.svg";

function Stars({ value }: { value: number }) {
	return (
		<span className={lists.stars} aria-hidden="true">
			{"★".repeat(Math.max(0, Math.min(5, Math.round(value))))}
			<span className={lists.starsEmpty}>
				{"★".repeat(5 - Math.max(0, Math.min(5, Math.round(value))))}
			</span>
		</span>
	);
}

/** Wishlist + compare toggle buttons for a product card/detail. */
export function TechListButtons({
	product,
	compact = false,
}: {
	product: TechProduct;
	compact?: boolean;
}) {
	const { pick, language } = useLanguage();
	const [saved, setSaved] = useState<boolean | null>(null);
	const [compared, setCompared] = useState<boolean | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		void (async () => {
			const [wish, compare] = await Promise.all([
				fetchTechWishlist(),
				fetchTechCompare(),
			]);
			if (cancelled) return;
			if (wish.ok)
				setSaved(
					wish.data.items.some((item) => item.slug === product.slug),
				);
			if (compare.ok)
				setCompared(
					compare.data.items.some(
						(item) => item.slug === product.slug,
					),
				);
		})();
		return () => {
			cancelled = true;
		};
	}, [product.slug]);

	const locale = language === "en" ? "en" : "vi";
	const toggle = async (kind: "wishlist" | "compare") => {
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			if (kind === "wishlist") {
				const result = saved
					? await removeTechWishlist(product.slug)
					: await addTechWishlist(product.slug, locale);
				if (result.ok) setSaved(!saved);
				else
					setError(
						pick({
							vi: "Chưa lưu được — thử lại sau ít phút.",
							en: "Could not save yet — please try again shortly.",
						}),
					);
			} else {
				const result = compared
					? await removeTechCompare(product.slug)
					: await addTechCompare(product.slug, locale);
				if (result.ok) setCompared(!compared);
				else
					setError(
						result.code === "COMPARE_LIMIT"
							? pick({
									vi: "Đã đủ 4 sản phẩm so sánh — gỡ bớt một sản phẩm trước.",
									en: "Compare already holds 4 products — remove one first.",
								})
							: pick({
									vi: "Chưa thêm vào so sánh được — thử lại sau ít phút.",
									en: "Could not add to compare yet — please try again shortly.",
								}),
					);
			}
		} finally {
			setBusy(false);
		}
	};

	return (
		<span className={lists.listButtons}>
			<button
				type="button"
				className={`${lists.listBtn} ${saved ? lists.listBtnActive : ""}`}
				disabled={busy}
				aria-pressed={Boolean(saved)}
				onClick={() => void toggle("wishlist")}
			>
				{saved
					? pick({ vi: "♥ Đã lưu", en: "♥ Saved" })
					: pick({ vi: "♡ Lưu lại", en: "♡ Save" })}
			</button>
			<button
				type="button"
				className={`${lists.listBtn} ${compared ? lists.listBtnActive : ""}`}
				disabled={busy}
				aria-pressed={Boolean(compared)}
				onClick={() => void toggle("compare")}
			>
				{compared
					? pick({ vi: "✓ Đang so sánh", en: "✓ Comparing" })
					: pick({ vi: "So sánh", en: "Compare" })}
			</button>
			{compared && !compact ? (
				<Link href="/mer-tech/so-sanh" className={lists.listLink}>
					{pick({
						vi: "Xem bảng so sánh →",
						en: "View comparison →",
					})}
				</Link>
			) : null}
			{error ? (
				<span className={lists.listError} role="alert">
					{error}
				</span>
			) : null}
		</span>
	);
}

function ListItemCard({
	item,
	onRemove,
	removeLabel,
}: {
	item: TechListItem;
	onRemove: (slug: string) => void;
	removeLabel: string;
}) {
	const { pick, language } = useLanguage();
	return (
		<article className={lists.card}>
			{item.slug && item.available ? (
				<Link
					href={`/mer-tech/${item.slug}`}
					className={lists.cardMedia}
				>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={item.imageUrl || FALLBACK_COVER}
						alt=""
						width={640}
						height={400}
						loading="lazy"
						decoding="async"
					/>
				</Link>
			) : (
				<span className={lists.cardMedia} aria-hidden="true">
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={item.imageUrl || FALLBACK_COVER}
						alt=""
						width={640}
						height={400}
						loading="lazy"
						decoding="async"
					/>
				</span>
			)}
			<div className={lists.cardBody}>
				<h3>
					{item.slug && item.available ? (
						<Link href={`/mer-tech/${item.slug}`}>
							{item.productName ?? item.slug}
						</Link>
					) : (
						(item.productName ?? item.slug ?? "")
					)}
				</h3>
				{item.brand ? (
					<p className={lists.cardMeta}>{item.brand}</p>
				) : null}
				{item.rating && item.rating.count > 0 ? (
					<p className={lists.cardMeta}>
						<Stars value={item.rating.average ?? 0} />{" "}
						{item.rating.average != null ? formatDecimalPlain(item.rating.average, language, 1) : null} ({item.rating.count}{" "}
						{pick({ vi: "đánh giá", en: "reviews" })})
					</p>
				) : null}
				{item.available && item.priceVnd ? (
					<p className={lists.cardPrice}>
						{formatVnd(item.priceVnd)}
					</p>
				) : (
					<p className={lists.cardUnavailable}>
						{pick({
							vi: "Sản phẩm hiện không còn bán trên MER Tech.",
							en: "This product is no longer sold on MER Tech.",
						})}
					</p>
				)}
				<div className={lists.cardActions}>
					{item.available && item.slug && item.priceVnd ? (
						<button
							type="button"
							className={styles.btnGold}
							onClick={() =>
								addToTechCart({
									slug: item.slug as string,
									title:
										item.productName ??
										(item.slug as string),
									priceVnd: item.priceVnd,
									compareAtPriceVnd: null,
									coverImageUrl: item.imageUrl ?? "",
									category: item.categorySlug ?? "",
								} as TechProduct)
							}
						>
							{pick({ vi: "Thêm vào giỏ", en: "Add to cart" })}
						</button>
					) : null}
					{item.slug ? (
						<button
							type="button"
							className={lists.removeBtn}
							onClick={() => onRemove(item.slug as string)}
						>
							{removeLabel}
						</button>
					) : null}
				</div>
			</div>
		</article>
	);
}

function EmptyList({
	title,
	lead,
}: {
	title: { vi: string; en: string };
	lead: { vi: string; en: string };
}) {
	const { pick } = useLanguage();
	return (
		<div className={lists.empty}>
			<h2>{pick(title)}</h2>
			<p>{pick(lead)}</p>
			<div className={lists.emptyActions}>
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
					{pick({ vi: "Nhắn Zalo hỏi hàng", en: "Ask on Zalo" })}
				</a>
			</div>
		</div>
	);
}

export function TechWishlistView() {
	const { pick, language } = useLanguage();
	const [items, setItems] = useState<TechListItem[] | null>(null);
	const [failed, setFailed] = useState(false);
	const [notice, setNotice] = useState("");

	const load = useCallback(async () => {
		const result = await fetchTechWishlist();
		if (result.ok) {
			setItems(result.data.items);
			setFailed(false);
		} else {
			setFailed(true);
		}
	}, []);
	useEffect(() => {
		void load();
	}, [load]);

	const remove = async (slug: string) => {
		const result = await removeTechWishlist(slug);
		if (result.ok) setItems(result.data.items);
	};
	const moveAll = async () => {
		const cart = await ensureTechServerCart(
			language === "en" ? "en" : "vi",
		);
		if (!cart) {
			setNotice(
				pick({
					vi: "Chưa kết nối được giỏ hàng MER — thử lại sau ít phút.",
					en: "Could not reach the MER cart yet — please try again shortly.",
				}),
			);
			return;
		}
		const result = await moveTechWishlistToCart(
			cart.id,
			cart.accessToken ?? storedTechCart().token,
		);
		if (result.ok) {
			// Mirror the returned server cart locally, otherwise the
			// cart page/badge keep showing the pre-move snapshot.
			syncTechCartFromServer(result.data.cart);
			setNotice(
				pick({
					vi: `Đã chuyển ${result.data.moved.length} sản phẩm vào giỏ${result.data.skipped.length ? `, ${result.data.skipped.length} sản phẩm không còn bán nên được giữ lại trong danh sách` : ""}.`,
					en: `Moved ${result.data.moved.length} product(s) to your cart${result.data.skipped.length ? `; ${result.data.skipped.length} no longer sold and kept in your list` : ""}.`,
				}),
			);
			await load();
		}
	};

	return (
		<>
			<PageHero
				compact
				kicker="MER Tech"
				title={pick({ vi: "Sản phẩm đã lưu", en: "Saved products" })}
				lead={pick({
					vi: "Danh sách bạn đã lưu trên thiết bị này. Giá và tình trạng hàng luôn được cập nhật theo giá hiện tại của MER Tech.",
					en: "Products you saved on this device. Prices and availability always refresh to current MER Tech values.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-tech", label: "MER Tech" },
					{ label: pick({ vi: "Đã lưu", en: "Saved" }) },
				]}
				visualSlug="mer-tech"
				visualSrc={FALLBACK_COVER}
				visualAlt="MER Tech"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					{items === null && !failed ? (
						<p role="status">
							{pick({
								vi: "Đang tải danh sách…",
								en: "Loading your list…",
							})}
						</p>
					) : failed ? (
						<div role="alert">
							<p>
								{pick({
									vi: "Chưa tải được danh sách đã lưu. Kiểm tra kết nối rồi thử lại, hoặc nhắn Zalo cho MER.",
									en: "Could not load your saved list. Check your connection and retry, or message MER on Zalo.",
								})}
							</p>
							<button
								type="button"
								className={styles.btnGold}
								onClick={() => void load()}
							>
								{pick({ vi: "Thử tải lại", en: "Retry" })}
							</button>
						</div>
					) : items && items.length === 0 ? (
						<EmptyList
							title={{
								vi: "Chưa lưu sản phẩm nào",
								en: "Nothing saved yet",
							}}
							lead={{
								vi: "Bấm “Lưu lại” ở sản phẩm bạn quan tâm để xem lại nhanh tại đây, so sánh giá và chuyển vào giỏ khi sẵn sàng.",
								en: "Tap “Save” on products you like to revisit them here, compare prices and move them to your cart when ready.",
							}}
						/>
					) : (
						<>
							{notice ? (
								<p className={lists.notice} role="status">
									{notice}{" "}
									<Link href="/mer-tech/gio-hang">
										{pick({
											vi: "Xem giỏ hàng →",
											en: "View cart →",
										})}
									</Link>
								</p>
							) : null}
							<div className={lists.grid}>
								{(items ?? []).map((item) => (
									<ListItemCard
										key={item.id}
										item={item}
										onRemove={(slug) => void remove(slug)}
										removeLabel={pick({
											vi: "Bỏ lưu",
											en: "Remove",
										})}
									/>
								))}
							</div>
							<div className={lists.toolbar}>
								<button
									type="button"
									className={styles.btnGold}
									onClick={() => void moveAll()}
								>
									{pick({
										vi: "Chuyển tất cả vào giỏ",
										en: "Move all to cart",
									})}
								</button>
								<Link
									href="/mer-tech/so-sanh"
									className={styles.btnBrown}
								>
									{pick({
										vi: "So sánh sản phẩm",
										en: "Compare products",
									})}
								</Link>
							</div>
						</>
					)}
				</div>
			</section>
		</>
	);
}

export function TechCompareView() {
	const { pick, language } = useLanguage();
	const [items, setItems] = useState<TechListItem[] | null>(null);
	const [failed, setFailed] = useState(false);

	const load = useCallback(async () => {
		const result = await fetchTechCompare();
		if (result.ok) {
			setItems(result.data.items);
			setFailed(false);
		} else {
			setFailed(true);
		}
	}, []);
	useEffect(() => {
		void load();
	}, [load]);

	const remove = async (slug: string) => {
		const result = await removeTechCompare(slug);
		if (result.ok) setItems(result.data.items);
	};
	const clear = async () => {
		const result = await clearTechCompare();
		if (result.ok) setItems(result.data.items);
	};

	const attributeKeys = [
		...new Set(
			(items ?? []).flatMap((item) => Object.keys(item.attributes ?? {})),
		),
	];

	return (
		<>
			<PageHero
				compact
				kicker="MER Tech"
				title={pick({ vi: "So sánh sản phẩm", en: "Compare products" })}
				lead={pick({
					vi: "So sánh tối đa 4 sản phẩm theo giá hiện tại, thông số và phiên bản. Giá luôn lấy từ hệ thống MER Tech tại thời điểm bạn xem.",
					en: "Compare up to 4 products by current price, specs and variants. Prices always come from the MER Tech system when you view this page.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{ href: "/mer-tech", label: "MER Tech" },
					{ label: pick({ vi: "So sánh", en: "Compare" }) },
				]}
				visualSlug="mer-tech"
				visualSrc={FALLBACK_COVER}
				visualAlt="MER Tech"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					{items === null && !failed ? (
						<p role="status">
							{pick({
								vi: "Đang tải bảng so sánh…",
								en: "Loading comparison…",
							})}
						</p>
					) : failed ? (
						<div role="alert">
							<p>
								{pick({
									vi: "Chưa tải được bảng so sánh. Kiểm tra kết nối rồi thử lại.",
									en: "Could not load the comparison. Check your connection and retry.",
								})}
							</p>
							<button
								type="button"
								className={styles.btnGold}
								onClick={() => void load()}
							>
								{pick({ vi: "Thử tải lại", en: "Retry" })}
							</button>
						</div>
					) : items && items.length === 0 ? (
						<EmptyList
							title={{
								vi: "Chưa có sản phẩm để so sánh",
								en: "Nothing to compare yet",
							}}
							lead={{
								vi: "Bấm “So sánh” ở tối đa 4 sản phẩm MER Tech để đặt chúng cạnh nhau tại đây.",
								en: "Tap “Compare” on up to 4 MER Tech products to see them side by side here.",
							}}
						/>
					) : (
						<>
							<div className={lists.tableWrap}>
								<table className={lists.table}>
									<thead>
										<tr>
											<th scope="col">
												{pick({
													vi: "Tiêu chí",
													en: "Criteria",
												})}
											</th>
											{(items ?? []).map((item) => (
												<th key={item.id} scope="col">
													{/* eslint-disable-next-line @next/next/no-img-element */}
													<img
														src={
															item.imageUrl ||
															FALLBACK_COVER
														}
														alt=""
														width={320}
														height={200}
														loading="lazy"
														decoding="async"
													/>
													<span>
														{item.available &&
														item.slug ? (
															<Link
																href={`/mer-tech/${item.slug}`}
															>
																{item.productName ??
																	item.slug}
															</Link>
														) : (
															(item.productName ??
															item.slug ??
															"")
														)}
													</span>
													{item.slug ? (
														<button
															type="button"
															className={
																lists.removeBtn
															}
															onClick={() =>
																void remove(
																	item.slug as string,
																)
															}
														>
															{pick({
																vi: "Gỡ",
																en: "Remove",
															})}
														</button>
													) : null}
												</th>
											))}
										</tr>
									</thead>
									<tbody>
										<tr>
											<th scope="row">
												{pick({
													vi: "Giá hiện tại",
													en: "Current price",
												})}
											</th>
											{(items ?? []).map((item) => (
												<td key={item.id}>
													{item.available &&
													item.priceVnd ? (
														<strong>
															{formatVnd(
																item.priceVnd,
															)}
														</strong>
													) : (
														pick({
															vi: "Không còn bán",
															en: "No longer sold",
														})
													)}
												</td>
											))}
										</tr>
										<tr>
											<th scope="row">
												{pick({
													vi: "Thương hiệu",
													en: "Brand",
												})}
											</th>
											{(items ?? []).map((item) => (
												<td key={item.id}>
													{item.brand || "—"}
												</td>
											))}
										</tr>
										<tr>
											<th scope="row">
												{pick({
													vi: "Đánh giá",
													en: "Rating",
												})}
											</th>
											{(items ?? []).map((item) => (
												<td key={item.id}>
													{item.rating &&
													item.rating.count > 0 ? (
														<>
															<Stars
																value={
																	item.rating
																		.average ??
																	0
																}
															/>{" "}
															{item.rating.average != null ? formatDecimalPlain(item.rating.average, language, 1) : null}{" "}
															({item.rating.count}
															)
														</>
													) : (
														pick({
															vi: "Chưa có đánh giá",
															en: "No reviews yet",
														})
													)}
												</td>
											))}
										</tr>
										<tr>
											<th scope="row">
												{pick({
													vi: "Phiên bản",
													en: "Variants",
												})}
											</th>
											{(items ?? []).map((item) => (
												<td key={item.id}>
													{item.variants &&
													item.variants.length > 0 ? (
														<ul
															className={
																lists.variantList
															}
														>
															{item.variants.map(
																(variant) => (
																	<li
																		key={
																			variant.sku
																		}
																	>
																		{Object.values(
																			variant.attributes,
																		).join(
																			" · ",
																		) ||
																			variant.sku}{" "}
																		—{" "}
																		{formatVnd(
																			variant.priceVnd,
																		)}
																	</li>
																),
															)}
														</ul>
													) : (
														"—"
													)}
												</td>
											))}
										</tr>
										{attributeKeys.map((key) => (
											<tr key={key}>
												<th scope="row">{key}</th>
												{(items ?? []).map((item) => (
													<td key={item.id}>
														{item.attributes?.[
															key
														] || "—"}
													</td>
												))}
											</tr>
										))}
										<tr>
											<th scope="row">
												{pick({
													vi: "Mua hàng",
													en: "Buy",
												})}
											</th>
											{(items ?? []).map((item) => (
												<td key={item.id}>
													{item.available &&
													item.slug &&
													item.priceVnd ? (
														<button
															type="button"
															className={
																styles.btnGold
															}
															onClick={() =>
																addToTechCart({
																	slug: item.slug as string,
																	title:
																		item.productName ??
																		(item.slug as string),
																	priceVnd:
																		item.priceVnd,
																	compareAtPriceVnd:
																		null,
																	coverImageUrl:
																		item.imageUrl ??
																		"",
																	category:
																		item.categorySlug ??
																		"",
																} as TechProduct)
															}
														>
															{pick({
																vi: "Thêm vào giỏ",
																en: "Add to cart",
															})}
														</button>
													) : (
														"—"
													)}
												</td>
											))}
										</tr>
									</tbody>
								</table>
							</div>
							<div className={lists.toolbar}>
								<button
									type="button"
									className={styles.btnBrown}
									onClick={() => void clear()}
								>
									{pick({
										vi: "Xóa bảng so sánh",
										en: "Clear comparison",
									})}
								</button>
								<Link
									href="/mer-tech/gio-hang"
									className={styles.btnGold}
								>
									{pick({
										vi: "Xem giỏ hàng",
										en: "View cart",
									})}
								</Link>
							</div>
						</>
					)}
				</div>
			</section>
		</>
	);
}

/** Approved catalog reviews + submission form for one product. */
export function TechReviewsSection({ slug }: { slug: string }) {
	const { pick, language } = useLanguage();
	const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
	const [data, setData] = useState<TechReviewsResult | null>(null);
	const [failed, setFailed] = useState(false);
	const [form, setForm] = useState({
		authorName: "",
		authorEmail: "",
		rating: 5,
		title: "",
		content: "",
		orderCode: "",
		phone: "",
		website: "",
	});
	const [state, setState] = useState<"idle" | "saving" | "sent" | "failed">(
		"idle",
	);
	const [failure, setFailure] = useState("");

	const load = useCallback(async () => {
		const result = await fetchTechReviews(slug);
		if (result.ok) {
			setData(result.data);
			setFailed(false);
		} else {
			setFailed(true);
		}
	}, [slug]);
	useEffect(() => {
		void load();
	}, [load]);

	const submit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (state === "saving") return;
		setState("saving");
		setFailure("");
		const result = await submitTechReview(slug, {
			authorName: form.authorName.trim(),
			...(form.authorEmail.trim()
				? { authorEmail: form.authorEmail.trim() }
				: {}),
			rating: form.rating,
			...(form.title.trim() ? { title: form.title.trim() } : {}),
			content: form.content.trim(),
			...(form.orderCode.trim()
				? { orderCode: form.orderCode.trim(), phone: form.phone.trim() }
				: {}),
			locale: language === "en" ? "en" : "vi",
			website: form.website,
		});
		if (result.ok) {
			setState("sent");
			setForm((current) => ({
				...current,
				title: "",
				content: "",
				orderCode: "",
				phone: "",
			}));
		} else {
			setState("failed");
			setFailure(
				result.code === "REVIEW_ORDER_NOT_VERIFIED"
					? pick({
							vi: "Mã đơn và số điện thoại chưa khớp một đơn đã giao chứa sản phẩm này, nên đánh giá chưa gửi được. Kiểm tra lại, hoặc bỏ trống mã đơn để gửi đánh giá thường.",
							en: "That order code and phone do not match a delivered order containing this product, so the review was not sent. Check again, or leave the order code empty for a regular review.",
						})
					: result.code === "REVIEW_DUPLICATE"
						? pick({
								vi: "Đơn hàng này đã có đánh giá cho sản phẩm — cảm ơn bạn đã chia sẻ trước đó.",
								en: "This order already reviewed the product — thank you for sharing earlier.",
							})
						: result.fields.length > 0
							? result.fields
									.map((field) => field.message)
									.join(" ")
							: pick({
									vi: "Chưa gửi được đánh giá — thử lại sau ít phút.",
									en: "Could not send the review yet — please try again shortly.",
								}),
			);
		}
	};

	const update =
		(field: keyof typeof form) =>
		(
			event: React.ChangeEvent<
				HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
			>,
		) => {
			setForm((current) => ({
				...current,
				[field]:
					field === "rating"
						? Number(event.target.value)
						: event.target.value,
			}));
			setState((current) => (current === "saving" ? current : "idle"));
		};

	return (
		<div className={lists.reviews}>
			{data && data.summary.count > 0 ? (
				<p className={lists.reviewSummary}>
					<Stars value={data.summary.average ?? 0} />{" "}
					<strong>{data.summary.average != null ? formatDecimalPlain(data.summary.average, language, 1) : null}/5</strong> ·{" "}
					{data.summary.count}{" "}
					{pick({ vi: "đánh giá đã duyệt", en: "approved reviews" })}
					{data.summary.verifiedCount > 0
						? ` · ${data.summary.verifiedCount} ${pick({ vi: "từ đơn đã giao", en: "from delivered orders" })}`
						: ""}
				</p>
			) : (
				<p className={lists.reviewSummary}>
					{pick({
						vi: "Chưa có đánh giá nào được duyệt cho sản phẩm này. Đánh giá thật từ khách đã mua sẽ hiện tại đây sau khi MER kiểm duyệt.",
						en: "No approved reviews for this product yet. Real reviews from buyers appear here after MER moderation.",
					})}
				</p>
			)}
			{failed ? (
				<p role="alert">
					{pick({
						vi: "Chưa tải được đánh giá lúc này.",
						en: "Reviews could not be loaded right now.",
					})}{" "}
					<button type="button" onClick={() => void load()}>
						{pick({ vi: "Thử tải lại", en: "Retry" })}
					</button>
				</p>
			) : null}
			{data && data.items.length > 0 ? (
				<ul className={lists.reviewList}>
					{data.items.map((review) => (
						<li key={review.id} className={lists.review}>
							<p className={lists.reviewHead}>
								<strong>{review.authorName}</strong>{" "}
								<Stars value={review.rating} />
								{review.verifiedPurchase ? (
									<span className={lists.verifiedBadge}>
										{pick({
											vi: "✓ Đã mua hàng",
											en: "✓ Verified purchase",
										})}
									</span>
								) : null}
							</p>
							{review.title ? (
								<p className={lists.reviewTitle}>
									{review.title}
								</p>
							) : null}
							<p>{review.content}</p>
							{review.reply ? (
								<p className={lists.reviewReply}>
									<strong>MER Team:</strong> {review.reply}
								</p>
							) : null}
						</li>
					))}
				</ul>
			) : null}

			<form className={lists.reviewForm} onSubmit={submit} noValidate>
				<h3>
					{pick({
						vi: "Viết đánh giá của bạn",
						en: "Write your review",
					})}
				</h3>
				<p className={lists.formLead}>
					{pick({
						vi: "Đánh giá được MER kiểm duyệt trước khi hiển thị. Nếu bạn đã mua sản phẩm này, nhập mã đơn và số điện thoại đặt hàng để đánh giá được gắn nhãn “Đã mua hàng” — nhãn chỉ cấp khi đơn đã giao thật.",
						en: "Reviews are moderated by MER before they appear. If you bought this product, add your order code and checkout phone for the “Verified purchase” label — it is only granted for a truly delivered order.",
					})}
				</p>
				<input
					type="text"
					name="website"
					value={form.website}
					onChange={update("website")}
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
				<div className={lists.formGrid}>
					<label>
						<span>
							{pick({ vi: "Tên của bạn", en: "Your name" })} *
						</span>
						<input
							id={`mer-review-${uid}-name`}
							type="text"
							autoComplete="name"
							value={form.authorName}
							onChange={update("authorName")}
							required
						/>
					</label>
					<label>
						<span>
							Email{" "}
							<em>
								{pick({
									vi: "(không hiển thị)",
									en: "(never shown)",
								})}
							</em>
						</span>
						<input
							type="email"
							autoComplete="email"
							value={form.authorEmail}
							onChange={update("authorEmail")}
						/>
					</label>
					<label>
						<span>
							{pick({ vi: "Chấm điểm", en: "Your rating" })} *
						</span>
						<select value={form.rating} onChange={update("rating")}>
							{[5, 4, 3, 2, 1].map((value) => (
								<option key={value} value={value}>
									{"★".repeat(value)} ({value}/5)
								</option>
							))}
						</select>
					</label>
					<label>
						<span>
							{pick({ vi: "Tiêu đề ngắn", en: "Short headline" })}
						</span>
						<input
							type="text"
							value={form.title}
							onChange={update("title")}
						/>
					</label>
					<label className={lists.full}>
						<span>
							{pick({
								vi: "Nhận xét của bạn",
								en: "Your review",
							})}{" "}
							*
						</span>
						<textarea
							rows={4}
							value={form.content}
							onChange={update("content")}
							required
						/>
					</label>
					<label>
						<span>
							{pick({
								vi: "Mã đơn hàng (nếu đã mua)",
								en: "Order code (if purchased)",
							})}
						</span>
						<input
							type="text"
							autoComplete="off"
							placeholder="ORD-…"
							value={form.orderCode}
							onChange={update("orderCode")}
						/>
					</label>
					<label>
						<span>
							{pick({
								vi: "Số điện thoại đặt hàng",
								en: "Checkout phone",
							})}
						</span>
						<input
							type="tel"
							inputMode="tel"
							autoComplete="tel"
							value={form.phone}
							onChange={update("phone")}
						/>
					</label>
				</div>
				<button
					type="submit"
					className={styles.btnGold}
					disabled={state === "saving"}
				>
					{state === "saving"
						? pick({ vi: "Đang gửi…", en: "Sending…" })
						: pick({ vi: "Gửi đánh giá", en: "Send review" })}
				</button>
				{state === "sent" ? (
					<p className={lists.notice} role="status">
						{pick({
							vi: "Cảm ơn bạn! Đánh giá đã được gửi và sẽ hiển thị sau khi MER kiểm duyệt.",
							en: "Thank you! Your review was sent and will appear after MER moderation.",
						})}
					</p>
				) : null}
				{state === "failed" ? (
					<p className={lists.listError} role="alert">
						{failure}
					</p>
				) : null}
			</form>
		</div>
	);
}
