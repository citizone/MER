import type { MetadataRoute } from "next";
import {
	ARTICLE_CATEGORIES,
	ARTICLES,
	CATEGORIES,
	EXAMPLES,
} from "../components/site/content";
import { GUIDE_CATEGORIES, GUIDES } from "../components/site/guides";
import { POLICIES } from "../components/site/policies";
import { PRODUCTS } from "../components/site/products";
import { TAGS } from "../components/site/tags";
import { PROJECTS } from "../components/site/projects";
import { MODULE_ARTICLES } from "../components/site/module-articles";

const BASE = "https://mercms.shop";

export default function sitemap(): MetadataRoute.Sitemap {
	const paths = [
		"/",
		"/gioi-thieu",
		"/portfolio",
		"/giai-phap",
		...CATEGORIES.map((item) => `/giai-phap/${item.slug}`),
		"/san-pham",
		...PRODUCTS.map((item) => `/san-pham/${item.slug}`),
		"/vi-du",
		...EXAMPLES.map((item) => `/vi-du/${item.slug}`),
		"/bai-viet",
		...ARTICLE_CATEGORIES.map(
			(item) => `/bai-viet/danh-muc/${item.slug}`,
		),
		...ARTICLES.map((item) => `/bai-viet/${item.slug}`),
		"/bai-viet/module",
		...MODULE_ARTICLES.map((item) => `/bai-viet/module/${item.slug}`),
		"/huong-dan",
		...GUIDE_CATEGORIES.map(
			(item) => `/huong-dan/danh-muc/${item.slug}`,
		),
		...GUIDES.map((item) => `/huong-dan/${item.slug}`),
		"/chinh-sach",
		...POLICIES.map((item) => `/chinh-sach/${item.slug}`),
		"/tags",
		...TAGS.map((item) => `/tags/${item.slug}`),
		"/du-an",
		...PROJECTS.map((item) => `/du-an/${item.slug}`),
		"/bang-gia",
		"/thu-vien-hinh-anh",
		"/uoc-tinh-chi-phi",
		"/dat-lich-tu-van",
		"/lien-he",
	];
	const lastModified = new Date("2026-12-11");
	return paths.map((path) => ({
		url: `${BASE}${path}`,
		lastModified,
		changeFrequency: path === "/" ? "weekly" : "monthly",
		priority: path === "/" ? 1 : 0.7,
	}));
}
