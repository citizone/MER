import type { Metadata } from "next";
import { buildSeoMetadata } from "@mer/ui";
import LandingPage from "../components/landing/LandingPage";

/**
 * Apex home (https://mercms.shop/) — public landing page extracted from the
 * Velzon template landing (see components/landing/LandingPage.tsx). While
 * the storefront is being built, this page announces the project and routes
 * visitors to the admin app, docs and contact email.
 *
 * SEO follows the domain policy (ARCH-18/PSEO-23): the apex is the indexable
 * public surface, so metadata is built with the shared @mer/ui SEO helper on
 * the "storefront" surface (index,follow + canonical + Open Graph).
 */
const seo = buildSeoMetadata({
    title: "MER — Quản trị bán hàng, tất cả trong một",
    description:
        "MER — hệ thống quản trị bán hàng tất cả trong một cho bán lẻ Việt Nam: POS, kho, CRM, đa kênh, kế toán. Đang xây dựng, sắp ra mắt.",
    canonicalUrl: "https://mercms.shop/",
    surface: "storefront",
    locale: "vi_VN",
});

export const metadata: Metadata = {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonicalUrl },
    robots: seo.robots,
    openGraph: {
        title: seo.openGraph.title,
        description: seo.openGraph.description,
        url: seo.openGraph.url,
        type: seo.openGraph.type,
        locale: seo.openGraph.locale,
    },
};

export default function Home() {
    return <LandingPage />;
}
