"use client";

/**
 * Order / listing forms for MER Tech, MER Ăn Vặt and MER Rao Vặt.
 * Same contract as ContactForm: save to the MER backend first
 * (POST /public/mer-platform/:siteKey/submissions, kinds "order" /
 * "listing") and only report success after the API confirms;
 * failures show the specific bilingual message from
 * submissionErrorMessage. Honeypot included; phone fields block
 * letters while typing; validation runs inline.
 */
import React, { useId, useRef, useState } from "react";
import styles from "../landing/landing.module.css";
import pillar from "./pillars.module.css";
import { useLanguage } from "./language";
import { ZALO_URL } from "./ui";
import {
	CLASSIFIED_CATEGORIES,
	formatVnd,
	isPastSlot,
	localToday,
	type Localized,
} from "./pillars-data";
import {
	submissionErrorMessage,
	submitMerSubmission,
	type SubmissionFailure,
} from "./submissions";
import {
	postClassifiedListing,
	reportClassifiedListing,
	trackMerOrder,
	type TrackedOrder,
} from "./storefront-api";
import { MoneyInput } from "./money-ui";

const HONEYPOT_STYLE: React.CSSProperties = {
	position: "absolute",
	left: "-9999px",
	width: 1,
	height: 1,
	opacity: 0,
	pointerEvents: "none",
};

/** Same rule the backend enforces: Vietnamese mobile, +84 accepted. */
export function isValidVnPhone(raw: string): boolean {
	let digits = raw.replace(/[\s.()-]/g, "");
	if (digits.startsWith("+84")) digits = `0${digits.slice(3)}`;
	else if (digits.startsWith("84") && digits.length === 11)
		digits = `0${digits.slice(2)}`;
	return /^0[35789]\d{8}$/.test(digits);
}

function Honeypot({
	value,
	onChange,
}: {
	value: string;
	onChange: (value: string) => void;
}) {
	return (
		<input
			type="text"
			name="website"
			value={value}
			onChange={(event) => onChange(event.target.value)}
			style={HONEYPOT_STYLE}
			tabIndex={-1}
			autoComplete="off"
			aria-hidden="true"
		/>
	);
}

type SaveStatus = "idle" | "saving" | "saved" | "failed";

export interface OrderableItem {
	slug: string;
	title: string;
	priceVnd: number | null;
}

const ORDER_COPY = {
	tech: {
		title: {
			vi: "Đặt hàng / hỏi hàng MER Tech",
			en: "Order or ask MER Tech",
		},
		lead: {
			vi: "Gửi yêu cầu tại đây, MER sẽ gọi hoặc nhắn Zalo xác nhận tình trạng hàng, giá và cách giao trước khi bạn thanh toán bất cứ khoản nào.",
			en: "Send your request here and MER will call or message you on Zalo to confirm stock, price and delivery before you pay anything.",
		},
		itemLabel: { vi: "Sản phẩm bạn cần", en: "Product you need" },
		itemOther: {
			vi: "Sản phẩm khác / chưa thấy trong danh sách",
			en: "Another product / not listed yet",
		},
		needLabel: { vi: "Nhu cầu của bạn", en: "What you need" },
		needPlaceholder: {
			vi: "Ví dụ: cần laptop học đồ họa tầm 15 triệu, hoặc build PC chơi game…",
			en: "E.g. a laptop for design study around 15 million VND, or a gaming PC build…",
		},
		addressLabel: {
			vi: "Địa chỉ nhận hàng (nếu giao tận nơi)",
			en: "Delivery address (if delivered)",
		},
		submit: { vi: "Gửi yêu cầu đặt hàng", en: "Send order request" },
		saved: {
			vi: "MER Tech đã nhận yêu cầu của bạn. MER sẽ liên hệ xác nhận hàng và giá trước khi chốt đơn — bạn chưa cần thanh toán gì lúc này.",
			en: "MER Tech received your request. We will contact you to confirm stock and price before finalising — no payment is needed now.",
		},
		subject: { vi: "Đặt hàng MER Tech", en: "MER Tech order" },
	},
	food: {
		title: { vi: "Đặt món MER Ăn Vặt", en: "Order from MER Ăn Vặt" },
		lead: {
			vi: "Gửi món bạn muốn đặt, MER sẽ liên hệ xác nhận món, tổng tiền và thời gian giao trước khi chuẩn bị đơn.",
			en: "Send the dishes you want and MER will confirm the items, total and delivery time before preparing your order.",
		},
		itemLabel: { vi: "Món bạn muốn đặt", en: "Dish you want" },
		itemOther: {
			vi: "Món khác / đặt theo yêu cầu",
			en: "Another dish / custom order",
		},
		needLabel: {
			vi: "Món và yêu cầu thêm",
			en: "Dishes and extra requests",
		},
		needPlaceholder: {
			vi: "Ví dụ: 2 phần khô gà, 1kg tôm sú, giao trước 18h, ít cay…",
			en: "E.g. 2 packs of chicken jerky, 1kg tiger prawns, deliver before 6pm, less spicy…",
		},
		addressLabel: { vi: "Địa chỉ giao hàng", en: "Delivery address" },
		submit: { vi: "Gửi yêu cầu đặt món", en: "Send food order" },
		saved: {
			vi: "MER Ăn Vặt đã nhận yêu cầu của bạn. MER sẽ liên hệ xác nhận món, tổng tiền và giờ giao trước khi chuẩn bị đơn.",
			en: "MER Ăn Vặt received your request. We will confirm the dishes, total and delivery time before preparing your order.",
		},
		subject: { vi: "Đặt món MER Ăn Vặt", en: "MER Ăn Vặt order" },
	},
} as const;

