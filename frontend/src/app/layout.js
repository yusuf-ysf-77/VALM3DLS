import { Suspense } from "react";
import "./globals.css";
import SmoothScrollProvider from "@/components/common/SmoothScrollProvider";
import LoadingPopupProvider from "@/components/common/LoadingPopupProvider";
import PageResetProvider, { PageResetContainer } from "@/components/common/PageResetProvider";
import Navbar from "@/components/common/Navbar";
import ScrollToTopButton from "@/components/common/ScrollToTopButton";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { AuthProvider } from "@/lib/authContext";

export const metadata = {
  title: {
    default: "VALMEDLS — Sistem Validasi Aset 3D Lintas-Software",
    template: "%s | VALMEDLS",
  },
  description:
    "VALMEDLS adalah aplikasi web pra-validasi teknis aset 3D lintas-software (Blender, Unreal Engine 5, Unity) menggunakan metode Forward Chaining berbasis 65 aturan.",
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
        className="min-h-full bg-background text-foreground selection:bg-[#c7ff2e] selection:text-[#0a0a0a]"
      >
        <LanguageProvider>
          <AuthProvider>
            <LoadingPopupProvider>
              <SmoothScrollProvider>
                <PageResetProvider>
                  <Suspense fallback={<div className="fixed left-0 right-0 top-0 z-50 h-16" />}>
                    <Navbar />
                  </Suspense>
                  <PageResetContainer>{children}</PageResetContainer>
                  <ScrollToTopButton />
                </PageResetProvider>
              </SmoothScrollProvider>
            </LoadingPopupProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
