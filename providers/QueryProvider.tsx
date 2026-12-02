"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ConfigProvider } from "antd-mobile";
import enUS from "antd-mobile/es/locales/en-US";
import { ConfigProvider as AntdConfigProvider } from "antd";
import enUSAntd from "antd/es/locale/en_US";
import kmKHAntd from "antd/es/locale/km_KH";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function QueryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { language } = useLanguage();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
          },
        },
      }),
  );

  return (
    <ConfigProvider locale={enUS}>
      <AntdConfigProvider
        locale={language === "km" ? kmKHAntd : enUSAntd}
        theme={{
          token: {
            colorPrimary: "#334155",
            colorLink: "#475569",
            colorLinkHover: "#1e293b",
            colorInfo: "#64748b",
            borderRadius: 8,
          },
          components: {
            Button: { primaryShadow: "none" },
          },
        }}
      >
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </AntdConfigProvider>
    </ConfigProvider>
  );
}
