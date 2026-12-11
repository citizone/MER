import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductsView } from "../../components/site/views";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.seoProductsTitle",
	"mer.landing.seoProductsDesc",
	"/san-pham",
);

export default function ProductsPage() {
	return (
		<Suspense>
			<ProductsView />
		</Suspense>
	);
}
