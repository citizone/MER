"use client";

/**
 * Tag chips/filter (PERF-2312 split from explorer.tsx). Imports
 * only the slim tag definitions, so cards rendering chips do not
 * drag the article/product corpus into the initial bundle.
 */
import React from "react";
import Link from "next/link";
import site from "./site.module.css";
import { useLanguage } from "./language";
import { TAGS, tagBySlug, tagsFor, type TaggedKind } from "./tags";

export function TagChips({
	kind,
	slug,
	categorySlug,
	onPick,
	activeTag,
}: {
	kind: TaggedKind;
	slug: string;
	categorySlug?: string;
	onPick?: (tagSlug: string) => void;
	activeTag?: string;
}) {
	const { pick } = useLanguage();
	const slugs = tagsFor(kind, slug, categorySlug);
	return (
		<ul className={site.tagRow}>
			{slugs.map((tagSlug) => {
				const def = tagBySlug(tagSlug);
				if (!def) return null;
				const label = `#${pick(def.name)}`;
				return (
					<li key={tagSlug}>
						{onPick ? (
							<button
								type="button"
								className={`${site.tagChip} ${activeTag === tagSlug ? site.tagActive : ""}`}
								aria-pressed={activeTag === tagSlug}
								onClick={() => onPick(tagSlug)}
							>
								{label}
							</button>
						) : (
							<Link
								href={`/tags/${tagSlug}`}
								className={site.tagChip}
							>
								{label}
							</Link>
						)}
					</li>
				);
			})}
		</ul>
	);
}

export function TagFilterRow({
	activeTag,
	onPick,
	available,
}: {
	activeTag: string;
	onPick: (tagSlug: string) => void;
	available?: string[];
}) {
	const { pick, t } = useLanguage();
	const defs = available
		? TAGS.filter((def) => available.includes(def.slug))
		: TAGS;
	return (
		<ul className={site.tagRow} aria-label={t("mer.landing.navTags")}>
			{defs.map((def) => (
				<li key={def.slug}>
					<button
						type="button"
						className={`${site.tagChip} ${activeTag === def.slug ? site.tagActive : ""}`}
						aria-pressed={activeTag === def.slug}
						onClick={() =>
							onPick(activeTag === def.slug ? "" : def.slug)
						}
					>
						#{pick(def.name)}
					</button>
				</li>
			))}
		</ul>
	);
}