export function OrderForm({
	pillarKind,
	items,
	preselectedSlug,
}: {
	pillarKind: "tech" | "food";
	/** Published items the visitor can pick; empty = free-text need. */
	items: OrderableItem[];
	preselectedSlug?: string;
}) {
	const { t, pick, language } = useLanguage();
	const copy = ORDER_COPY[pillarKind];
	const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
	const [status, setStatus] = useState<SaveStatus>("idle");
	const [failure, setFailure] = useState<SubmissionFailure | null>(null);
	const [honeypot, setHoneypot] = useState("");
	const [touched, setTouched] = useState<Record<string, boolean>>({});
	const [form, setForm] = useState({
		name: "",
		phone: "",
		itemSlug:
			preselectedSlug &&
			items.some((item) => item.slug === preselectedSlug)
				? preselectedSlug
				: "",
		need: "",
		quantity: "1",
		address: "",
		note: "",
		slotDate: "",
		slotTime: "",
	});
	const savingRef = useRef(false);

	const selectedItem = items.find((item) => item.slug === form.itemSlug);
	const quantity = Number(form.quantity);

	const errors: Record<string, string> = {};
	if (form.name.trim().length < 2)
		errors.name = pick({
			vi: "Vui lòng nhập họ tên của bạn.",
			en: "Please enter your name.",
		});
	if (!isValidVnPhone(form.phone)) errors.phone = t("mer.landing.errPhone");
	if (!selectedItem && form.need.trim().length < 5)
		errors.need = pick({
			vi: "Hãy chọn sản phẩm/món hoặc ghi rõ nhu cầu của bạn.",
			en: "Pick an item or describe what you need.",
		});
	if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999)
		errors.quantity = pick({
			vi: "Số lượng từ 1 đến 999.",
			en: "Quantity must be between 1 and 999.",
		});
	if (pillarKind === "food" && isPastSlot(form.slotDate, form.slotTime))
		errors.slotDate = pick({
			vi: "Giờ giao mong muốn đã qua, vui lòng chọn ngày/giờ khác.",
			en: "That delivery slot has already passed; please pick another date/time.",
		});

	const update =
		(field: keyof typeof form) =>
		(
			event: React.ChangeEvent<
				HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
			>,
		) => {
			let value = event.target.value;
			if (field === "phone") value = value.replace(/[^\d+\s.()-]/g, "");
			if (field === "quantity")
				value = value.replace(/[^\d]/g, "").slice(0, 3);
			setForm((current) => ({ ...current, [field]: value }));
			setTouched((current) => ({ ...current, [field]: true }));
			setStatus((current) => (current === "saving" ? current : "idle"));
			setFailure(null);
		};

	const fieldError = (field: string) =>
		touched[field] && errors[field] ? (
			<p className={pillar.fieldError} role="alert">
				{errors[field]}
			</p>
		) : null;

	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (savingRef.current) return;
		setTouched({
			name: true,
			phone: true,
			need: true,
			quantity: true,
			slotDate: true,
		});
		const firstError = ["name", "phone", "need", "quantity", "slotDate"].find(
			(field) => errors[field],
		);
		if (firstError) {
			document
				.getElementById(`mer-order-${uid}-${firstError}`)
				?.focus({ preventScroll: false });
			return;
		}
		savingRef.current = true;
		setStatus("saving");
		setFailure(null);
		try {
			const itemLabel = selectedItem
				? `${selectedItem.title}${selectedItem.priceVnd ? ` (${formatVnd(selectedItem.priceVnd)})` : ""}`
				: form.need.trim();
			const result = await submitMerSubmission({
				kind: "order",
				name: form.name,
				phone: form.phone,
				subject: `${pick(copy.subject)}: ${selectedItem?.title ?? form.need.trim().slice(0, 80)}`,
				message: [
					`${pick(copy.itemLabel)}: ${itemLabel}`,
					`${pick({ vi: "Số lượng", en: "Quantity" })}: ${quantity}`,
					form.need.trim() && selectedItem
						? `${pick(copy.needLabel)}: ${form.need.trim()}`
						: "",
					form.address.trim()
						? `${pick(copy.addressLabel)}: ${form.address.trim()}`
						: "",
					pillarKind === "food" && (form.slotDate || form.slotTime)
						? `${pick({ vi: "Giờ giao mong muốn", en: "Preferred delivery slot" })}: ${[form.slotDate, form.slotTime].filter(Boolean).join(" ")}`
						: "",
					form.note.trim()
						? `${pick({ vi: "Ghi chú", en: "Note" })}: ${form.note.trim()}`
						: "",
				]
					.filter(Boolean)
					.join("\n"),
				channel: "form",
				locale: language,
				honeypot,
				preferredDate: form.slotDate || undefined,
				preferredTime: form.slotTime || undefined,
				payload: {
					pillar: pillarKind === "tech" ? "mer-tech" : "mer-an-vat",
					deliverySlot:
						pillarKind === "food"
							? [form.slotDate, form.slotTime].filter(Boolean).join(" ")
							: "",
					itemSlug: selectedItem?.slug ?? "",
					itemTitle: selectedItem?.title ?? "",
					priceVnd: selectedItem?.priceVnd ?? null,
					quantity,
					need: form.need.trim(),
					address: form.address.trim(),
					note: form.note.trim(),
				},
			});
			setStatus(result.ok ? "saved" : "failed");
			setFailure(result.ok ? null : result);
		} finally {
			savingRef.current = false;
		}
	};

	const saving = status === "saving";

	return (
		<div className={pillar.formCard}>
			<h3>{pick(copy.title)}</h3>
			<p className={pillar.formLead}>{pick(copy.lead)}</p>
			<form className={pillar.form} onSubmit={handleSubmit} noValidate>
				<Honeypot value={honeypot} onChange={setHoneypot} />
				<label>
					<span>{t("mer.landing.formName")} *</span>
					<input
						id={`mer-order-${uid}-name`}
						type="text"
						autoComplete="name"
						placeholder={t("mer.landing.formNamePlaceholder")}
						value={form.name}
						onChange={update("name")}
						aria-invalid={Boolean(touched.name && errors.name)}
					/>
					{fieldError("name")}
				</label>
				<label>
					<span>{t("mer.landing.formPhone")} *</span>
					<input
						id={`mer-order-${uid}-phone`}
						type="tel"
						autoComplete="tel"
						inputMode="tel"
						placeholder={t("mer.landing.formPhonePlaceholder")}
						value={form.phone}
						onChange={update("phone")}
						aria-invalid={Boolean(touched.phone && errors.phone)}
					/>
					{fieldError("phone")}
				</label>
				{items.length > 0 ? (
					<label className={pillar.full}>
						<span>{pick(copy.itemLabel)}</span>
						<select
							value={form.itemSlug}
							onChange={update("itemSlug")}
						>
							<option value="">{pick(copy.itemOther)}</option>
							{items.map((item) => (
								<option key={item.slug} value={item.slug}>
									{item.title}
									{item.priceVnd
										? ` — ${formatVnd(item.priceVnd)}`
										: ""}
								</option>
							))}
						</select>
					</label>
				) : null}
				<label className={pillar.full}>
					<span>
						{pick(copy.needLabel)}
						{selectedItem ? "" : " *"}
					</span>
					<textarea
						id={`mer-order-${uid}-need`}
						rows={3}
						placeholder={pick(copy.needPlaceholder)}
						value={form.need}
						onChange={update("need")}
						aria-invalid={Boolean(touched.need && errors.need)}
					/>
					{fieldError("need")}
				</label>
				<label>
					<span>{pick({ vi: "Số lượng", en: "Quantity" })} *</span>
					<input
						id={`mer-order-${uid}-quantity`}
						type="text"
						inputMode="numeric"
						value={form.quantity}
						onChange={update("quantity")}
						aria-invalid={Boolean(
							touched.quantity && errors.quantity,
						)}
					/>
					{fieldError("quantity")}
				</label>
				<label>
					<span>{pick(copy.addressLabel)}</span>
					<input
						type="text"
						autoComplete="street-address"
						placeholder={pick({
							vi: "Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành",
							en: "Street, ward, district, city/province",
						})}
						value={form.address}
						onChange={update("address")}
					/>
				</label>
				{pillarKind === "food" ? (
					<>
						<label>
							<span>
								{pick({ vi: "Ngày giao mong muốn", en: "Preferred delivery date" })}
							</span>
							<input
								id={`mer-order-${uid}-slotDate`}
								type="date"
								min={localToday()}
								value={form.slotDate}
								onChange={update("slotDate")}
								aria-invalid={Boolean(touched.slotDate && errors.slotDate)}
							/>
							{fieldError("slotDate")}
						</label>
						<label>
							<span>
								{pick({ vi: "Giờ giao mong muốn", en: "Preferred delivery time" })}
							</span>
							<input
								type="time"
								value={form.slotTime}
								onChange={update("slotTime")}
							/>
						</label>
					</>
				) : null}
				<label className={pillar.full}>
					<span>
						{pick({ vi: "Ghi chú thêm", en: "Extra note" })}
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
				<div className={`${pillar.full} ${pillar.formActions}`}>
					<button
						type="submit"
						className={styles.btnGold}
						disabled={saving}
					>
						{saving
							? t("mer.landing.submitSaving")
							: pick(copy.submit)}
					</button>
					<a
						className={styles.btnBrown}
						href={ZALO_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						{t("mer.landing.sendViaZalo")}
					</a>
				</div>
				{status === "saved" ? (
					<p
						className={`${pillar.full} ${pillar.formSent}`}
						role="status"
					>
						{pick(copy.saved)}
					</p>
				) : null}
				{status === "failed" ? (
					<p
						className={`${pillar.full} ${pillar.formFailed}`}
						role="alert"
					>
						{failure
							? submissionErrorMessage(
									failure,
									t,
									t("mer.landing.submitFailed"),
								)
							: t("mer.landing.submitFailed")}
					</p>
				) : null}
			</form>
		</div>
	);
}

