"use client";

/**
 * Shared contact form (home section + /lien-he page). The visitor
 * picks a channel — Zalo, Messenger or email — and the message
 * (name, phone, need) opens pre-filled there; it is also copied to
 * the clipboard so it can be pasted if a chat app ignores the
 * pre-fill. Prefill arrives from the home pill bar or from
 * product/category/example pages via props (the contact page reads
 * them from query params). Inline validation on input, phone
 * blocks letters while typing.
 */
import React, { useEffect, useRef, useState } from "react";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage } from "./language";
import { CATEGORIES } from "./content";
import { CONTACT_EMAIL } from "./SiteShell";
import { MESSENGER_URL, ZALO_URL } from "./ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface ContactPrefill {
	typeSlug?: string;
	subject?: string;
	message?: string;
	focusName?: boolean;
}

export default function ContactForm({ prefill }: { prefill?: ContactPrefill }) {
	const { t, pick } = useLanguage();
	const [selectedType, setSelectedType] = useState(
		prefill?.typeSlug ?? CATEGORIES[1]!.slug,
	);
	const [noticeSent, setNoticeSent] = useState(false);
	const [touched, setTouched] = useState<Record<string, boolean>>({});
	const [form, setForm] = useState({
		name: "",
		email: "",
		phone: "",
		subject: prefill?.subject ?? "",
		comments: prefill?.message ?? "",
	});
	const nameRef = useRef<HTMLInputElement | null>(null);

	useEffect(() => {
		if (prefill?.focusName) {
			nameRef.current?.focus({ preventScroll: true });
		}
	}, [prefill?.focusName]);

	/* Keep the prefilled message (e.g. live price estimate) current
	   until the visitor edits it by hand. */
	const commentsEditedRef = useRef(false);
	useEffect(() => {
		if (prefill?.message && !commentsEditedRef.current) {
			setForm((current) =>
				current.comments === prefill.message
					? current
					: { ...current, comments: prefill.message ?? "" },
			);
		}
	}, [prefill?.message]);

	const typeTitle = (slug: string): string =>
		pick(
			CATEGORIES.find((c) => c.slug === slug)?.name ??
				CATEGORIES[0]!.name,
		);

	const errors: Record<string, string> = {};
	if (form.name.trim().length < 2) errors.name = t("mer.landing.errName");
	if (form.email.trim() && !EMAIL_RE.test(form.email.trim()))
		errors.email = t("mer.landing.errEmail");
	{
		const digits = form.phone.replace(/\D/g, "");
		if (
			!/^[+\d][\d\s.()-]*$/.test(form.phone.trim()) ||
			digits.length < 9 ||
			digits.length > 15
		) {
			errors.phone = t("mer.landing.errPhone");
		}
	}
	if (form.comments.trim().length < 10)
		errors.comments = t("mer.landing.errMessage");

	const messageText = () =>
		t("mer.landing.mailBody", {
			v0: form.name.trim(),
			v1: form.email.trim() || "-",
			v2: form.phone.trim() || "-",
			v3: typeTitle(selectedType),
			v4: form.comments.trim(),
		});

	const sendVia = (channel: "zalo" | "messenger" | "email") => {
		setTouched({ name: true, email: true, phone: true, comments: true });
		const firstError = ["name", "phone", "email", "comments"].find(
			(field) => errors[field],
		);
		if (firstError) {
			document
				.getElementById(`mer-contact-${firstError}`)
				?.focus({ preventScroll: false });
			return;
		}
		const text = messageText();
		// Chat apps do not always honour pre-fill params, so also copy
		// the message for a one-tap paste. Failure is non-fatal.
		void navigator.clipboard?.writeText(text).catch(() => undefined);
		if (channel === "email") {
			const subject = encodeURIComponent(
				form.subject.trim() || t("mer.landing.mailSubjectDefault"),
			);
			window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${encodeURIComponent(text)}`;
		} else {
			const base = channel === "zalo" ? ZALO_URL : MESSENGER_URL;
			window.open(
				`${base}?text=${encodeURIComponent(text)}`,
				"_blank",
				"noopener,noreferrer",
			);
		}
		setNoticeSent(true);
	};

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		sendVia("zalo");
	};

	const updateForm =
		(field: keyof typeof form) =>
		(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
			if (field === "comments") commentsEditedRef.current = true;
			let value = event.target.value;
			if (field === "phone") value = value.replace(/[^\d+\s.()-]/g, "");
			setForm((current) => ({ ...current, [field]: value }));
			setTouched((current) => ({ ...current, [field]: true }));
		};

	const fieldError = (field: string) =>
		touched[field] && errors[field] ? (
			<p className={styles.fieldError} role="alert">
				{errors[field]}
			</p>
		) : null;

	return (
		<form className={styles.contactForm} onSubmit={handleSubmit} noValidate>
			<div className={styles.formRow}>
				<label>
					<span>{t("mer.landing.formName")} *</span>
					<input
						id="mer-contact-name"
						ref={nameRef}
						type="text"
						autoComplete="name"
						placeholder={t("mer.landing.formNamePlaceholder")}
						value={form.name}
						onChange={updateForm("name")}
						aria-invalid={Boolean(touched.name && errors.name)}
					/>
					{fieldError("name")}
				</label>
				<label>
					<span>{t("mer.landing.formEmail")}</span>
					<input
						id="mer-contact-email"
						type="email"
						autoComplete="email"
						placeholder={t("mer.landing.formEmailPlaceholder")}
						value={form.email}
						onChange={updateForm("email")}
						aria-invalid={Boolean(touched.email && errors.email)}
					/>
					{fieldError("email")}
				</label>
			</div>
			<div className={styles.formRow}>
				<label>
					<span>{t("mer.landing.formPhone")} *</span>
					<input
						id="mer-contact-phone"
						type="tel"
						autoComplete="tel"
						inputMode="tel"
						placeholder={t("mer.landing.formPhonePlaceholder")}
						value={form.phone}
						onChange={updateForm("phone")}
						aria-invalid={Boolean(touched.phone && errors.phone)}
					/>
					{fieldError("phone")}
				</label>
				<label>
					<span>{t("mer.landing.formType")}</span>
					<select
						value={selectedType}
						onChange={(event) =>
							setSelectedType(event.target.value)
						}
					>
						{CATEGORIES.map((category) => (
							<option key={category.slug} value={category.slug}>
								{pick(category.name)}
							</option>
						))}
					</select>
				</label>
			</div>
			<label>
				<span>{t("mer.landing.formSubject")}</span>
				<input
					type="text"
					placeholder={t("mer.landing.formSubjectPlaceholder")}
					value={form.subject}
					onChange={updateForm("subject")}
				/>
			</label>
			<label>
				<span>{t("mer.landing.formMessage")} *</span>
				<textarea
					id="mer-contact-comments"
					rows={5}
					placeholder={t("mer.landing.formMessagePlaceholder")}
					value={form.comments}
					onChange={updateForm("comments")}
					aria-invalid={Boolean(touched.comments && errors.comments)}
				/>
				{fieldError("comments")}
			</label>
			<div className={site.sendChannels}>
				<button type="submit" className={styles.btnGold}>
					{t("mer.landing.sendViaZalo")}
				</button>
				<button
					type="button"
					className={`${styles.btnGold} ${site.sendMessenger}`}
					onClick={() => sendVia("messenger")}
				>
					{t("mer.landing.sendViaMessenger")}
				</button>
				<button
					type="button"
					className={`${styles.btnGold} ${site.sendEmail}`}
					onClick={() => sendVia("email")}
				>
					{t("mer.landing.sendViaEmail")}
				</button>
			</div>
			<p className={styles.formNote}>{t("mer.landing.formNote")}</p>
			{noticeSent ? (
				<p className={styles.formSent} role="status">
					{t("mer.landing.formSent")}
				</p>
			) : null}
		</form>
	);
}
