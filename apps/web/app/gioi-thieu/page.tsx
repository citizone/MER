import type { Metadata } from "next";
import { AboutView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoAboutTitle",
	"mer.landing.seoAboutDesc",
	"/gioi-thieu",
);

export default function AboutPage() {
	return <AboutView />;
}
