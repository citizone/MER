import type { Metadata } from "next";
import { ModuleArticlesView } from "../../../components/site/views-extra";
import { staticPageMetadata } from "../../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.moduleArticlesSeoTitle",
	"mer.landing.moduleArticlesSeoDesc",
	"/bai-viet/module",
);

export default function ModuleArticlesPage() {
	return <ModuleArticlesView />;
}
