import type { Metadata, Viewport } from "next";
import Script from "next/script";
import {
  Baloo_2,
  Comic_Neue,
  Fredoka,
  Geist_Mono,
  Lobster,
  Montserrat,
  Noto_Sans_Khmer,
  Nunito,
  Open_Sans,
  Playfair_Display,
  Poppins,
  Roboto,
} from "next/font/google";
import "./globals.css";
import QueryProvider from "@/providers/QueryProvider";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App as AntdApp, ConfigProvider } from "antd";
import AppShell from "@/components/AppShell";
import AuthProvider from "@/modules/auth/components/auth-provider";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { FontProvider } from "@/i18n/FontProvider";
import { ThemeProvider } from "@/i18n/ThemeProvider";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
});

const notoSansKhmer = Noto_Sans_Khmer({
  variable: "--font-noto-sans-khmer",
  subsets: ["khmer"],
});

const comicNeue = Comic_Neue({ weight: "400", variable: "--font-comic-neue", subsets: ["latin"] });
const baloo2 = Baloo_2({ weight: "400", variable: "--font-baloo-2", subsets: ["latin"] });
const poppins = Poppins({ weight: "400", variable: "--font-poppins", subsets: ["latin"] });
const montserrat = Montserrat({ weight: "400", variable: "--font-montserrat", subsets: ["latin"] });
const roboto = Roboto({ weight: "400", variable: "--font-roboto", subsets: ["latin"] });
const openSans = Open_Sans({ weight: "400", variable: "--font-open-sans", subsets: ["latin"] });
const lobster = Lobster({ weight: "400", variable: "--font-lobster", subsets: ["latin"] });
const playfairDisplay = Playfair_Display({ weight: "400", variable: "--font-playfair-display", subsets: ["latin"] });

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://dailywork-one.pages.dev"),
  applicationName: "Your Daily",
  title: {
    default: "Your Daily — Work Hours and Wellness Tracker",
    template: "%s | Your Daily",
  },
  description: "Track work hours and projects, review overtime estimates, and build daily water, eye-break, and movement reminders in one personal workspace.",
  keywords: [
    "work hours tracker",
    "overtime tracker",
    "project time tracking",
    "daily wellness tracker",
    "water reminders",
    "eye break reminders",
    "movement reminders",
  ],
  openGraph: {
    type: "website",
    siteName: "Your Daily",
    title: "Your Daily — Work Hours and Wellness Tracker",
    description: "Track work hours and projects, review overtime estimates, and build daily wellness reminders in one personal workspace.",
    images: [{ url: "/daily-work-icon.png", width: 1254, height: 1254, alt: "Your Daily app icon" }],
  },
  twitter: {
    card: "summary",
    title: "Your Daily — Work Hours and Wellness Tracker",
    description: "OT Records, overtime estimates, project tracking, and daily wellness reminders in one personal workspace.",
    images: ["/daily-work-icon.png"],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${fredoka.variable} ${notoSansKhmer.variable} ${geistMono.variable} ${comicNeue.variable} ${baloo2.variable} ${poppins.variable} ${montserrat.variable} ${roboto.variable} ${openSans.variable} ${lobster.variable} ${playfairDisplay.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Script
          id="reload-loading-overlay"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(() => {
              const root = document.documentElement;
              const navigation = performance.getEntriesByType("navigation")[0];
              if (navigation && navigation.type === "reload") root.classList.add("is-reloading");
              window.addEventListener("beforeunload", () => root.classList.add("is-reloading"));
              window.addEventListener("pageshow", (event) => {
                if (event.persisted) root.classList.remove("is-reloading");
              });
            })();`,
          }}
        />
        <div className="reload-loading-overlay" role="status" aria-label="Loading page">
          <span className="reload-loading-spinner" aria-hidden="true" />
        </div>
        <AntdRegistry>
          <AuthProvider>
            <FontProvider>
              <LanguageProvider>
                <QueryProvider>
                  <ConfigProvider theme={{ token: { fontFamily: "var(--app-font-family, var(--font-nunito)), var(--font-noto-sans-khmer), system-ui, sans-serif" } }}>
                    <AntdApp notification={{ placement: "topLeft" }}>
                      <ThemeProvider>
                        <AppShell>{children}</AppShell>
                      </ThemeProvider>
                    </AntdApp>
                  </ConfigProvider>
                </QueryProvider>
              </LanguageProvider>
            </FontProvider>
          </AuthProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
