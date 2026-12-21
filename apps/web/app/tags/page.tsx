import type { Metadata } from "next";
import { TagsView } from "../../components/site/views-extra";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.tagsSeoTitle",
	"mer.landing.tagsSeoDesc",
	"/tags",
);

export default function TagsPage() {
	return <TagsView />;
}