const LISTING_COPY = {
	title: {
		vi: "Đăng tin rao vặt",
		en: "Post a classified listing",
	} as Localized,
	lead: {
		vi: "Điền thông tin tin đăng tại đây. Tin gửi về hộp thư của MER và được duyệt trước khi hiển thị trên MER Rao Vặt — MER sẽ liên hệ xác nhận với bạn, tin chưa xuất hiện ngay sau khi gửi.",
		en: "Fill in your listing here. It goes to the MER inbox and is reviewed before appearing on MER Rao Vặt — MER will contact you to confirm, so it does not go live immediately.",
	} as Localized,
};

export function ListingForm() {
	const { t, pick, language } = useLanguage();
	const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
	const [status, setStatus] = useState<SaveStatus>("idle");
	const [failure, setFailure] = useState<SubmissionFailure | null>(null);
	const [honeypot, setHoneypot] = useState("");
	const [touched, setTouched] = useState<Record<string, boolean>>({});
	const [form, setForm] = useState({
		title: "",
		category: CLASSIFIED_CATEGORIES[0]!.slug,
		price: "",
		area: "",
		description: "",
		name: "",
		phone: "",
	});
	const savingRef = useRef(false);

	const priceDigits = form.price.replace(/[^\d]/g, "");
	const priceVnd = priceDigits ? Number(priceDigits) : null;
	const category = CLASSIFIED_CATEGORIES.find(
		(item) => item.slug === form.category,
	);

	const errors: Record<string, string> = {};
	if (form.title.trim().length < 8)
		errors.title = pick({
			vi: "Tiêu đề tin cần ít nhất 8 ký tự, ghi rõ món bạn bán.",
			en: "The listing title needs at least 8 characters describing the item.",
		});
	if (form.area.trim().length < 2)
		errors.area = pick({
			vi: "Vui lòng nhập khu vực (quận/huyện, tỉnh/thành).",
			en: "Please enter your area (district, city/province).",
		});
	if (form.description.trim().length < 20)
		errors.description = pick({
			vi: "Mô tả cần ít nhất 20 ký tự: tình trạng, lý do bán, cách giao dịch.",
			en: "The description needs at least 20 characters: condition, reason for selling, handover.",
		});
	if (form.name.trim().length < 2)
		errors.name = pick({
			vi: "Vui lòng nhập họ tên của bạn.",
			en: "Please enter your name.",
		});
	if (!isValidVnPhone(form.phone)) errors.phone = t("mer.landing.errPhone");

	const update =
		(field: keyof typeof form) =>
		(
			event: React.ChangeEvent<
				HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
			>,
		) => {
			let value = event.target.value;
			if (field === "phone") value = value.replace(/[^\d+\s.()-]/g, "");
			setForm((current) => ({ ...current, [field]: value }));
			setTouched((current) => ({ ...current, [field]: true }));
			setStatus((current) => (current === "saving" ? current : "idle"));
			setFailure(null);
		};

	const fieldError = (field: string) =>
		touched[field] && errors[field] ? (
			<p className={pillar.fieldError} role="alert">
				{errors[field]}
			</p>
		) : null;

	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (savingRef.current) return;
		setTouched({
			title: true,
			area: true,
			description: true,
			name: true,
			phone: true,
		});
		const firstError = [
			"title",
			"area",
			"description",
			"name",
			"phone",
		].find((field) => errors[field]);
		if (firstError) {
			document
				.getElementById(`mer-listing-${uid}-${firstError}`)
				?.focus({ preventScroll: false });
			return;
		}
		savingRef.current = true;
		setStatus("saving");
		setFailure(null);
		try {
			// P0-3MANG: creates a real pending classifieds listing
			// (admin moderation) plus inbox submission + CRM lead.
			// Success only when the API returns the listing id.
			const result = await postClassifiedListing({
				title: form.title.trim(),
				category: form.category,
				priceVnd,
				area: form.area.trim(),
				description: form.description.trim(),
				name: form.name.trim(),
				phone: form.phone.trim(),
				locale: language,
				honeypot,
			});
			setStatus(result.ok ? "saved" : "failed");
			setFailure(
				result.ok
					? null
					: {
							ok: false,
							error: result.status === 0 ? "network" : "http",
							httpStatus: result.status || undefined,
							code: result.code || undefined,
							message: result.code || "listing failed",
						},
			);
		} finally {
			savingRef.current = false;
		}
	};

	const saving = status === "saving";

	return (
		<div className={pillar.formCard}>
			<h3>{pick(LISTING_COPY.title)}</h3>
			<p className={pillar.formLead}>{pick(LISTING_COPY.lead)}</p>
			<form className={pillar.form} onSubmit={handleSubmit} noValidate>
				<Honeypot value={honeypot} onChange={setHoneypot} />
				<label className={pillar.full}>
					<span>
						{pick({ vi: "Tiêu đề tin", en: "Listing title" })} *
					</span>
					<input
						id={`mer-listing-${uid}-title`}
						type="text"
						placeholder={pick({
							vi: "Ví dụ: Bán laptop Dell XPS 13 còn bảo hành, máy đẹp như mới",
							en: "E.g. Dell XPS 13 laptop for sale, still under warranty, like new",
						})}
						value={form.title}
						onChange={update("title")}
						aria-invalid={Boolean(touched.title && errors.title)}
					/>
					{fieldError("title")}
				</label>
				<label>
					<span>{pick({ vi: "Danh mục", en: "Category" })} *</span>
					<select value={form.category} onChange={update("category")}>
						{CLASSIFIED_CATEGORIES.map((item) => (
							<option key={item.slug} value={item.slug}>
								{pick(item.label)}
							</option>
						))}
					</select>
				</label>
				<label>
					<span>
						{pick({
							vi: "Giá mong muốn (VNĐ)",
							en: "Asking price (VND)",
						})}
					</span>
					<MoneyInput
						locale={language}
						placeholder={pick({
							vi: "Để trống nếu thương lượng",
							en: "Leave empty if negotiable",
						})}
						invalidMessage={pick({
							vi: "Giá chưa đúng định dạng số.",
							en: "That price is not a valid amount.",
						})}
						value={form.price}
						onChange={(raw) => {
							setForm((current) => ({ ...current, price: raw.slice(0, 12) }));
							setTouched((current) => ({ ...current, price: true }));
							setStatus((current) =>
								current === "saving" ? current : "idle",
							);
							setFailure(null);
						}}
					/>
				</label>
				<label>
					<span>{pick({ vi: "Khu vực", en: "Area" })} *</span>
					<input
						id={`mer-listing-${uid}-area`}
						type="text"
						placeholder={pick({
							vi: "Ví dụ: Quận 7, TP. Hồ Chí Minh",
							en: "E.g. District 7, Ho Chi Minh City",
						})}
						value={form.area}
						onChange={update("area")}
						aria-invalid={Boolean(touched.area && errors.area)}
					/>
					{fieldError("area")}
				</label>
				<label>
					<span>{t("mer.landing.formName")} *</span>
					<input
						id={`mer-listing-${uid}-name`}
						type="text"
						autoComplete="name"
						placeholder={t("mer.landing.formNamePlaceholder")}
						value={form.name}
						onChange={update("name")}
						aria-invalid={Boolean(touched.name && errors.name)}
					/>
					{fieldError("name")}
				</label>
				<label className={pillar.full}>
					<span>
						{pick({ vi: "Mô tả chi tiết", en: "Description" })} *
					</span>
					<textarea
						id={`mer-listing-${uid}-description`}
						rows={5}
						placeholder={pick({
							vi: "Tình trạng món đồ, thời gian đã dùng, lý do bán, cách giao dịch và địa điểm xem hàng…",
							en: "Item condition, how long you have used it, reason for selling, handover and viewing location…",
						})}
						value={form.description}
						onChange={update("description")}
						aria-invalid={Boolean(
							touched.description && errors.description,
						)}
					/>
					{fieldError("description")}
				</label>
				<label>
					<span>{t("mer.landing.formPhone")} *</span>
					<input
						id={`mer-listing-${uid}-phone`}
						type="tel"
						autoComplete="tel"
						inputMode="tel"
						placeholder={t("mer.landing.formPhonePlaceholder")}
						value={form.phone}
						onChange={update("phone")}
						aria-invalid={Boolean(touched.phone && errors.phone)}
					/>
					{fieldError("phone")}
				</label>
				<div className={pillar.formActions}>
					<button
						type="submit"
						className={styles.btnGold}
						disabled={saving}
					>
						{saving
							? t("mer.landing.submitSaving")
							: pick({
									vi: "Gửi tin chờ duyệt",
									en: "Submit for review",
								})}
					</button>
				</div>
				<p className={`${pillar.full} ${pillar.formNote}`}>
					{pick({
						vi: "Tin được MER kiểm tra nội dung và liên hệ xác nhận trước khi hiển thị. Không đăng hàng cấm, hàng giả hoặc thông tin sai lệch.",
						en: "MER checks every listing and contacts you to confirm before it appears. No prohibited goods, counterfeits or misleading information.",
					})}
				</p>
				{status === "saved" ? (
					<p
						className={`${pillar.full} ${pillar.formSent}`}
						role="status"
					>
						{pick({
							vi: "MER đã nhận tin của bạn và đưa vào hàng chờ duyệt. MER sẽ liên hệ xác nhận qua số điện thoại bạn để lại; tin chỉ hiển thị trên MER Rao Vặt sau khi được duyệt.",
							en: "MER received your listing and queued it for review. We will contact you on the phone number provided; the listing appears on MER Rao Vặt only after approval.",
						})}
					</p>
				) : null}
				{status === "failed" ? (
					<p
						className={`${pillar.full} ${pillar.formFailed}`}
						role="alert"
					>
						{failure
							? submissionErrorMessage(
									failure,
									t,
									t("mer.landing.submitFailed"),
								)
							: t("mer.landing.submitFailed")}
					</p>
				) : null}
			</form>
		</div>
	);
}

