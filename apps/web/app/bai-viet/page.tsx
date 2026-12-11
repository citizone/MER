import type { Metadata } from "next";
import { ArticlesView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoArticlesTitle",
	"mer.landing.seoArticlesDesc",
	"/bai-viet",
);

export default function ArticlesPage() {
	return <ArticlesView />;
}
