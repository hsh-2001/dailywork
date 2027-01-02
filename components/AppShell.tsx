"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAuthSession } from "@/hooks/auth-session.hook";
import {
  ChartNoAxesCombined,
  ChevronDown,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  Settings,
  UsersRound,
  WalletCards,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavigationItem = {
  label: string;
  mobileLabel?: string | null;
  href: string;
  icon: LucideIcon;
  section: string;
  sortOrder: number;
};

const navigation: NavigationItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, section: "Overview", sortOrder: 10 },
  { label: "Daily Tracking", mobileLabel: "Daily", href: "/daily-tracking", icon: Droplets, section: "Tracking", sortOrder: 20 },
  { label: "Money records", href: "/tracking-spending", icon: WalletCards, section: "Tracking", sortOrder: 30 },
  { label: "OT Records", href: "/ot-record", icon: ClipboardList, section: "Overtime", sortOrder: 40 },
  { label: "OT budget", href: "/reports", icon: ChartNoAxesCombined, section: "Overtime", sortOrder: 50 },
  { label: "Settings", href: "/settings", icon: Settings, section: "Preferences", sortOrder: 60 },
  { label: "User management", mobileLabel: "Users", href: "/settings/users", icon: UsersRound, section: "Preferences", sortOrder: 70 },
];

const navigationIcons: Record<string, LucideIcon> = {
  LayoutDashboard,
  Droplets,
  WalletCards,
  ClipboardList,
  ChartNoAxesCombined,
  Settings,
  UsersRound,
};

const isRouteActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const menuPermissions: Record<string, string> = {
  "/dashboard": "dashboard.view",
  "/daily-tracking": "daily-tracking.view",
  "/tracking-spending": "money-records.view",
  "/ot-record": "overtime.view",
  "/reports": "overtime.view",
  "/settings": "settings.view",
  "/settings/users": "users.manage",
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLandingPage = pathname === "/";
  const isAuthRoute = pathname.startsWith("/auth/");
  const isPublicRoute = isLandingPage || isAuthRoute;
  const authSession = useAuthSession();
  const visibleNavigation: NavigationItem[] = authSession.data?.menus.length
    ? authSession.data.menus.map((menu) => ({ ...menu, icon: navigationIcons[menu.icon] ?? Settings }))
    : navigation.filter(({ href }) => {
      if (!authSession.data) return href !== "/settings/users";
      return authSession.data.role === "ADMIN" || authSession.data.permissions.includes(menuPermissions[href]);
    });
  const sidebarNavigationGroups = ["Overview", "Tracking", "Overtime", "Preferences"]
    .map((label) => ({ label, items: visibleNavigation.filter((item) => item.section === label) }))
    .filter(({ items }) => items.length > 0);
  const routePermissions: Array<{ routes: string[]; permission: string }> = [
    { routes: ["/dashboard"], permission: "dashboard.view" },
    { routes: ["/daily-tracking"], permission: "daily-tracking.view" },
    { routes: ["/tracking-spending", "/settings/money"], permission: "money-records.view" },
    { routes: ["/ot-record", "/projects", "/reports", "/settings/salary", "/settings/bonus-calculation"], permission: "overtime.view" },
    { routes: ["/settings/users"], permission: "users.manage" },
    { routes: ["/settings", "/settings/profile", "/settings/telegram"], permission: "settings.view" },
  ];
  const requiredPermission = routePermissions.find(({ routes }) =>
    routes.some((route) => pathname === route || pathname.startsWith(`${route}/`)),
  )?.permission;
  const hasRequiredPermission = !requiredPermission || authSession.data?.role === "ADMIN" ||
    authSession.data?.permissions.includes(requiredPermission) === true;
  const isOvertimeRoute = ["/ot-record", "/reports"].some((href) => isRouteActive(pathname, href));
  const [overtimeOpen, setOvertimeOpen] = useState(isOvertimeRoute);
  const { language, setLanguage, t } = useLanguage();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    if (isOvertimeRoute) setOvertimeOpen(true);
  }, [isOvertimeRoute]);

  useEffect(() => {
    document.documentElement.classList.remove("is-reloading");
  }, []);

  useEffect(() => {
    if (authSession.isSuccess && !hasRequiredPermission) {
      router.replace("/settings");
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
  }, [authSession.data, authSession.isSuccess, hasRequiredPermission, isLandingPage, isPublicRoute, pathname, router]);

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
    <div className={`min-h-screen ${keyboardOpen || isAuthRoute ? "pb-0" : "pb-28"} lg:pb-0 ${isPublicRoute ? "" : "lg:pl-[17rem]"}`}>
      {!isPublicRoute && (
        <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-[17rem] flex-col border-r px-4 py-5 lg:flex">
          <Link
            href="/dashboard"
            className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/80 bg-white/70 p-3 shadow-[0_4px_16px_rgba(31,41,55,0.04)] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-500"
          >
            <Image
              src="/daily-work-icon.png"
              alt=""
              width={40}
              height={40}
              unoptimized
              className="size-11 rounded-[14px] object-cover shadow-md shadow-indigo-950/10 ring-1 ring-white transition-transform group-hover:scale-[1.03]"
              priority
            />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold leading-tight tracking-tight text-slate-950">Your Daily</span>
              <span className="mt-1 block text-[11px] leading-tight text-slate-500">
                {t("Your work, organized")}
              </span>
            </span>
          </Link>
          <nav aria-label={t("Main navigation")} className="mt-9 flex-1">
            <div className="space-y-6">
              {sidebarNavigationGroups.map(({ label: groupLabel, items }) => (
                <section key={groupLabel} aria-label={t(groupLabel)}>
                  {groupLabel === "Overtime" ? (
                    <button
                      type="button"
                      aria-expanded={overtimeOpen}
                      aria-controls="sidebar-overtime-links"
                      onClick={() => setOvertimeOpen((open) => !open)}
                      className="mb-1 flex min-h-9 w-full items-center justify-between rounded-lg px-3 text-left text-[10px] font-extrabold uppercase tracking-[0.17em] text-slate-400 transition-colors hover:bg-white/70 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500"
                    >
                      <span>{t(groupLabel)}</span>
                      <ChevronDown size={15} aria-hidden="true" className={`transition-transform duration-200 ${overtimeOpen ? "rotate-180" : ""}`} />
                    </button>
                  ) : (
                    <p className="mb-2.5 px-3 text-[10px] font-extrabold uppercase tracking-[0.17em] text-slate-400">{t(groupLabel)}</p>
                  )}
                  {(groupLabel !== "Overtime" || overtimeOpen) && <ul id={groupLabel === "Overtime" ? "sidebar-overtime-links" : undefined} className="space-y-1.5">
                    {items.map(({ label, href, icon: Icon }) => {
                      const active = isRouteActive(pathname, href);
                      return (
                        <li key={href}>
                          <Link
                            href={href}
                            aria-current={active ? "page" : undefined}
                            className={`group relative flex min-h-12 items-center gap-3 overflow-hidden rounded-xl border px-3.5 text-[13px] font-bold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                              active
                                ? "border-indigo-100 bg-gradient-to-r from-indigo-50 to-white text-indigo-700 shadow-[0_3px_10px_rgba(67,56,202,0.07)]"
                                : "border-transparent text-slate-500 hover:border-slate-200/80 hover:bg-white/80 hover:text-slate-900"
                            }`}
                          >
                            {active && <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-indigo-600" />}
                            <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors ${active ? "bg-white text-indigo-600 shadow-sm" : "bg-slate-100/80 text-slate-500 group-hover:bg-white group-hover:text-slate-700"}`}>
                              <Icon size={17} strokeWidth={active ? 2.2 : 1.9} aria-hidden="true" className={active ? "nav-active-icon" : ""} />
                            </span>
                            <span className="flex-1">{t(label)}</span>
                            {active && <span aria-hidden="true" className="size-1.5 rounded-full bg-indigo-500" />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>}
                </section>
              ))}
            </div>
          </nav>
          <div className="border-t border-slate-200/80 pt-4">
            <p className="mb-2 px-1 text-[10px] font-extrabold uppercase tracking-[0.17em] text-slate-400">{t("Language")}</p>
            <div role="group" aria-label={t("Language")} className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 bg-slate-100/70 p-1">
              {(["en", "km"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={language === code}
                  onClick={() => setLanguage(code)}
                  className={`flex h-9 items-center justify-center gap-2 rounded-lg px-2 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 ${language === code ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  <Image src={code === "en" ? "/flag/en.png" : "/flag/kh.png"} alt="" width={18} height={18} unoptimized className="size-[18px] rounded-full object-cover" />
                  <span>{code === "en" ? "English" : "ខ្មែរ"}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      <div key={pathname} className={`page-transition ${isPublicRoute ? "" : "lg:min-h-screen"}`}>
        {!hasRequiredPermission ? null : children}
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