/** Report an approved Rao Vặt listing to MER moderation. */
export function ReportListingForm({ slug }: { slug: string }) {
	const { pick } = useLanguage();
	const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
	const [status, setStatus] = useState<SaveStatus>("idle");
	const [code, setCode] = useState("");
	const [honeypot, setHoneypot] = useState("");
	const [form, setForm] = useState({ reason: "", phone: "" });
	const savingRef = useRef(false);
	const reasonError =
		form.reason.trim().length < 10
			? pick({
					vi: "Hãy ghi rõ lý do báo cáo (ít nhất 10 ký tự).",
					en: "Please describe the issue (at least 10 characters).",
				})
			: "";
	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (savingRef.current || reasonError) {
			document.getElementById(`mer-report-${uid}-reason`)?.focus();
			return;
		}
		savingRef.current = true;
		setStatus("saving");
		setCode("");
		try {
			const result = await reportClassifiedListing(slug, {
				reason: form.reason.trim(),
				phone: form.phone.trim() || undefined,
				honeypot,
			});
			setStatus(result.ok ? "saved" : "failed");
			setCode(result.code);
		} finally {
			savingRef.current = false;
		}
	};
	return (
		<div className={pillar.formCard}>
			<h3>{pick({ vi: "Báo cáo tin này", en: "Report this listing" })}</h3>
			<p className={pillar.formLead}>
				{pick({
					vi: "Tin sai sự thật, hàng cấm hoặc có dấu hiệu lừa đảo? Gửi báo cáo để MER kiểm tra và xử lý trong quản trị.",
					en: "Misleading, prohibited or suspicious? Send a report and MER moderation will review it.",
				})}
			</p>
			<form className={pillar.form} onSubmit={handleSubmit} noValidate>
				<Honeypot value={honeypot} onChange={setHoneypot} />
				<label className={pillar.full}>
					<span>{pick({ vi: "Lý do báo cáo", en: "Reason" })} *</span>
					<textarea
						id={`mer-report-${uid}-reason`}
						rows={3}
						value={form.reason}
						onChange={(event) =>
							setForm((current) => ({
								...current,
								reason: event.target.value,
							}))
						}
						placeholder={pick({
							vi: "Ví dụ: giá đăng khác giá khi liên hệ, yêu cầu chuyển khoản trước…",
							en: "E.g. price differs when contacted, asks for advance transfer…",
						})}
					/>
					{status === "failed" && reasonError ? (
						<p className={pillar.fieldError} role="alert">
							{reasonError}
						</p>
					) : null}
				</label>
				<label>
					<span>
						{pick({
							vi: "Số điện thoại của bạn (không bắt buộc)",
							en: "Your phone (optional)",
						})}
					</span>
					<input
						type="tel"
						inputMode="tel"
						autoComplete="tel"
						value={form.phone}
						onChange={(event) =>
							setForm((current) => ({
								...current,
								phone: event.target.value.replace(/[^0-9+\s.()-]/g, ""),
							}))
						}
					/>
				</label>
				<div className={pillar.formActions}>
					<button
						type="submit"
						className={styles.btnBrown}
						disabled={status === "saving"}
					>
						{status === "saving"
							? pick({ vi: "Đang gửi…", en: "Sending…" })
							: pick({ vi: "Gửi báo cáo", en: "Send report" })}
					</button>
				</div>
				{status === "saved" ? (
					<p className={`${pillar.full} ${pillar.formSent}`} role="status">
						{pick({
							vi: "MER đã nhận báo cáo và sẽ kiểm tra tin này. Cảm ơn bạn.",
							en: "MER received your report and will review this listing. Thank you.",
						})}
					</p>
				) : null}
				{status === "failed" && !reasonError ? (
					<p className={`${pillar.full} ${pillar.formFailed}`} role="alert">
						{code === "REPORT_DUPLICATE"
							? pick({
									vi: "Bạn đã báo cáo tin này rồi, MER đang xử lý.",
									en: "You already reported this listing; MER is handling it.",
								})
							: pick({
									vi: "Chưa gửi được báo cáo. Hãy thử lại hoặc nhắn Zalo cho MER.",
									en: "The report could not be sent. Please retry or message MER on Zalo.",
								})}
					</p>
				) : null}
			</form>
		</div>
	);
}

