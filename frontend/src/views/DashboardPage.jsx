import React from "react";
import Page from "../components/Page";
import { useDashboard } from "../controllers/dashboard.controller";
import { CURRENCIES } from "../config/currencies.config";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import {
  IconLoader2,
  IconReceipt2,
  IconShoppingCart,
  IconTicket,
  IconUserPlus,
  IconChevronRight,
  IconAlertCircle,
  IconRefresh,
} from "@tabler/icons-react";

import { iconStroke } from "../config/config";

import {
  KPICard,
  RevenueTrendChart,
  PeakHoursChart,
  DonutWidget,
  TopItemsList,
  LowStockAlerts,
  FeedbackWidget,
  ReservationWidget,
  calcDelta,
} from "../components/DashboardWidgets";

// ─────────────────────────────────────────────
// MYSTRA POS — Design tokens
// ─────────────────────────────────────────────

// Los hex se mantienen porque los widgets los usan para generar transparencias.
const BRAND = {
  primary: "#70B56A", // verde de marca (igual que el menú y el CSS global)
  danger: "#D94343", // solo para estados negativos (errores, cancelaciones)
  cyan: "#4ECDC4",
  purple: "#A78BFA",
  orange: "#F97316",
};

const safeNumber = (value) => {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
};

const getGreeting = (hour, t) => {
  if (hour < 12) {
    return t("dashboard.greeting.morning", { defaultValue: "Buenos días" });
  }

  if (hour < 19) {
    return t("dashboard.greeting.afternoon", { defaultValue: "Buenas tardes" });
  }

  return t("dashboard.greeting.evening", { defaultValue: "Buenas noches" });
};

function LoadingState({ t }) {
  return (
    <Page>
      <div className="flex min-h-[65vh] flex-col items-center justify-center gap-5">
        <div className="glass glass-md flex h-16 w-16 items-center justify-center">
          <IconLoader2
            className="animate-spin text-[var(--restro-green)]"
            size={28}
            stroke={iconStroke}
          />
        </div>

        <div className="text-center">
          <p className="text-sm font-bold text-foreground">
            {t("dashboard.loading_message", {
              defaultValue: "Preparando tu panel",
            })}
          </p>
          <p className="mt-1 text-xs text-[var(--restro-text)]">
            {t("dashboard.loading_description", {
              defaultValue: "Estamos actualizando los datos de tu negocio.",
            })}
          </p>
        </div>
      </div>
    </Page>
  );
}

function ErrorState({ t }) {
  return (
    <Page>
      <div className="flex min-h-[65vh] items-center justify-center px-4">
        <div className="glass w-full max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-[#D94343] shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <IconAlertCircle size={25} stroke={iconStroke} />
          </div>

          <h2 className="text-lg font-bold text-foreground">
            {t("dashboard.error", {
              defaultValue: "No hemos podido cargar el panel",
            })}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-[var(--restro-text)]">
            {t("dashboard.error_description", {
              defaultValue:
                "Ha ocurrido un problema al obtener los datos. Inténtalo de nuevo.",
            })}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="glass-button-primary mt-6"
          >
            <IconRefresh size={16} />
            {t("common.retry", { defaultValue: "Volver a intentar" })}
          </button>
        </div>
      </div>
    </Page>
  );
}

function SectionHeading({ title, description, children }) {
  return (
    <div className="mb-4 flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-foreground">
          {title}
        </h2>

        {description && (
          <p className="mt-0.5 text-xs text-[var(--restro-text)]">
            {description}
          </p>
        )}
      </div>

      {children}
    </div>
  );
}

