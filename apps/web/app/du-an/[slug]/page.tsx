import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectDetailView } from "../../../components/site/views-extra";
import { PROJECTS } from "../../../components/site/projects";
import { projectImage } from "../../../components/site/images";
import { pageMetadata } from "../../../components/site/seo";

export function generateStaticParams() {
	return PROJECTS.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	const project = PROJECTS.find((item) => item.slug === slug);
	if (!project) return {};
	return pageMetadata({
		title: `${project.name.vi} | MER Platform`,
		description: project.summary.vi,
		path: `/du-an/${project.slug}`,
		image: projectImage[project.slug]?.src,
	});
}

export default async function ProjectPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	if (!PROJECTS.some((item) => item.slug === slug)) notFound();
	return <ProjectDetailView slug={slug} />;
}
