"use client";

/**
 * Shared contact form (home section + /lien-he page + price tool).
 * Primary submit saves the request to the MER backend first
 * (POST /public/mer-platform/:siteKey/submissions) and only shows
 * success after the API confirms; Zalo, Messenger and email remain
 * as backup channels — sending via chat also saves first
 * (best-effort) and opens the channel with the message pre-filled
 * (plus a clipboard copy for chat apps that ignore pre-fill).
 * A failed save shows an error and points at the chat fallback;
 * success is never faked. Prefill arrives from the home pill bar,
 * product/category/example pages, or the price estimator
 * (kind="estimate" + structured payload) via props.
 * Inline validation on input, phone blocks letters while typing.
 */
import React, { useEffect, useRef, useState } from "react";
import styles from "../landing/landing.module.css";
import site from "./site.module.css";
import { useLanguage } from "./language";
import { NAV_CATEGORIES as CATEGORIES } from "./nav-data";
import { CONTACT_EMAIL } from "./SiteShell";
import { MESSENGER_URL, ZALO_URL } from "./ui";
import {
	submissionErrorMessage,
	submitMerSubmission,
	type SubmissionChannel,
	type SubmissionFailure,
	type SubmissionKind,
} from "./submissions";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface ContactPrefill {
	typeSlug?: string;
	subject?: string;
	message?: string;
	focusName?: boolean;
	/** Submission kind saved to the backend; defaults to "contact". */
	kind?: SubmissionKind;
	/** Structured extras saved with the submission (e.g. estimate). */
	payload?: Record<string, unknown>;
}

type SaveStatus = "idle" | "saving" | "saved" | "failed";

const HONEYPOT_STYLE: React.CSSProperties = {
	position: "absolute",
	left: "-9999px",
	width: 1,
	height: 1,
	opacity: 0,
	pointerEvents: "none",
};

