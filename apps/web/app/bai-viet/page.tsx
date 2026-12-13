import type { Metadata } from "next";
import { ArticlesView } from "../../components/site/views";
import { ManagedArticlesSection } from "../../components/site/managed-articles";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoArticlesTitle",
	"mer.landing.seoArticlesDesc",
	"/bai-viet",
);

export default function ArticlesPage() {
	return (
		<>
			<ArticlesView />
			{/* Published API articles (kind=article); renders nothing
			    when the API is empty/unreachable, static list stays. */}
			<ManagedArticlesSection />
		</>
	);
}
