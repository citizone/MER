import type { Metadata } from "next";
import { SolutionsView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoSolutionsTitle",
	"mer.landing.seoSolutionsDesc",
	"/giai-phap",
);

export default function SolutionsPage() {
	return <SolutionsView />;
}
