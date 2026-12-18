import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sellers Club - metricmart",
  description:
    "The platform for top sellers to create, manage, and scale digital products.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link
          rel="preconnect"
          href="https://cdn.fontshare.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="h-full antialiased text-neutral-900 bg-[#F7F7F8]">
        {children}
      </body>
    </html>
  );
}
