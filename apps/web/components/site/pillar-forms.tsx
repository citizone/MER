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
	type Localized,
} from "./pillars-data";
import {
	submissionErrorMessage,
	submitMerSubmission,
	type SubmissionFailure,
} from "./submissions";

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
		setTouched({ name: true, phone: true, need: true, quantity: true });
		const firstError = ["name", "phone", "need", "quantity"].find(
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
					pillar: pillarKind === "tech" ? "mer-tech" : "mer-an-vat",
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
			if (field === "price") {
				const digits = value.replace(/[^\d]/g, "").slice(0, 12);
				value = digits ? Number(digits).toLocaleString("vi-VN") : "";
			}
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
			const result = await submitMerSubmission({
				kind: "listing",
				name: form.name,
				phone: form.phone,
				subject: `${pick({ vi: "Đăng tin rao vặt", en: "Classified listing" })}: ${form.title.trim().slice(0, 90)}`,
				message: [
					`${pick({ vi: "Tiêu đề tin", en: "Listing title" })}: ${form.title.trim()}`,
					`${pick({ vi: "Danh mục", en: "Category" })}: ${category ? pick(category.label) : form.category}`,
					`${pick({ vi: "Giá mong muốn", en: "Asking price" })}: ${priceVnd ? formatVnd(priceVnd) : pick({ vi: "Thương lượng", en: "Negotiable" })}`,
					`${pick({ vi: "Khu vực", en: "Area" })}: ${form.area.trim()}`,
					`${pick({ vi: "Mô tả", en: "Description" })}: ${form.description.trim()}`,
				].join("\n"),
				channel: "form",
				locale: language,
				honeypot,
				payload: {
					pillar: "mer-rao-vat",
					listingTitle: form.title.trim(),
					category: form.category,
					categoryLabel: category?.label.vi ?? form.category,
					priceVnd,
					area: form.area.trim(),
					description: form.description.trim(),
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
					<input
						type="text"
						inputMode="numeric"
						placeholder={pick({
							vi: "Để trống nếu thương lượng",
							en: "Leave empty if negotiable",
						})}
						value={form.price}
						onChange={update("price")}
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