export default function ContactForm({ prefill }: { prefill?: ContactPrefill }) {
	const { t, pick, language } = useLanguage();
	const [selectedType, setSelectedType] = useState(
		prefill?.typeSlug ?? CATEGORIES[1]!.slug,
	);
	const [status, setStatus] = useState<SaveStatus>("idle");
	const [failure, setFailure] = useState<SubmissionFailure | null>(null);
	const [honeypot, setHoneypot] = useState("");
	const [touched, setTouched] = useState<Record<string, boolean>>({});
	const [form, setForm] = useState({
		name: "",
		email: "",
		phone: "",
		subject: prefill?.subject ?? "",
		comments: prefill?.message ?? "",
	});
	const nameRef = useRef<HTMLInputElement | null>(null);
	const savingRef = useRef(false);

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
		// Same rule the backend enforces: Vietnamese mobile,
		// accepting +84 / 84 prefixes and spacing.
		let digits = form.phone.replace(/[\s.()-]/g, "");
		if (digits.startsWith("+84")) digits = `0${digits.slice(3)}`;
		else if (digits.startsWith("84") && digits.length === 11)
			digits = `0${digits.slice(2)}`;
		if (!/^0[35789]\d{8}$/.test(digits)) {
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

	const validate = (): boolean => {
		setTouched({ name: true, email: true, phone: true, comments: true });
		const firstError = ["name", "phone", "email", "comments"].find(
			(field) => errors[field],
		);
		if (firstError) {
			document
				.getElementById(`mer-contact-${firstError}`)
				?.focus({ preventScroll: false });
			return false;
		}
		return true;
	};

	/** Save to the backend; resolves true only on API confirmation. */
	const save = async (channel: SubmissionChannel): Promise<boolean> => {
		if (savingRef.current) return false;
		savingRef.current = true;
		setStatus("saving");
		setFailure(null);
		try {
			const result = await submitMerSubmission({
				kind: prefill?.kind ?? "contact",
				name: form.name,
				phone: form.phone,
				email: form.email,
				subject:
					form.subject.trim() || t("mer.landing.mailSubjectDefault"),
				message: form.comments,
				channel,
				locale: language,
				honeypot,
				payload: {
					websiteType: selectedType,
					websiteTypeLabel: typeTitle(selectedType),
					...prefill?.payload,
				},
			});
			setStatus(result.ok ? "saved" : "failed");
			setFailure(result.ok ? null : result);
			return result.ok;
		} finally {
			savingRef.current = false;
		}
	};

	const sendVia = async (channel: "zalo" | "messenger" | "email") => {
		if (savingRef.current || !validate()) return;
		const text = messageText();
		// Chat apps do not always honour pre-fill params, so also copy
		// the message for a one-tap paste. Failure is non-fatal.
		void navigator.clipboard?.writeText(text).catch(() => undefined);
		// Open the chat tab synchronously (popup blockers reject
		// window.open after an await), then save best-effort and
		// point the tab at the pre-filled conversation either way:
		// on save failure the chat channel is the fallback.
		const chatWindow =
			channel === "email"
				? null
				: window.open("", "_blank", "noopener,noreferrer");
		await save(channel);
		if (channel === "email") {
			const subject = encodeURIComponent(
				form.subject.trim() || t("mer.landing.mailSubjectDefault"),
			);
			window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${encodeURIComponent(text)}`;
		} else {
			const base = channel === "zalo" ? ZALO_URL : MESSENGER_URL;
			const url = `${base}?text=${encodeURIComponent(text)}`;
			if (chatWindow) chatWindow.location.href = url;
			else window.open(url, "_blank", "noopener,noreferrer");
		}
	};

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (savingRef.current || !validate()) return;
		void save("form");
	};

	const updateForm =
		(field: keyof typeof form) =>
		(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
			if (field === "comments") commentsEditedRef.current = true;
			let value = event.target.value;
			if (field === "phone") value = value.replace(/[^\d+\s.()-]/g, "");
			setForm((current) => ({ ...current, [field]: value }));
			setTouched((current) => ({ ...current, [field]: true }));
			setStatus((current) =>
				current === "saving" ? current : "idle",
			);
			setFailure(null);
		};

	const fieldError = (field: string) =>
		touched[field] && errors[field] ? (
			<p className={styles.fieldError} role="alert">
				{errors[field]}
			</p>
		) : null;

	const saving = status === "saving";

	return (
		<form className={styles.contactForm} onSubmit={handleSubmit} noValidate>
			{/* Honeypot: hidden from people, tempting to bots. */}
			<input
				type="text"
				name="website"
				value={honeypot}
				onChange={(event) => setHoneypot(event.target.value)}
				style={HONEYPOT_STYLE}
				tabIndex={-1}
				autoComplete="off"
				aria-hidden="true"
			/>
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
				<button type="submit" className={styles.btnGold} disabled={saving}>
					{saving
						? t("mer.landing.submitSaving")
						: t("mer.landing.formSubmit")}
				</button>
				<button
					type="button"
					className={`${styles.btnGold} ${site.sendMessenger}`}
					onClick={() => void sendVia("zalo")}
					disabled={saving}
				>
					{t("mer.landing.sendViaZalo")}
				</button>
				<button
					type="button"
					className={`${styles.btnGold} ${site.sendMessenger}`}
					onClick={() => void sendVia("messenger")}
					disabled={saving}
				>
					{t("mer.landing.sendViaMessenger")}
				</button>
				<button
					type="button"
					className={`${styles.btnGold} ${site.sendEmail}`}
					onClick={() => void sendVia("email")}
					disabled={saving}
				>
					{t("mer.landing.sendViaEmail")}
				</button>
			</div>
			<p className={styles.formNote}>{t("mer.landing.formNote")}</p>
			{status === "saved" ? (
				<p className={styles.formSent} role="status">
					{t("mer.landing.submitSaved")}
				</p>
			) : null}
			{status === "failed" ? (
				<p className={styles.fieldError} role="alert">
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
	);
}