function QuickStat({ label, value, accent }) {
  return (
    <div className="glass glass-md glass-interactive p-4 sm:p-5">
      <div
        className="mb-3 h-1 w-8 rounded-full"
        style={{
          backgroundColor: accent || BRAND.primary,
          boxShadow: `0 0 12px ${accent || BRAND.primary}80`,
        }}
      />

      <p className="text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
        {value}
      </p>

      <p className="mt-1 text-xs font-semibold text-[var(--restro-text)]">
        {label}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────
// MAIN DASHBOARD
// ─────────────────────────────────────────────

export default function DashboardPage() {
  const { t } = useTranslation();
  const { data, error, isLoading } = useDashboard();

  if (isLoading) {
    return <LoadingState t={t} />;
  }

  if (error || !data) {
    return <ErrorState t={t} />;
  }

  // Safe data extraction
  const {
    reservations = [],
    topSellingItems = [],
    ordersCount = 0,
    newCustomerCount = 0,
    repeatedCustomerCount = 0,
    currency: currencyCode,
    todayRevenue = {},
    yesterdayRevenue = {},
    yesterdayOrders = 0,
    yesterdayNewCustomers = 0,
    revenueTrend = [],
    salesByHour = [],
    ordersByType = [],
    paymentMix = [],
    lowStockAlerts = [],
    recentFeedback = [],
    cancelledOrders = 0,
  } = data;

  // Currency
  const currency = CURRENCIES.find((item) => item.cc === currencyCode);
  const currencySymbol = currency?.symbol || "€";

  const formatMoney = (value) => {
    const amount = safeNumber(value);

    try {
      if (currencyCode) {
        return new Intl.NumberFormat("es-ES", {
          style: "currency",
          currency: currencyCode,
          maximumFractionDigits: 2,
        }).format(amount);
      }
    } catch {
      // Fallback when the currency code is invalid.
    }

    return `${currencySymbol}${new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)}`;
  };

  // KPI calculations
  const revenueDelta = calcDelta(
    safeNumber(todayRevenue.total_revenue),
    safeNumber(yesterdayRevenue.total_revenue)
  );

  const ordersDelta = calcDelta(
    safeNumber(ordersCount),
    safeNumber(yesterdayOrders)
  );

  const aovDelta = calcDelta(
    safeNumber(todayRevenue.average_order_value),
    safeNumber(yesterdayRevenue.average_order_value)
  );

  const customersDelta = calcDelta(
    safeNumber(newCustomerCount),
    safeNumber(yesterdayNewCustomers)
  );

  // Date and greeting
  const now = new Date();
  const greeting = getGreeting(now.getHours(), t);

  const todayStr = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const formattedDate = todayStr.charAt(0).toUpperCase() + todayStr.slice(1);

  // ─────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────

  return (
    <Page>
      {/* glass-scope convierte en cristal las tarjetas bg-card de los widgets */}
      <main className="glass-scope mx-auto w-full max-w-[1800px] px-1 pb-10">

        {/* HEADER */}
        <header className="glass mb-8 flex flex-col gap-5 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="glass-chip mb-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--restro-green)]" />
              Mystra POS
            </span>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              {greeting}
              <span className="ml-2">👋</span>
            </h1>

            <p className="mt-2 text-sm text-[var(--restro-text)]">
              {formattedDate}
            </p>
          </div>

          <Link
            to="/dashboard/reports"
            className="glass-button group w-fit"
          >
            {t("dashboard.view_reports", { defaultValue: "Ver informes" })}

            <IconChevronRight
              size={16}
              stroke={iconStroke}
              className="transition-transform group-hover:translate-x-1"
            />
          </Link>
        </header>

        {/* KPI CARDS */}
        <section aria-label="Indicadores principales" className="mb-8">
          <SectionHeading
            title={t("dashboard.performance", {
              defaultValue: "Rendimiento de hoy",
            })}
            description={t("dashboard.performance_description", {
              defaultValue: "Los indicadores principales de tu negocio.",
            })}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KPICard
              label={t("dashboard.today_revenue", {
                defaultValue: "Ventas de hoy",
              })}
              value={safeNumber(todayRevenue.total_revenue)}
              delta={revenueDelta}
              icon={IconReceipt2}
              iconColor={BRAND.primary}
              isMoney
              currencySymbol={currencySymbol}
            />

            <KPICard
              label={t("dashboard.orders", { defaultValue: "Pedidos" })}
              value={safeNumber(ordersCount)}
              delta={ordersDelta}
              icon={IconShoppingCart}
              iconColor={BRAND.cyan}
              currencySymbol={currencySymbol}
            />

            <KPICard
              label={t("dashboard.average_order", {
                defaultValue: "Ticket medio",
              })}
              value={safeNumber(todayRevenue.average_order_value)}
              delta={aovDelta}
              icon={IconTicket}
              iconColor={BRAND.purple}
              isMoney
              currencySymbol={currencySymbol}
            />

            <KPICard
              label={t("dashboard.new_customers", {
                defaultValue: "Nuevos clientes",
              })}
              value={safeNumber(newCustomerCount)}
              delta={customersDelta}
              icon={IconUserPlus}
              iconColor={BRAND.orange}
              currencySymbol={currencySymbol}
            />
          </div>
        </section>

        {/* REVENUE TREND */}
        <section className="mb-8">
          <SectionHeading
            title={t("dashboard.revenue_evolution", {
              defaultValue: "Evolución de las ventas",
            })}
            description={t("dashboard.revenue_evolution_description", {
              defaultValue: "Consulta cómo evoluciona la facturación.",
            })}
          />

          <RevenueTrendChart
            data={revenueTrend}
            currencySymbol={currencySymbol}
          />
        </section>

        {/* PRODUCT PERFORMANCE */}
        <section className="mb-8">
          <SectionHeading
            title={t("dashboard.sales_analysis", {
              defaultValue: "Análisis de ventas",
            })}
            description={t("dashboard.sales_analysis_description", {
              defaultValue: "Qué vendes y cómo llegan los pedidos.",
            })}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <TopItemsList
              items={topSellingItems}
              currencySymbol={currencySymbol}
            />

            <DonutWidget
              title={t("dashboard.order_types", {
                defaultValue: "Pedidos por tipo",
              })}
              data={ordersByType}
              labelKey="order_type"
              valueKey="count"
              isMoney={false}
              currencySymbol={currencySymbol}
            />
          </div>
        </section>

        {/* PAYMENT AND HOURS */}
        <section className="mb-8">
          <SectionHeading
            title={t("dashboard.operations", {
              defaultValue: "Actividad del negocio",
            })}
            description={t("dashboard.operations_description", {
              defaultValue: "Pagos y franjas horarias con más actividad.",
            })}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <DonutWidget
              title={t("dashboard.payment_methods", {
                defaultValue: "Métodos de pago",
              })}
              data={paymentMix}
              labelKey="payment_type"
              valueKey="total"
              isMoney
              currencySymbol={currencySymbol}
            />

            <PeakHoursChart
              data={salesByHour}
              currencySymbol={currencySymbol}
            />
          </div>
        </section>

        {/* BUSINESS MANAGEMENT */}
        <section className="mb-8">
          <SectionHeading
            title={t("dashboard.business_management", {
              defaultValue: "Gestión del negocio",
            })}
            description={t("dashboard.business_management_description", {
              defaultValue: "Información importante para el día a día.",
            })}
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            <LowStockAlerts items={lowStockAlerts} />
            <FeedbackWidget feedbacks={recentFeedback} />
            <ReservationWidget reservations={reservations} />
          </div>
        </section>

        {/* ADDITIONAL METRICS */}
        <section>
          <SectionHeading
            title={t("dashboard.additional_metrics", {
              defaultValue: "Otros indicadores",
            })}
            description={t("dashboard.additional_metrics_description", {
              defaultValue: "Un resumen adicional de la actividad.",
            })}
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <QuickStat
              label={t("dashboard.repeat_customers", {
                defaultValue: "Clientes recurrentes",
              })}
              value={safeNumber(repeatedCustomerCount)}
              accent={BRAND.cyan}
            />

            <QuickStat
              label={t("dashboard.cancelled_orders", {
                defaultValue: "Pedidos cancelados",
              })}
              value={safeNumber(cancelledOrders)}
              accent={BRAND.danger}
            />

            <QuickStat
              label={t("dashboard.tax_collected", {
                defaultValue: "Impuestos recaudados",
              })}
              value={formatMoney(todayRevenue.tax_total)}
              accent={BRAND.purple}
            />

            <QuickStat
              label={t("dashboard.service_charges", {
                defaultValue: "Cargos de servicio",
              })}
              value={formatMoney(todayRevenue.service_charge_total)}
              accent={BRAND.orange}
            />
          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-10 flex flex-col items-center justify-between gap-2 px-1 pt-2 text-center sm:flex-row sm:text-left">
          <p className="text-xs font-semibold text-[var(--restro-text)]">
            Mystra POS
            <span className="mx-2 text-[var(--restro-green)]">·</span>
            {t("dashboard.footer_caption", {
              defaultValue: "Control total. Gestión inteligente.",
            })}
          </p>

          <p className="text-xs text-[var(--restro-text)]">
            {t("dashboard.footer_date", {
              defaultValue: "Datos correspondientes a hoy",
            })}
          </p>
        </footer>
      </main>
    </Page>
  );
}
