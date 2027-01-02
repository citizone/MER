import type { Metadata } from "next";
import { ArticlesView } from "../../components/site/views";
import { ManagedArticlesSection } from "../../components/site/managed-articles";
import {
	fetchMerPlatformContent,
	publishedArticles,
	sliceArticlesForCards,
} from "../../components/site/mer-platform";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoArticlesTitle",
	"mer.landing.seoArticlesDesc",
	"/bai-viet",
);

// Published API articles are resolved on the server (same published
// source sitemap.xml advertises) so their cards/links ship in the
// SSR HTML; ISR keeps the listing fresh after an admin publishes.
export const revalidate = 60;

export default async function ArticlesPage() {
	const content = await fetchMerPlatformContent();
	return (
		<>
			<ArticlesView />
			{/* Published API articles (kind=article); renders nothing
			    when the API is empty/unreachable, static list stays. */}
			<ManagedArticlesSection
				initialArticles={sliceArticlesForCards(publishedArticles(content, "vi"))}
			/>
		</>
	);
}
