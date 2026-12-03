import React, { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  IconArmchair2,
  IconBuildingWarehouse,
  IconChartArea,
  IconChefHat,
  IconChevronLeft,
  IconChevronRight,
  IconDeviceIpadHorizontal,
  IconFileInvoice,
  IconFriends,
  IconLayoutDashboard,
  IconLayoutGrid,
  IconSettings2,
  IconStars,
  IconToolsKitchen3,
  IconUsersGroup,
} from "@tabler/icons-react";
import { clsx } from "clsx";
import AvatarImg from "../assets/avatar.svg";
import { iconStroke } from "../config/config";
import { getUserDetailsInLocalStorage } from "../helpers/UserDetails";
import { NavbarContext } from "../contexts/NavbarContext";
import { toggleNavbar } from "../helpers/NavbarSettings";
import { PLAN_FEATURES, SCOPES } from "../config/scopes";
import { useTranslation } from "react-i18next";

const LOGO_URL = "https://crwebstudio.es/logo.png";

export const getNavbarItems = (t) => [
  // --- General (sin título) ---
  {
    type: "link",
    text: t("navbar.dashboard"),
    icon: <IconLayoutDashboard stroke={iconStroke} />,
    path: "/dashboard/home",
    scopes: [SCOPES.DASHBOARD],
    features: [PLAN_FEATURES.DASHBOARD],
  },

  // --- Operaciones: el día a día del local ---
  {
    type: "text",
    text: t("navbar.operations", "Operaciones"),
  },
  {
    type: "link",
    text: t("navbar.pos"),
    icon: <IconDeviceIpadHorizontal stroke={iconStroke} />,
    path: "/dashboard/pos",
    scopes: [SCOPES.POS],
    features: [PLAN_FEATURES.POS],
  },
  {
    type: "link",
    text: t("navbar.tables", "Mesas"),
    icon: <IconLayoutGrid stroke={iconStroke} />,
    path: "/dashboard/tables",
    scopes: [SCOPES.POS],
    features: [PLAN_FEATURES.POS],
  },
  {
    type: "link",
    text: t("navbar.orders"),
    icon: <IconToolsKitchen3 stroke={iconStroke} />,
    path: "/dashboard/orders",
    scopes: [
      SCOPES.POS,
      SCOPES.ORDERS,
      SCOPES.ORDER_STATUS,
      SCOPES.ORDER_STATUS_DISPLAY,
    ],
    features: [PLAN_FEATURES.POS],
  },
  {
    type: "link",
    text: t("navbar.kitchen"),
    icon: <IconChefHat stroke={iconStroke} />,
    path: "/dashboard/kitchen",
    scopes: [SCOPES.KITCHEN, SCOPES.KITCHEN_DISPLAY],
    features: [PLAN_FEATURES.KITCHEN],
  },
  {
    type: "link",
    text: t("navbar.reservation"),
    icon: <IconArmchair2 stroke={iconStroke} />,
    path: "/dashboard/reservation",
    scopes: [
      SCOPES.RESERVATIONS,
      SCOPES.VIEW_RESERVATIONS,
      SCOPES.MANAGE_RESERVATIONS,
    ],
    features: [PLAN_FEATURES.RESERVATIONS],
  },

  // --- Gestión: clientes, facturación y stock ---
  {
    type: "text",
    text: t("navbar.management", "Gestión"),
  },
  {
    type: "link",
    text: t("navbar.customers"),
    icon: <IconFriends stroke={iconStroke} />,
    path: "/dashboard/customers",
    scopes: [
      SCOPES.CUSTOMERS,
      SCOPES.VIEW_CUSTOMERS,
      SCOPES.MANAGE_CUSTOMERS,
    ],
    features: [PLAN_FEATURES.CUSTOMERS],
  },
  {
    type: "link",
    text: t("navbar.invoices"),
    icon: <IconFileInvoice stroke={iconStroke} />,
    path: "/dashboard/invoices",
    scopes: [SCOPES.INVOICES],
    features: [PLAN_FEATURES.INVOICES],
  },
  {
    type: "link",
    text: t("navbar.inventory", "Inventario"),
    icon: <IconBuildingWarehouse stroke={iconStroke} />,
    path: "/dashboard/inventory",
    scopes: [SCOPES.INVENTORY],
    features: [PLAN_FEATURES.INVENTORY],
  },

  // --- Análisis: datos y opiniones ---
  {
    type: "text",
    text: t("navbar.insights", "Análisis"),
  },
  {
    type: "link",
    text: t("navbar.reports"),
    icon: <IconChartArea stroke={iconStroke} />,
    path: "/dashboard/reports",
    scopes: [SCOPES.REPORTS],
    features: [PLAN_FEATURES.REPORTS],
  },
  {
    type: "link",
    text: t("navbar.feedbacks"),
    icon: <IconStars stroke={iconStroke} />,
    path: "/dashboard/feedbacks",
    scopes: [SCOPES.FEEDBACK],
    features: [PLAN_FEATURES.FEEDBACK],
  },

  // --- Administración: equipo y configuración ---
  {
    type: "text",
    text: t("navbar.administration", "Administración"),
  },
  {
    type: "link",
    text: t("navbar.users"),
    icon: <IconUsersGroup stroke={iconStroke} />,
    path: "/dashboard/users",
    scopes: [],
    features: [PLAN_FEATURES.USER],
  },
  {
    type: "link",
    text: t("navbar.settings"),
    icon: <IconSettings2 stroke={iconStroke} />,
    path: "/dashboard/settings",
    scopes: [SCOPES.SETTINGS],
    features: [PLAN_FEATURES.SETTINGS],
  },
];