const ORDER_STATUS_LABEL: Record<string, Localized> = {
	pending: { vi: "Đang chờ xác nhận", en: "Pending confirmation" },
	confirmed: { vi: "Đã xác nhận", en: "Confirmed" },
	processing: { vi: "Đang chuẩn bị hàng", en: "Preparing" },
	packed: { vi: "Đã đóng gói", en: "Packed" },
	shipped: { vi: "Đang giao hàng", en: "Shipped" },
	delivered: { vi: "Đã giao hàng", en: "Delivered" },
	completed: { vi: "Hoàn thành", en: "Completed" },
	cancelled: { vi: "Đã hủy", en: "Cancelled" },
	returned: { vi: "Đã hoàn trả", en: "Returned" },
};

/** MER Tech order tracking by order code + checkout phone. */
export function OrderTrackForm() {
	const { pick } = useLanguage();
	const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
	const [status, setStatus] = useState<SaveStatus>("idle");
	const [order, setOrder] = useState<TrackedOrder | null>(null);
	const [form, setForm] = useState({ code: "", phone: "" });
	const savingRef = useRef(false);
	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (savingRef.current) return;
		if (form.code.trim().length < 3 || !isValidVnPhone(form.phone)) {
			setStatus("failed");
			setOrder(null);
			return;
		}
		savingRef.current = true;
		setStatus("saving");
		setOrder(null);
		try {
			const result = await trackMerOrder(form.code.trim(), form.phone.trim());
			if (result.ok) {
				setOrder(result.order);
				setStatus("saved");
			} else {
				setStatus("failed");
			}
		} finally {
			savingRef.current = false;
		}
	};
	const statusLabel = order
		? (ORDER_STATUS_LABEL[order.status] ?? {
				vi: order.status,
				en: order.status,
			})
		: null;
	return (
		<div className={pillar.formCard}>
			<h3>{pick({ vi: "Tra cứu đơn hàng MER Tech", en: "Track your MER Tech order" })}</h3>
			<p className={pillar.formLead}>
				{pick({
					vi: "Nhập mã đơn và số điện thoại đã dùng khi đặt hàng để xem trạng thái, vận đơn và tổng tiền. Thông tin chỉ hiện khi cả hai khớp đúng đơn.",
					en: "Enter your order code and the phone used at checkout to see status, tracking and total. Details appear only when both match the order.",
				})}
			</p>
			<form className={pillar.form} onSubmit={handleSubmit} noValidate>
				<label>
					<span>{pick({ vi: "Mã đơn hàng", en: "Order code" })} *</span>
					<input
						id={`mer-track-${uid}-code`}
						type="text"
						autoComplete="off"
						placeholder={pick({ vi: "Ví dụ: ORD-2026-0001", en: "E.g. ORD-2026-0001" })}
						value={form.code}
						onChange={(event) =>
							setForm((current) => ({ ...current, code: event.target.value }))
						}
					/>
				</label>
				<label>
					<span>{pick({ vi: "Số điện thoại đặt hàng", en: "Checkout phone" })} *</span>
					<input
						type="tel"
						inputMode="tel"
						autoComplete="tel"
						value={form.phone}
						onChange={(event) =>
							setForm((current) => ({
								...current,
								phone: event.target.value.replace(/[^0-9+\s.()-]/g, ""),
							}))
						}
					/>
				</label>
				<div className={pillar.formActions}>
					<button
						type="submit"
						className={styles.btnGold}
						disabled={status === "saving"}
					>
						{status === "saving"
							? pick({ vi: "Đang tra cứu…", en: "Looking up…" })
							: pick({ vi: "Tra cứu đơn", en: "Track order" })}
					</button>
				</div>
				{status === "failed" ? (
					<p className={`${pillar.full} ${pillar.formFailed}`} role="alert">
						{pick({
							vi: "Không tìm thấy đơn khớp mã và số điện thoại này. Hãy kiểm tra lại, hoặc nhắn Zalo 093.878.8091 để MER hỗ trợ.",
							en: "No order matches this code and phone. Please check again, or message MER on Zalo 093.878.8091.",
						})}
					</p>
				) : null}
				{order && statusLabel ? (
					<div className={pillar.full} role="status">
						<p>
							<strong>{order.code}</strong> — {pick(statusLabel)}
							{order.trackingCode
								? ` · ${pick({ vi: "Vận đơn", en: "Tracking" })}: ${order.trackingCode}${order.carrier ? ` (${order.carrier})` : ""}`
								: ""}
						</p>
						{order.items.length > 0 ? (
							<ul>
								{order.items.map((item, index) => (
									<li key={`${item.sku}-${index}`}>
										{item.name} × {item.quantity}
										{item.lineTotalVnd
											? ` — ${formatVnd(item.lineTotalVnd)}`
											: ""}
									</li>
								))}
							</ul>
						) : null}
						{order.grandTotalVnd !== null ? (
							<p>
								{pick({ vi: "Tổng tiền", en: "Grand total" })}:{" "}
								<strong>{formatVnd(order.grandTotalVnd)}</strong>
								{order.paidAmountVnd !== null
									? ` · ${pick({ vi: "Đã thanh toán", en: "Paid" })}: ${formatVnd(order.paidAmountVnd)}`
									: ""}
							</p>
						) : null}
						{order.timeline.length > 0 ? (
							<ul>
								{order.timeline.map((entry, index) => (
									<li key={index}>
										{entry.createdAt
											? `${new Date(entry.createdAt).toLocaleString("vi-VN")} — `
											: ""}
										{entry.message || entry.type}
									</li>
								))}
							</ul>
						) : null}
					</div>
				) : null}
			</form>
		</div>
	);
}
