import type { Metadata } from "next";
import type { ReactNode } from "react";

/**
 * Root layout for the public apex app (mercms.shop). The apex is the
 * indexable storefront surface (ARCH-18/PSEO-23 host policy), so the layout
 * carries no blanket noindex — pages set their own metadata (the landing
 * page builds its SEO via @mer/ui buildSeoMetadata).
 *
 * The Velzon landing stylesheet (public/landing.css, compiled from the
 * extracted template SCSS in src/assets/scss/) and the Be Vietnam Pro brand
 * font are loaded here for every page of this app.
 */
export const metadata: Metadata = {
    title: {
        default: "MER — Quản trị bán hàng, tất cả trong một",
        template: "%s | MER",
    },
    description:
        "MER — hệ thống quản trị bán hàng tất cả trong một cho cửa hàng bán lẻ Việt Nam.",
    icons: { icon: "/images/mer-badge.svg" },
};

export default function Layout({ children }: { children: ReactNode }) {
    return (
        <html lang="vi">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                <link
                    href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap"
                    rel="stylesheet"
                />
                <link rel="stylesheet" href="/landing.css" />
            </head>
            <body>{children}</body>
        </html>
    );
}
