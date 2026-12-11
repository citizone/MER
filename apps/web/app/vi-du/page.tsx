import type { Metadata } from "next";
import { ExamplesView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoExamplesTitle",
	"mer.landing.seoExamplesDesc",
	"/vi-du",
);

export default function ExamplesPage() {
	return <ExamplesView />;
}
