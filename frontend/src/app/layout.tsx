import ClientProviders from "@/components/ClientProviders";
import { cookies } from "next/headers";
import enLocale from "@/components/Common/locales/en.json";
import viLocale from "@/components/Common/locales/vi.json";
import { Metadata } from "next";
import Script from "next/script";
import { googleTagSnippet } from "@/lib/mer/analytics";
import React from "react";
// import { hkGrotesk } from '@/config/fonts';
import "../assets/scss/themes.scss";
// MER-017: no Swiper component ships in the admin and ApexCharts
// styles are only needed where a chart renders, so neither CSS bundle
// belongs in the root layout (it was downloaded on every route,
// including login). ApexCharts CSS now loads with the chart wrapper
// (src/lib/react-apexcharts-safe.tsx).

/**
 * Google Analytics 4 on every MER domain/subdomain (.com + .shop,
 * this console serves admin./dev. on both); see lib/mer/analytics.ts.
 */
const GOOGLE_TAG = googleTagSnippet(undefined, false);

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
