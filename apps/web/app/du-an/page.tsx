import type { Metadata } from "next";
import { ProjectsView } from "../../components/site/views-extra";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.projectsSeoTitle",
	"mer.landing.projectsSeoDesc",
	"/du-an",
);

export default function ProjectsPage() {
	return <ProjectsView />;
}
