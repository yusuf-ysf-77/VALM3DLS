import "./globals.css";
import SmoothScrollProvider from "@/components/common/SmoothScrollProvider";
import LoadingPopupProvider from "@/components/common/LoadingPopupProvider";
import ScrollToTopButton from "@/components/common/ScrollToTopButton";

export const metadata = {
  title: "VALMEDLS Admin — Manajemen 65 Aturan & 4 Profil Rute",
  description:
    "Konsol Admin terpisah VALMEDLS (port 3001) untuk mengelola basis pengetahuan 65 aturan produksi Forward Chaining JSONB dan 4 profil rute bolak-balik pada PostgreSQL.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      data-theme="dark"
      className="dark h-full antialiased"
      style={{ colorScheme: "dark" }}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Barlow:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full bg-[#0a0a0a] text-[#f7f7f1] selection:bg-[#c7ff2e] selection:text-[#0a0a0a]"
      >
        <LoadingPopupProvider>
          <SmoothScrollProvider>
            <div className="min-h-screen">{children}</div>
            <ScrollToTopButton />
          </SmoothScrollProvider>
        </LoadingPopupProvider>
      </body>
    </html>
  );
}
