import type { Metadata } from "next";
import HomePageClient from "@/modules/home/components/HomePageClient";

const pageTitle = "Your Daily — Work Hours and Wellness Tracker";
const pageDescription = "Track work hours and projects, review overtime estimates, and build daily water, eye-break, and movement reminders in one personal workspace.";

export const metadata: Metadata = {
  title: { absolute: pageTitle },
  description: pageDescription,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { title: pageTitle, description: pageDescription, url: "/" },
};

export default function HomePage() {
  return <HomePageClient />;
}
