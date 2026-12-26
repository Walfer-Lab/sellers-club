import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import { GoogleAnalytics } from "@next/third-parties/google";
import GoogleAnalyticsSetup from "@/components/Analytics/GoogleAnalyticsSetup";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MetricMart Sellers",
  description:
    "Create, sell, and manage digital assets with direct bank payouts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaMeasurementId =
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || "";
  const isGaDebug = process.env.NEXT_PUBLIC_GA_DEBUG === "true";
  const isGaEnabled =
    Boolean(gaMeasurementId) &&
    (process.env.NODE_ENV === "production" || isGaDebug);

  const consentInitScript = `
    (function() {
      var path = (window.location && window.location.pathname) || '/';
      if (path.indexOf('/admin') === 0 || path.indexOf('/api') === 0) return;
      window.dataLayer = window.dataLayer || [];
      function gtag(){window.dataLayer.push(arguments);}
      window.gtag = window.gtag || gtag;
      var saved = null;
      try {
        var m = document.cookie.match(/(?:^|; )mm_ga_consent=([^;]*)/);
        if (m) saved = decodeURIComponent(m[1]);
        if (!saved) saved = window.localStorage.getItem('mm_ga_consent');
      } catch (e) {}
      var analyticsState = saved === 'granted' ? 'granted' : 'denied';
      gtag('consent', 'default', {
        analytics_storage: analyticsState,
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        wait_for_update: 500
      });
      var host = window.location.hostname || '';
      var isProdHost = host === 'metricmart.in' || host.endsWith('.metricmart.in');
      gtag('set', 'linker', {
        domains: ['metricmart.in', 'www.metricmart.in', 'sellers.metricmart.in']
      });
      gtag('set', {
        cookie_domain: isProdHost ? '.metricmart.in' : 'auto',
        cookie_flags: window.location.protocol === 'https:' ? 'SameSite=Lax;Secure' : 'SameSite=Lax'
      });
    })();
  `;

  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="h-full bg-white text-[#1D1D1F] font-sans antialiased">
        {isGaEnabled && (
          <>
            <Script id="mm-ga-consent-init" strategy="beforeInteractive">
              {consentInitScript}
            </Script>
            <GoogleAnalytics gaId={gaMeasurementId} debugMode={isGaDebug} />
          </>
        )}
        {children}
        <GoogleAnalyticsSetup />
      </body>
    </html>
  );
}
