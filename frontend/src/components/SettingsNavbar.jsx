
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  IconInfoSquareRounded,
  IconPrinter,
  IconArmchair2,
  IconBook,
  IconReceiptTax,
  IconCreditCard,
  IconChevronRight,
} from "@tabler/icons-react";

import { iconStroke } from "../config/config";

const ITEMS = [
  {
    key: "details",
    path: "/dashboard/settings",
    translation: "settings.details",
    fallback: "General",
    icon: IconInfoSquareRounded,
  },
  {
    key: "printing",
    path: "/dashboard/settings/print-settings",
    translation: "settings.print_settings",
    fallback: "Impresión",
    icon: IconPrinter,
  },
  {
    key: "tables",
    path: "/dashboard/settings/tables",
    translation: "settings.tables",
    fallback: "Mesas",
    icon: IconArmchair2,
  },
  {
    key: "menu",
    path: "/dashboard/settings/menu-items",
    translation: "settings.menu_items",
    fallback: "Carta y productos",
    icon: IconBook,
  },
  {
    key: "tax",
    path: "/dashboard/settings/tax-setup",
    translation: "settings.tax_setup",
    fallback: "Impuestos",
    icon: IconReceiptTax,
  },
  {
    key: "payments",
    path: "/dashboard/settings/payment-types",
    translation: "settings.payment_types",
    fallback: "Métodos de pago",
    icon: IconCreditCard,
  },
];

export default function SettingsNavbar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  const isActive = (path) => {
    if (path === "/dashboard/settings") {
      return pathname === path || pathname === `${path}/`;
    }

    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const activeItem = ITEMS.find((item) => isActive(item.path));

  return (
    <header className="relative w-full">
      {/* Encabezado */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a51f2b]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--restro-text)]">
              MYSTRA POS
            </span>
            <IconChevronRight
              size={12}
              className="text-[var(--restro-text)] opacity-50"
            />
            <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--restro-text)]">
              {t("settings.title", "Configuración")}
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-[-0.045em] text-[var(--foreground)] sm:text-[28px] lg:text-[32px]">
            {t("settings.title", "Configuración")}
          </h1>

          <p className="mt-1 max-w-xl text-xs leading-relaxed text-[var(--restro-text)] sm:text-sm">
            {t(
              "settings.subtitle",
              "Gestiona y personaliza tu establecimiento."
            )}
          </p>
        </div>

        {activeItem && (
          <div className="hidden items-center gap-2 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a51f2b]" />
            <span className="text-[11px] font-medium text-[var(--restro-text)]">
              {t(activeItem.translation, activeItem.fallback)}
            </span>
          </div>
        )}
      </div>

      {/* Barra de navegación */}
      <nav
        aria-label={t("settings.title", "Configuración")}
        className="
          relative w-full overflow-hidden rounded-2xl
          border border-[var(--glass-border)]
          bg-[var(--glass-bg)]
          shadow-[inset_0_1px_0_var(--glass-highlight)]
          backdrop-blur-2xl
        "
      >
        <div
          className="
            flex w-full items-center gap-1 overflow-x-auto
            p-1.5 sm:p-2
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
          "
        >
          {ITEMS.map((item) => {
            const active = isActive(item.path);
            const Icon = item.icon;
            const label = t(item.translation, item.fallback);

            return (
              <Link
                key={item.key}
                to={item.path}
                aria-current={active ? "page" : undefined}
                title={label}
                className={`
                  group relative flex min-h-[44px] shrink-0
                  items-center justify-center gap-2
                  rounded-xl px-3 transition-all duration-200
                  sm:min-h-[46px] sm:px-4
                  lg:flex-1 lg:px-2 xl:px-3
                  ${
                    active
                      ? "bg-white/[0.085] text-[var(--foreground)] shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_8px_rgba(0,0,0,0.08)]"
                      : "text-[var(--restro-text)] hover:bg-white/[0.045] hover:text-[var(--foreground)]"
                  }
                `}
              >
                <Icon
                  size={18}
                  stroke={iconStroke}
                  className={`
                    shrink-0 transition-colors duration-200
                    ${active ? "text-[#c34b55]" : "opacity-70 group-hover:opacity-100"}
                  `}
                />

                <span className="whitespace-nowrap text-xs font-medium sm:text-[13px]">
                  {label}
                </span>

                {active && (
                  <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[#a51f2b]" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Separador visual */}
      <div className="mt-5 h-px w-full bg-[var(--glass-border)] opacity-70 sm:mt-6" />
    </header>
  );
}
