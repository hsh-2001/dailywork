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
  WalletCards,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Daily Tracking", mobileLabel: "Daily", href: "/daily-tracking", icon: Droplets },
  { label: "Money records", href: "/tracking-spending", icon: WalletCards },
  { label: "OT Records", href: "/ot-record", icon: ClipboardList },
  { label: "OT budget", href: "/reports", icon: ChartNoAxesCombined },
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
  const visibleNavigation = navigation.filter(({ href }) =>
    authSession.data?.isUseBonus === true || (href !== "/reports" && href !== "/ot-record" && href !== "/projects"),
  );
  const featureRoutes = ["/ot-record", "/projects", "/reports", "/settings/salary", "/settings/bonus-calculation"];
  const isFeatureRoute = featureRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const canShowFeatureRoute = authSession.data?.isUseBonus === true;
  const { language, setLanguage, t } = useLanguage();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove("is-reloading");
  }, []);

  useEffect(() => {
    if (authSession.isSuccess && authSession.data?.isUseBonus === false && isFeatureRoute) {
      router.replace("/dashboard");
      return;
    }
    if (isLandingPage && authSession.isSuccess && authSession.data) {
      router.replace("/dashboard");
      return;
    }
    if (!isPublicRoute && authSession.isSuccess && !authSession.data) {
      const next = `${pathname}${window.location.search}${window.location.hash}`;
      router.replace(`/auth/sign-in?next=${encodeURIComponent(next)}`);
    }
  }, [authSession.data, authSession.isSuccess, isFeatureRoute, isLandingPage, isPublicRoute, pathname, router]);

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
    <div className={`min-h-screen ${keyboardOpen || isAuthRoute ? "pb-0" : "pb-28"} lg:pb-0 ${isPublicRoute ? "" : "lg:pl-64"}`}>
      {!isPublicRoute && (
        <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r px-5 py-6 lg:flex">
          <Link
            href="/dashboard"
            className="group flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-500"
          >
            <Image
              src="/daily-work-icon.png"
              alt=""
              width={40}
              height={40}
              unoptimized
              className="size-10 rounded-xl object-cover shadow-md shadow-indigo-950/10 ring-1 ring-white transition-transform group-hover:scale-[1.03]"
              priority
            />
            <span className="min-w-0">
              <span className="block truncate text-base font-bold leading-tight tracking-tight text-slate-950">Daily Work</span>
              <span className="mt-1 block text-[11px] leading-tight tracking-wide text-slate-500">
                {t("Your work, organized")}
              </span>
            </span>
          </Link>
          <nav aria-label={t("Main navigation")} className="mt-10 flex-1">
            <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("Workspace")}</p>
            <ul className="space-y-1">
            {visibleNavigation.map(({ label, href, icon: Icon }) => {
              const active = isRouteActive(pathname, href);
              return (
                <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                    active
                      ? "bg-indigo-50 text-indigo-700 shadow-sm shadow-indigo-950/5"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    size={18}
                    strokeWidth={active ? 2.2 : 1.8}
                    aria-hidden="true"
                    className={`shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none ${active ? "nav-active-icon" : ""}`}
                  />
                  <span>{t(label)}</span>
                </Link>
                </li>
              );
            })}
            </ul>
          </nav>
          <div className="border-t border-slate-200/80 pt-5">
            <div role="group" aria-label={t("Language")} className="flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-100/80 px-2">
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
                className="relative h-9 w-[4.25rem] shrink-0 rounded-full border border-slate-200 bg-slate-100 p-1 shadow-inner transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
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
        </aside>
      )}

      <div key={pathname} className={`page-transition ${isPublicRoute ? "" : "lg:min-h-screen"}`}>
        {isFeatureRoute && !canShowFeatureRoute ? null : children}
      </div>

      <nav
        aria-label={t("Quick navigation")}
        aria-hidden={keyboardOpen || isPublicRoute}
        className={`${keyboardOpen || isPublicRoute ? "hidden" : "fixed inset-x-0 bottom-0 z-20 px-3 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]"} mobile-navbar lg:hidden`}
      >
        <ul className="mx-auto grid w-full items-center rounded-full border border-slate-200/90 bg-slate-100/85 p-1.5 shadow-[0_4px_18px_rgba(31,41,55,0.08)] ring-1 ring-white/80 backdrop-blur-2xl" style={{ gridTemplateColumns: `repeat(${visibleNavigation.length}, minmax(0, 1fr))` }}>
          {visibleNavigation.map(({ label, mobileLabel, href, icon: Icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <li key={href} className="min-w-0">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  aria-label={t(label)}
                  aria-disabled={active || undefined}
                  onClick={(event) => {
                    if (active) event.preventDefault();
                  }}
                  className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full border px-0.5 text-center transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 motion-reduce:transition-none ${
                    active
                      ? "cursor-default border-white bg-white text-slate-700 shadow-[0_2px_5px_rgba(31,41,55,0.14)]"
                      : "border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900 active:bg-white"
                  }`}
                >
                  <Icon size={18} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                  <span className="max-w-full truncate text-[9px] leading-tight min-[390px]:text-[10px]">{t(mobileLabel ?? label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
