import ClientProviders from "@/components/ClientProviders";
import { cookies } from "next/headers";
import enLocale from "@/components/Common/locales/en.json";
import viLocale from "@/components/Common/locales/vi.json";
import { Metadata } from "next";
import Script from "next/script";
import React from "react";
// import { hkGrotesk } from '@/config/fonts';
import "../assets/scss/themes.scss";
// ApexCharts default styles
import "apexcharts/dist/apexcharts.css";
// Swiper styles
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

/**
 * Google tag (gtag.js), measurement ID G-SS0HEQPR5S. Loaded only on
 * mercms.shop and its subdomains (this console serves
 * admin.mercms.shop) so localhost/preview traffic never reaches the
 * production property. The same snippet lives in the apex root layout
 * (apps/web/app/layout.tsx) and the static docs pages
 * (infra/docs-site/*.html) — keep all copies in sync.
 */
const GOOGLE_TAG = `(function () {
  var host = window.location.hostname;
  if (host !== "mercms.shop" && !host.endsWith(".mercms.shop")) return;
  var script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S";
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", "G-SS0HEQPR5S");
})();`;

// Metadata follows the persisted UI language (I18N_LANGUAGE cookie,
// mirrored from localStorage by the i18n module); Vietnamese default.
export async function generateMetadata(): Promise<Metadata> {
  const lang = (await cookies()).get("I18N_LANGUAGE")?.value;
  const locale = (lang === "en" ? enLocale : viLocale) as Record<
    string,
    string
  >;
  return {
    title: locale["mer.app.title"],
    description: locale["mer.app.description"],
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang =
    (await cookies()).get("I18N_LANGUAGE")?.value === "en" ? "en" : "vi";
  return (
    <html lang={lang} translate="no" suppressHydrationWarning>
      <head>
        <Script id="google-tag" strategy="beforeInteractive">
          {GOOGLE_TAG}
        </Script>
        <meta name="google" content="notranslate" />
        <meta name="ahrefs-site-verification" content="a25c3f2b947f112947f37b79764967b319a26b8e8645b1f145881d9ca6356484" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700;800&display=swap"
        />
      </head>
      <body suppressHydrationWarning={true}>
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}
