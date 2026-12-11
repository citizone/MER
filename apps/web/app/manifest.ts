import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: "MER Platform",
		short_name: "MER",
		description:
			"MER Platform — mandatory CORE, industry packs and a bespoke Figma frontend for every kind of website.",
		start_url: "/",
		display: "standalone",
		background_color: "#1d0f05",
		theme_color: "#1d0f05",
		icons: [
			{
				src: "/images/mer-badge.svg",
				sizes: "any",
				type: "image/svg+xml",
				purpose: "any",
			},
		],
	};
}
