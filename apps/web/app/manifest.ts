import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: "MER Platform",
		short_name: "MER",
		description:
			"MER Platform — CORE bắt buộc, pack ngành và frontend riêng theo Figma cho mọi loại website. Backend chắc, website nhanh.",
		lang: "vi",
		dir: "ltr",
		id: "/",
		start_url: "/",
		scope: "/",
		display: "standalone",
		background_color: "#1d0f05",
		theme_color: "#1d0f05",
		categories: ["business", "productivity"],
		icons: [
			{
				src: "/icon",
				sizes: "512x512",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/apple-icon",
				sizes: "180x180",
				type: "image/png",
				purpose: "any",
			},
		],
	};
}