export default function Navbar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const user = getUserDetailsInLocalStorage();
  const { role: userRole, scope, planFeautures } = user;
  const userScopes = scope?.split(",") || [];
  const userPlanFeatures = Array.isArray(planFeautures)
    ? planFeautures
    : planFeautures?.split(",") || [];
  const [isNavbarCollapsed, setIsNavbarCollapsed] = useContext(NavbarContext);

  const navbarItems = getNavbarItems(t);

  const btnToggleNavbar = () => {
    setIsNavbarCollapsed(!!toggleNavbar());
  };

  // Un único filtrado para ambos estados (colapsado / expandido)
  const allowedItems = navbarItems.filter((item) => {
    if (item.type === "text") return true;

    const hasFeature =
      !item.features?.length ||
      item.features.some((f) => userPlanFeatures.includes(f));
    if (!hasFeature) return false;

    if (userRole === "admin") return true;
    return item.scopes.some((s) => userScopes.includes(s));
  });

  // Quita los títulos de sección que se quedan sin ningún enlace debajo
  const visibleItems = allowedItems.filter((item, i) => {
    if (item.type !== "text") return true;
    const next = allowedItems[i + 1];
    return next && next.type === "link";
  });

  const collapsed = isNavbarCollapsed;

  return (
    <div className="relative h-screen">
      <aside
        className={clsx(
          "glass fixed left-3 top-3 bottom-3 z-40 flex flex-col",
          "rounded-[28px] px-3 py-4 gap-1",
          "transition-[width] duration-300 ease-out",
          collapsed ? "w-[4.75rem]" : "w-[4.75rem] md:w-[17rem]"
        )}
      >
        {/* Logo */}
        <div
          className={clsx(
            "flex items-center shrink-0 mb-3",
            collapsed ? "justify-center" : "justify-center md:justify-start md:px-2"
          )}
        >
          <img
            src={LOGO_URL}
            alt="logo"
            className={clsx(
              "block object-contain",
              collapsed ? "w-12" : "w-12 md:w-auto md:h-12"
            )}
          />
        </div>

        {/* Perfil (solo expandido en escritorio) */}
        {!collapsed && (
          <div className="hidden md:flex items-center gap-3 w-full mb-3 p-2 rounded-2xl bg-[var(--glass-bg)] border border-[var(--glass-border)] shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <img
              src={AvatarImg}
              alt="avatar"
              className="w-11 h-11 rounded-full block ring-2 ring-white/60"
            />
            <div className="min-w-0">
              <p className="font-bold truncate leading-tight">{user.name}</p>
              <p className="text-xs text-[var(--restro-text)] truncate">
                {String(user.role).toUpperCase()}
                {user.designation && <span>, {user.designation}</span>}
              </p>
            </div>
          </div>
        )}

        {/* Navegación */}
        <nav className="flex flex-col gap-1 flex-1 min-h-0 overflow-y-auto overflow-x-hidden -mx-1 px-1">
          {visibleItems.map((item, index) => {
            if (item.type === "text") {
              // Colapsado / móvil: divisor fino. Expandido escritorio: título de sección.
              return (
                <React.Fragment key={index}>
                  <hr
                    className={clsx(
                      "glass-divider my-2 mx-2",
                      collapsed ? "block" : "block md:hidden"
                    )}
                  />
                  {!collapsed && (
                    <p className="hidden md:block px-4 pt-3 pb-1 text-xs font-extrabold tracking-wide text-[var(--restro-text)]">
                      {item.text}
                    </p>
                  )}
                </React.Fragment>
              );
            }

            const isActive = pathname.includes(item.path);

            return (
              <Link
                key={index}
                to={item.path}
                title={item.text}
                className={clsx(
                  "group relative flex items-center rounded-full border transition-all duration-300",
                  "h-12 justify-center",
                  !collapsed && "md:w-full md:justify-start md:gap-3 md:px-4",
                  isActive
                    ? "font-bold text-[var(--foreground)] bg-[var(--restro-green-10)] border-[var(--glass-border)] shadow-[inset_0_1px_0_var(--glass-highlight),0_6px_16px_-8px_var(--restro-green)]"
                    : "border-transparent text-[var(--restro-text)] hover:text-[var(--foreground)] hover:bg-[var(--glass-bg)] hover:border-[var(--glass-border)] hover:shadow-[inset_0_1px_0_var(--glass-highlight)]"
                )}
              >
                {/* Indicador activo */}
                {isActive && (
                  <span className="absolute left-1.5 top-1/2 -translate-y-1/2 h-5 w-1 rounded-full bg-[var(--restro-green)]" />
                )}

                {React.cloneElement(item.icon, {
                  className: clsx(
                    "shrink-0 transition-colors",
                    isActive
                      ? "text-[var(--restro-green)]"
                      : "text-current"
                  ),
                })}

                {!collapsed && (
                  <span className="hidden md:block truncate">{item.text}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Botón de colapsar: misma posición en ambos estados */}
        <button
          onClick={btnToggleNavbar}
          aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
          className={clsx(
            "hidden md:flex shrink-0 mt-2 h-11 items-center rounded-full border transition-all duration-300",
            "border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--restro-text)]",
            "hover:text-[var(--foreground)] hover:bg-[var(--glass-bg-strong)] active:scale-95",
            "shadow-[inset_0_1px_0_var(--glass-highlight)]",
            collapsed ? "w-12 self-center justify-center" : "w-full justify-center gap-2"
          )}
        >
          {collapsed ? (
            <IconChevronRight stroke={iconStroke} size={18} />
          ) : (
            <>
              <IconChevronLeft stroke={iconStroke} size={18} />
              <span className="text-sm font-semibold">Contraer</span>
            </>
          )}
        </button>
      </aside>
    </div>
  );
}