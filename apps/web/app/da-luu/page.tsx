import type { Metadata } from "next";
import { SavedView } from "../../components/site/views-extra";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.savedSeoTitle",
	"mer.landing.savedSeoDesc",
	"/da-luu",
	{ noIndex: true },
);

export default function SavedPage() {
	return <SavedView />;
}
