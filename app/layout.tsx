import type { Metadata, Viewport } from "next";
import { Fredoka, Geist_Mono, Noto_Sans_Khmer, Nunito } from "next/font/google";
import "./globals.css";
import QueryProvider from "@/providers/QueryProvider";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App as AntdApp, ConfigProvider } from "antd";
import AppShell from "@/components/AppShell";
import AuthProvider from "@/app/auth-provider";
import { LanguageProvider } from "@/i18n/LanguageProvider";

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

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://dailywork-one.pages.dev"),
  applicationName: "Daily Work",
  title: {
    default: "Daily Work — Work Hours and Wellness Tracker",
    template: "%s | Daily Work",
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
    siteName: "Daily Work",
    title: "Daily Work — Work Hours and Wellness Tracker",
    description: "Track work hours and projects, review overtime estimates, and build daily wellness reminders in one personal workspace.",
    images: [{ url: "/daily-work-icon.png", width: 1254, height: 1254, alt: "Daily Work app icon" }],
  },
  twitter: {
    card: "summary",
    title: "Daily Work — Work Hours and Wellness Tracker",
    description: "Work logs, overtime estimates, project tracking, and daily wellness reminders in one personal workspace.",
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
      className={`${nunito.variable} ${fredoka.variable} ${notoSansKhmer.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AntdRegistry>
          <AuthProvider>
            <LanguageProvider>
              <QueryProvider>
                <ConfigProvider theme={{ token: { fontFamily: "var(--font-nunito), var(--font-noto-sans-khmer), system-ui, sans-serif" } }}>
                  <AntdApp notification={{ placement: "topLeft" }}>
                    <AppShell>{children}</AppShell>
                  </AntdApp>
                </ConfigProvider>
              </QueryProvider>
            </LanguageProvider>
          </AuthProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
