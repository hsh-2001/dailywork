"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAuthSession } from "@/hooks/auth-session.hook";
import {
  ChartNoAxesCombined,
  ChevronDown,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  Menu as MenuIcon,
  Settings,
  X,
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
  { label: "User management", mobileLabel: "Users", href: "/users", icon: UsersRound, section: "Preferences", sortOrder: 70 },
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
  "/users": "users.manage",
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLandingPage = pathname === "/";
  const isAuthRoute = pathname.startsWith("/auth/");
  const isPublicRoute = isLandingPage || isAuthRoute;
  const authSession = useAuthSession();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null);
  const closeMobileNavigation = useCallback(() => {
    setMobileNavigationOpen(false);
    mobileMenuButtonRef.current?.focus();
  }, []);
  const visibleNavigation: NavigationItem[] = authSession.data?.menus.length
    ? authSession.data.menus.map((menu) => ({ ...menu, icon: navigationIcons[menu.icon] ?? Settings }))
    : navigation.filter(({ href }) => {
      if (!authSession.data) return href !== "/users";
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
    { routes: ["/users"], permission: "users.manage" },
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

  useEffect(() => {
    if (!mobileNavigationOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mobileCloseButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileNavigation();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [closeMobileNavigation, mobileNavigationOpen]);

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

  return (
    <div className={`min-h-screen ${isPublicRoute ? "" : "lg:pl-[17rem]"}`}>
      {!isPublicRoute && (
        <>
          <header className="sticky top-0 z-20 flex min-h-14 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-2 backdrop-blur-xl lg:hidden">
            <button
              ref={mobileMenuButtonRef}
              type="button"
              aria-label={t("Open navigation")}
              aria-expanded={mobileNavigationOpen}
              aria-controls="app-navigation-drawer"
              onClick={() => setMobileNavigationOpen(true)}
              className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
            >
              <MenuIcon size={20} aria-hidden="true" />
            </button>
            <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
              <Image src="/daily-work-icon.png" alt="" width={32} height={32} unoptimized className="size-8 rounded-lg object-cover" />
              <span className="truncate text-sm font-extrabold tracking-tight text-slate-950">Your Daily</span>
            </Link>
          </header>

          {mobileNavigationOpen && (
            <button
              type="button"
              aria-label={t("Close navigation")}
              onClick={closeMobileNavigation}
              className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px] lg:hidden"
            />
          )}

          <aside
            id="app-navigation-drawer"
            aria-label={t("Main navigation")}
            className={`app-sidebar fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col border-r px-4 py-5 transition-[transform,visibility] duration-200 lg:visible lg:translate-x-0 ${
              mobileNavigationOpen ? "visible translate-x-0" : "invisible -translate-x-full"
            }`}
          >
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                onClick={closeMobileNavigation}
                className="group flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-white/80 bg-white/70 p-3 shadow-[0_4px_16px_rgba(31,41,55,0.04)] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-500"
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
              <button
                ref={mobileCloseButtonRef}
                type="button"
                aria-label={t("Close navigation")}
                onClick={closeMobileNavigation}
                className="flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 lg:hidden"
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>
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
                            onClick={() => {
                              if (href === "/ot-record" || href === "/reports") setOvertimeOpen(true);
                              closeMobileNavigation();
                            }}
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
        </>
      )}

      <div key={pathname} className={`page-transition ${isPublicRoute ? "" : "lg:min-h-screen"}`}>
        {!hasRequiredPermission ? null : children}
      </div>

    </div>
  );
}
