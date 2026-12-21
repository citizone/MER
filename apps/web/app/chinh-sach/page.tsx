import type { Metadata } from "next";
import { PoliciesView } from "../../components/site/views-extra";
import { staticPageMetadata } from "../../components/site/seo";

export const metadata: Metadata = staticPageMetadata(
	"mer.landing.policiesSeoTitle",
	"mer.landing.policiesSeoDesc",
	"/chinh-sach",
);

export default function PoliciesPage() {
	return <PoliciesView />;
}
