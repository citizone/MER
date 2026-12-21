import type { Metadata } from "next";
import { GuidesView } from "../../components/site/views-extra";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.guidesSeoTitle",
	"mer.landing.guidesSeoDesc",
	"/huong-dan",
);

export default function GuidesPage() {
	return <GuidesView />;
}
