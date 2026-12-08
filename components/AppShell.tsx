"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAuthSession } from "@/hooks/auth-session.hook";
import {
  ChartNoAxesCombined,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  Settings,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Work logs", href: "/ot-record", icon: ClipboardList },
  { label: "Daily Tracking", href: "/daily-tracking", icon: Droplets },
  { label: "Bonus", href: "/reports", icon: ChartNoAxesCombined },
  { label: "Settings", href: "/settings", icon: Settings },
];

const isRouteActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLandingPage = pathname === "/";
  const isAuthRoute = pathname.startsWith("/auth/");
  const isPublicRoute = isLandingPage || isAuthRoute;
  const authSession = useAuthSession();
  const { language, setLanguage, t } = useLanguage();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const activeQuickIndex = Math.max(
    0,
    navigation.findIndex(({ href }) => isRouteActive(pathname, href)),
  );

  useEffect(() => {
    document.documentElement.classList.remove("is-reloading");
  }, []);

  useEffect(() => {
    if (isLandingPage && authSession.isSuccess && authSession.data) {
      router.replace("/dashboard");
      return;
    }
    if (!isPublicRoute && authSession.isSuccess && !authSession.data) {
      const next = `${pathname}${window.location.search}${window.location.hash}`;
      router.replace(`/auth/sign-in?next=${encodeURIComponent(next)}`);
    }
  }, [authSession.data, authSession.isSuccess, isLandingPage, isPublicRoute, pathname, router]);

  useEffect(() => {
    const viewport = window.visualViewport;
    let focusTimeout: ReturnType<typeof setTimeout> | undefined;

    const updateKeyboardState = () => {
      const activeElement = document.activeElement;
      const editableField =
        ((activeElement instanceof HTMLInputElement ||
          activeElement instanceof HTMLTextAreaElement ||
          activeElement instanceof HTMLSelectElement) &&
          !activeElement.disabled &&
          !(activeElement instanceof HTMLInputElement &&
            (activeElement.readOnly ||
              ["checkbox", "radio", "button", "submit", "reset", "image", "file", "hidden"].includes(activeElement.type)))) ||
        (activeElement instanceof HTMLElement &&
          (activeElement.isContentEditable ||
            activeElement.getAttribute("role") === "textbox"));
      const viewportResized =
        viewport !== null && window.innerHeight - viewport.height > 120;

      setKeyboardOpen(viewportResized || editableField);
    };

    const handleFocusIn = () => {
      if (focusTimeout) clearTimeout(focusTimeout);
      updateKeyboardState();
    };
    const handleViewportChange = () => updateKeyboardState();
    const handleFocusOut = () => {
      if (focusTimeout) clearTimeout(focusTimeout);
      focusTimeout = setTimeout(updateKeyboardState, 250);
    };

    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    window.addEventListener("resize", handleViewportChange);
    viewport?.addEventListener("resize", handleViewportChange);
    viewport?.addEventListener("scroll", handleViewportChange);

    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
      window.removeEventListener("resize", handleViewportChange);
      viewport?.removeEventListener("resize", handleViewportChange);
      viewport?.removeEventListener("scroll", handleViewportChange);
      if (focusTimeout) clearTimeout(focusTimeout);
    };
  }, []);

  return (
    <div className={`min-h-screen ${keyboardOpen || isAuthRoute ? "pb-0" : "pb-24"} lg:pb-0`}>
      {!isAuthRoute && (
        <header className="site-navbar sticky top-0 z-30 border-b border-blue-100/80 pt-[env(safe-area-inset-top)] shadow-[0_4px_24px_rgba(59,130,246,0.07)] backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:h-[4.5rem] lg:px-8">
          <Link
            href="/dashboard"
            className="group flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-500 sm:gap-3"
          >
            <Image
              src="/daily-work-icon.png"
              alt=""
              width={40}
              height={40}
              unoptimized
              className="size-8 rounded-lg object-cover shadow-md shadow-indigo-950/10 ring-1 ring-white transition-transform group-hover:scale-[1.03] sm:size-10 sm:rounded-xl"
              priority
            />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium leading-tight tracking-tight text-slate-950 sm:text-base">
                Daily Work
                </span>
              <span className="mt-0.5 hidden text-[11px] leading-tight tracking-wide text-slate-500 lg:block">
                {t("Your work, organized")}
              </span>
            </span>
          </Link>

          {!isLandingPage && <nav
            aria-label={t("Main navigation")}
            className="relative hidden grid-cols-5 items-center gap-0 rounded-full border border-blue-100/80 bg-linear-to-r from-blue-50/90 via-white/95 to-sky-50/90 p-1 shadow-[0_6px_20px_rgba(59,130,246,0.08)] lg:grid"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-1 top-1 z-0 rounded-full border border-slate-200/80 bg-white/90 shadow-sm transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                width: "calc((100% - 0.5rem) / 5)",
                transform: `translateX(${activeQuickIndex * 100}%)`,
              }}
            />
            {navigation.map(({ label, href, icon: Icon }) => {
              const active = isRouteActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-full px-1.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 xl:px-2 ${
                    active
                      ? "text-slate-700"
                      : "text-slate-600 hover:bg-white/85 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    size={15}
                    strokeWidth={active ? 2.2 : 1.8}
                    aria-hidden="true"
                    className={`shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none ${active ? "nav-active-icon" : ""}`}
                  />
                  <span className="whitespace-nowrap">{t(label)}</span>
                </Link>
              );
            })}
          </nav>}
          <div className="flex shrink-0 items-center gap-2">
            <div role="group" aria-label={t("Language")} className="flex h-10 items-center gap-1.5">
              <button
                type="button"
                aria-pressed={language === "en"}
                onClick={() => setLanguage("en")}
                className={`text-xs font-extrabold tracking-wide transition-colors focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 ${language === "en" ? "text-slate-800" : "text-slate-400 hover:text-slate-600"}`}
              >
                EN
              </button>
              <button
                type="button"
                role="switch"
                aria-label={t("Language")}
                aria-checked={language === "km"}
                onClick={() => setLanguage(language === "en" ? "km" : "en")}
                className="relative h-9 w-[4.25rem] shrink-0 rounded-full border border-slate-300/80 bg-slate-200/80 p-1 shadow-inner transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-1 top-1 flex size-[27px] items-center justify-center rounded-full border border-white/90 bg-white text-[19px] leading-none shadow-[0_2px_6px_rgba(15,23,42,0.2)] transition-transform duration-300 ease-out motion-reduce:transition-none ${language === "km" ? "translate-x-8" : "translate-x-0"}`}
                >
                  <Image
                    src={language === "en" ? "/flag/en.png" : "/flag/kh.png"}
                    alt=""
                    width={22}
                    height={22}
                    unoptimized
                    className="size-[22px] rounded-full object-cover"
                  />
                </span>
              </button>
              <button
                type="button"
                aria-pressed={language === "km"}
                onClick={() => setLanguage("km")}
                className={`text-xs font-extrabold tracking-wide transition-colors focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 ${language === "km" ? "text-slate-800" : "text-slate-400 hover:text-slate-600"}`}
              >
                ខ្មែរ
              </button>
            </div>
          </div>
        </div>
        </header>
      )}

      <div key={pathname} className="page-transition">
        {children}
      </div>

      <nav
        aria-label={t("Quick navigation")}
        aria-hidden={keyboardOpen || isPublicRoute}
        className={`${keyboardOpen || isPublicRoute ? "hidden" : "fixed inset-x-0 bottom-0 z-20 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.2rem)]"} mobile-navbar lg:hidden`}
      >
        <ul className="relative mx-auto grid max-w-xl grid-cols-5 rounded-full border border-indigo-100/80 bg-linear-to-r from-indigo-50/90 via-white/95 to-sky-50/90 p-1 shadow-[0_8px_26px_rgba(79,70,229,0.14)] backdrop-blur-2xl">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1 top-1 z-0 rounded-full border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-xl transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{
              width: "calc((100% - 0.5rem) / 5)",
              transform: `translateX(${activeQuickIndex * 100}%)`,
            }}
          />
          {navigation.map(({ label, href, icon: Icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <li key={href} className="relative z-10">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  aria-label={t(label)}
                  aria-disabled={active || undefined}
                  tabIndex={active ? -1 : undefined}
                  onClick={(event) => {
                    if (active) event.preventDefault();
                  }}
                  className={`relative z-10 flex min-h-11 flex-col items-center justify-center gap-0 rounded-full border border-transparent px-1 text-center transition-transform duration-200 motion-reduce:transition-none ${active ? "cursor-default" : "hover:bg-slate-100/70 active:scale-95 motion-reduce:active:scale-100"}`}
                  style={{ color: active ? "#334155" : "#64748b" }}
                >
                  <span className="flex size-6 items-center justify-center">
                    <Icon size={18} strokeWidth={active ? 2 : 1.8} aria-hidden="true" />
                  </span>
                  <span className={`text-[9px] leading-none max-[359px]:hidden ${active ? "font-semibold" : "font-medium"}`}>{t(label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
