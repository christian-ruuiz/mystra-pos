
import React from "react";
import Page from "../../components/Page";
import { Link } from "react-router-dom";
import {
  IconArrowUpRight,
  IconInfoCircle,
  IconBuildingStore,
  IconCreditCard,
  IconChartLine,
  IconShoppingBag,
  IconActivity,
} from "@tabler/icons-react";

import { appVersion, subscriptionAmount } from "../../config/config";
import { useSuperAdminDashboard } from "../../controllers/superadmin.controller";
import { useTranslation } from "react-i18next";

const formatCompact = (value) =>
  Number(value || 0).toLocaleString("es-ES", {
    notation: "compact",
    maximumFractionDigits: 1,
  });

const formatCurrency = (value) =>
  new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(value || 0));

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
  accent = false,
  tooltip,
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111]/80 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-white/[0.16] hover:bg-[#151515]">
      {accent && (
        <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-[#a51f2b]/[0.08] blur-3xl" />
      )}

      <div className="relative flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.17em] text-white/40">
              {label}
            </p>

            {tooltip && (
              <div className="tooltip tooltip-top" data-tip={tooltip}>
                <IconInfoCircle
                  size={15}
                  className="text-white/30"
                />
              </div>
            )}
          </div>

          <p
            className={`mt-5 text-3xl font-semibold tracking-[-0.055em] sm:text-4xl ${
              accent ? "text-white" : "text-white/90"
            }`}
          >
            {value}
          </p>

          {description && (
            <p className="mt-2 text-xs text-white/35">
              {description}
            </p>
          )}
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
            accent
              ? "border-[#a51f2b]/20 bg-[#a51f2b]/[0.09] text-[#c45b64]"
              : "border-white/[0.07] bg-white/[0.035] text-white/50"
          }`}
        >
          <Icon size={20} stroke={1.5} />
        </div>
      </div>
    </div>
  );
}

export default function SuperAdminDashboardPage() {
  const { t } = useTranslation();
  const { data, error, isLoading } = useSuperAdminDashboard();

  if (isLoading) {
    return (
      <Page className="min-h-full bg-[#080808] px-5 py-8 text-white">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-8 w-64 rounded-lg bg-white/[0.07]" />

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-40 rounded-2xl border border-white/[0.06] bg-white/[0.025]"
              />
            ))}
          </div>
        </div>
      </Page>
    );
  }

  if (error || !data) {
    console.error(error);

    return (
      <Page className="min-h-full bg-[#080808] px-5 py-10 text-white">
        <div className="mx-auto max-w-7xl rounded-2xl border border-red-500/20 bg-red-500/[0.04] p-8">
          <p className="text-sm font-medium text-red-300">
            {t("superadmin_dashboard.error_loading")}
          </p>
        </div>
      </Page>
    );
  }

  const {
    activeTenants = 0,
    ordersProcessedToday = 0,
    salesVolumeToday = 0,
    mrr = 0,
    arr = 0,
  } = data;

  const mrrValue = Number(mrr || 0) * subscriptionAmount;
  const arrValue = Number(arr || 0) * subscriptionAmount * 12;

  return (
    <Page className="min-h-full overflow-x-hidden bg-[#080808] px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px]">

        {/* CABECERA */}
        <header className="mb-9 flex flex-col justify-between gap-5 border-b border-white/[0.07] pb-7 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a51f2b]" />

              <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-white/40">
                MYSTRA / CENTRO DE CONTROL
              </span>
            </div>

            <h1 className="text-3xl font-semibold tracking-[-0.06em] sm:text-4xl">
              {t("superadmin_dashboard.title")}
              <span className="text-[#a51f2b]">.</span>
            </h1>

            <p className="mt-2 text-sm text-white/40">
              Resumen general de tu ecosistema empresarial.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />

            <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-white/55">
              Sistema operativo
            </span>
          </div>
        </header>

        {/* TÍTULO DE SECCIÓN */}
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-white/85">
              Resumen del negocio
            </h2>

            <p className="mt-1 text-xs text-white/35">
              Indicadores clave de rendimiento
            </p>
          </div>

          <span className="text-[10px] uppercase tracking-[0.18em] text-white/25">
            Métricas actuales
          </span>
        </div>

        {/* MÉTRICAS PRINCIPALES */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

          <MetricCard
            label={t("superadmin_dashboard.active_tenants")}
            value={formatCompact(activeTenants)}
            description="Negocios activos en la plataforma"
            icon={IconBuildingStore}
            accent
          />

          <MetricCard
            label={t("superadmin_dashboard.mrr")}
            value={formatCurrency(mrrValue)}
            description="Ingresos recurrentes mensuales"
            icon={IconCreditCard}
          />

          <MetricCard
            label={t("superadmin_dashboard.arr")}
            value={formatCurrency(arrValue)}
            description="Ingresos recurrentes anuales"
            icon={IconChartLine}
          />

          <MetricCard
            label={t("superadmin_dashboard.store_sales")}
            value={formatCurrency(salesVolumeToday)}
            description="Volumen total de ventas de hoy"
            icon={IconShoppingBag}
            tooltip={t("superadmin_dashboard.store_sales_info")}
          />

          <MetricCard
            label={t("superadmin_dashboard.orders_processed")}
            value={formatCompact(ordersProcessedToday)}
            description="Pedidos procesados durante el día"
            icon={IconActivity}
          />

          {/* ACCESO A INFORMES */}
          <Link
            to="/superadmin/dashboard/reports"
            className="group relative flex min-h-[155px] flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111]/80 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#a51f2b]/40 hover:bg-[#151515]"
          >
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#a51f2b]/[0.07] blur-3xl transition group-hover:bg-[#a51f2b]/[0.14]" />

            <div className="relative flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.17em] text-white/40">
                Analítica
              </span>

              <IconChartLine
                size={20}
                className="text-white/40 transition group-hover:text-[#c45b64]"
              />
            </div>

            <div className="relative flex items-end justify-between">
              <div>
                <p className="text-lg font-semibold tracking-tight">
                  {t("superadmin_dashboard.view_more")}
                </p>

                <p className="mt-1 text-xs text-white/35">
                  Consulta los informes del negocio
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] transition group-hover:border-[#a51f2b]/40 group-hover:bg-[#a51f2b]/10">
                <IconArrowUpRight
                  size={19}
                  className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </div>
            </div>
          </Link>
        </section>

        {/* PIE DE PÁGINA */}
        <footer className="mt-12 flex flex-col justify-between gap-4 border-t border-white/[0.07] py-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.035]">
              <span className="text-sm font-black tracking-tighter">
                M
              </span>
            </div>

            <div>
              <p className="text-xs font-bold tracking-[0.2em]">
                MYSTRA
              </p>

              <p className="mt-1 text-[9px] uppercase tracking-[0.15em] text-white/30">
                Sistema de gestión
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[10px] text-white/30">
            <span>Versión {appVersion}</span>
            <span className="h-1 w-1 rounded-full bg-white/20" />
            <span>© {new Date().getFullYear()} MYSTRA</span>
          </div>
        </footer>

      </div>
    </Page>
  );
}
