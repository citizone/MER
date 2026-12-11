import { Suspense } from "react";
import type { Metadata } from "next";
import { ContactView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoContactTitle",
	"mer.landing.seoContactDesc",
	"/lien-he",
);

export default function ContactPage() {
	return (
		<Suspense>
			<ContactView />
		</Suspense>
	);
}
