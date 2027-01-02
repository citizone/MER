"use client";

/**
 * Shared language state for the whole public MER Platform site.
 * Vietnamese by default; English when ?lang=en is present (the
 * hreflang alternate) or the visitor previously chose it (same
 * I18N_LANGUAGE storage key as the admin switcher).
 * UI strings come from the landing dictionary (mer.landing.*);
 * bilingual content data carries { vi, en } pairs.
 */
import React, {
	createContext,
	useContext,
	useEffect,
	useState,
	type ReactNode,
} from "react";
import {
	landingText,
	type LandingKey,
	type LandingLanguage,
} from "../landing/locales";
import {
	fetchMerPlatformItems,
	resolveLandingCopy,
	type MerPlatformPublicContent,
} from "./mer-platform";
import { applySiteCopyOverrides } from "./site-copy";
import { normalizeSearchText as normalizeCoreSearchText } from "@mer/i18n";

export type { LandingKey, LandingLanguage };
export type Localized = { vi: string; en: string };

interface LanguageState {
	language: LandingLanguage;
	chooseLanguage: (next: LandingLanguage) => void;
	t: (key: LandingKey, values?: Record<string, unknown>) => string;
	pick: (value: Localized) => string;
}

const LanguageContext = createContext<LanguageState | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
	const [language, setLanguage] = useState<LandingLanguage>("vi");
	// Published site-copy (mer-platform kind "site-copy", slug
	// "landing") overrides the built-in dictionary per field once it
	// loads; until then — and on any fetch failure — the shipped copy
	// renders unchanged (fail-closed, never blank).
	const [copy, setCopy] = useState<Partial<
		Record<LandingLanguage, Record<LandingKey, string>>
	>>({});
	// Fetch only the active locale (the public API filters items by
	// ?locale=, halving the site-copy payload — articles alone were
	// ~700KB for vi+en) and refetch when the visitor switches
	// language. Until a locale loads — and on any fetch failure —
	// the shipped copy renders unchanged (fail-closed, never
	// blank); a locale already loaded stays cached in state.
	const [hydrated, setHydrated] = useState(false);
	useEffect(() => {
		const langParam = new URLSearchParams(window.location.search).get(
			"lang",
		);
		if (
			langParam === "en" ||
			(langParam !== "vi" &&
				window.localStorage.getItem("I18N_LANGUAGE") === "en")
		) {
			setLanguage("en");
		}
		setHydrated(true);
	}, []);
	useEffect(() => {
		if (!hydrated) return;
		let live = true;
		// Only the site-copy kind is consumed here (landing
		// dictionary + structure overrides); fetching the full
		// /content corpus per locale shipped every article and
		// listing body to every visitor on every page.
		void fetchMerPlatformItems("site-copy", language).then((items) => {
			const content = items
				? ({ items: { "site-copy": items } } as unknown as MerPlatformPublicContent)
				: null;
			if (!live || !content) return;
			// Site-copy from the database, merged fail-closed onto
			// the built-in structures; setCopy re-renders the tree.
			applySiteCopyOverrides(content);
			setCopy((prev) => ({
				...prev,
				[language]: resolveLandingCopy(content, language),
			}));
		});
		return () => {
			live = false;
		};
	}, [hydrated, language]);
	useEffect(() => {
		document.documentElement.lang = language;
	}, [language]);
	const value: LanguageState = {
		language,
		chooseLanguage: (next) => {
			setLanguage(next);
			window.localStorage.setItem("I18N_LANGUAGE", next);
		},
		t: (key, values) =>
			(copy[language]?.[key] ?? landingText[language][key]).replace(
				/\{\{(\w+)\}\}/g,
				(_, name: string) => String(values?.[name] ?? ""),
			),
		pick: (localized) => localized[language],
	};
	return (
		<LanguageContext.Provider value={value}>
			{children}
		</LanguageContext.Provider>
	);
}

export function useLanguage(): LanguageState {
	const state = useContext(LanguageContext);
	if (!state) throw new Error("useLanguage outside LanguageProvider");
	return state;
}

/**
 * Search normalization per the MER standard: trim, collapse
 * whitespace, case-fold and strip Vietnamese diacritics (including
 * d with stroke) so spacing/diacritics never skew results.
 */
export function normalizeSearchText(value: string): string {
	return normalizeCoreSearchText(value);
}

export function matchesSearch(haystack: string, query: string): boolean {
	const needle = normalizeSearchText(query);
	if (!needle) return true;
	const target = normalizeSearchText(haystack);
	return needle.split(" ").every((word) => target.includes(word));
}
