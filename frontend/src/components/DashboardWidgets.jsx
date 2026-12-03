import React, { useMemo } from "react";
import Chart from "react-apexcharts";
import {
  IconTrendingUp,
  IconTrendingDown,
  IconMinus,
  IconCarrot,
  IconAlertTriangle,
  IconStar,
  IconStarFilled,
  IconStarHalfFilled,
  IconClock,
  IconFriends,
  IconArmchair2,
  IconReceipt2,
} from "@tabler/icons-react";
import { iconStroke } from "../config/config";

// ─────────────────────────────────────────────────────────────
// MYSTRA POS · Dashboard widgets
// Design direction: premium, restrained, high-contrast.
// Black / white / neutral surfaces, with a discreet red accent.
// ─────────────────────────────────────────────────────────────

const THEME = {
  // MYSTRA brand accent — used sparingly for emphasis, not every data point.
  accent: "#D94343",
  // Semantic colours.
  positive: "#159A72",
  info: "#4386C6",
  warning: "#D69A32",
  violet: "#8873C7",
  teal: "#319C9A",
  muted: "#9299A5",
  // Neutral-first palette for charts.
  chart: ["#4386C6", "#159A72", "#D69A32", "#8873C7", "#319C9A", "#8792A2", "#C47777", "#A0A6B0"],
};

const LOCALE = "es-ES";

const safeNumber = (value) => {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
};

const safeArray = (value) => (Array.isArray(value) ? value : []);

const formatNumber = (value, options = {}) =>
  new Intl.NumberFormat(LOCALE, {
    maximumFractionDigits: 0,
    ...options,
  }).format(safeNumber(value));

const formatCurrency = (value, symbol = "€", compact = false) => {
  const number = safeNumber(value);
  if (compact && Math.abs(number) >= 10000) {
    const compactValue = new Intl.NumberFormat(LOCALE, {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(number);
    return symbol === "€" ? `${compactValue} ${symbol}` : `${symbol}${compactValue}`;
  }

  const formatted = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(number);

  return symbol === "€" ? `${formatted} ${symbol}` : `${symbol}${formatted}`;
};

// If the previous period is zero, a percentage change is mathematically
// undefined. Return null instead of displaying a misleading +100%.
function calcDelta(current, previous) {
  const now = safeNumber(current);
  const before = safeNumber(previous);
  if (before <= 0) return null;
  return ((now - before) / before) * 100;
}

const formatDate = (value, options = {}) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE, options).format(date);
};

const formatHour = (hour) => `${String(hour).padStart(2, "0")}:00`;

const cardClass =
  "h-full min-w-0 rounded-2xl border border-foreground/10 bg-background p-5 shadow-[0_8px_28px_rgba(0,0,0,0.035)] transition duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-[0_14px_36px_rgba(0,0,0,0.07)] sm:p-6";

function EmptyState({ icon: Icon = IconReceipt2, title, description }) {
  return (
    <div className="flex min-h-[190px] flex-col items-center justify-center px-4 py-8 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-foreground/10 bg-foreground/[0.045] text-foreground/60">
        <Icon size={21} stroke={iconStroke} />
      </div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description ? (
        <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-foreground/60">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function WidgetHeader({ title, subtitle, aside }) {
  return (
    <div className="mb-5 flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="truncate text-sm font-bold tracking-tight text-foreground">
          {title}
        </h3>
        {subtitle ? (
          <p className="mt-1 text-xs text-foreground/60">{subtitle}</p>
        ) : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </div>
  );
}

const chartBaseConfig = {
  chart: {
    toolbar: { show: false },
    zoom: { enabled: false },
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
    foreColor: THEME.muted,
    parentHeightOffset: 0,
    animations: { enabled: true, speed: 500, animateGradually: { enabled: true, delay: 50 } },
  },
  dataLabels: { enabled: false },
  grid: {
    borderColor: "rgba(148, 153, 163, 0.14)",
    strokeDashArray: 4,
    padding: { left: 4, right: 8, top: 0, bottom: 0 },
  },
  legend: { fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" },
  tooltip: {
    theme: "dark",
    style: { fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" },
  },
  noData: {
    text: "Sin datos disponibles",
    align: "center",
    verticalAlign: "middle",
    style: { color: THEME.muted, fontSize: "12px" },
  },
};

const axisLabelStyle = {
  colors: THEME.muted,
  fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
  fontSize: "10px",
  fontWeight: 500,
};

// ─────────────────────────────────────────────────────────────
// KPI CARD
// ─────────────────────────────────────────────────────────────

export function KPICard({
  label,
  value,
  delta,
  icon: Icon,
  iconColor = THEME.accent,
  isMoney = false,
  currencySymbol = "€",
}) {
  const numericValue = safeNumber(value);
  const deltaValue = delta === null || delta === undefined ? null : safeNumber(delta);
  const isPositive = deltaValue !== null && deltaValue > 0;
  const isNegative = deltaValue !== null && deltaValue < 0;
  const hasComparison = deltaValue !== null;

  const displayValue = isMoney
    ? formatCurrency(numericValue, currencySymbol, true)
    : formatNumber(numericValue);

  return (
    <article className="group relative h-full min-w-0 overflow-hidden rounded-2xl border border-foreground/10 bg-background p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#D94343]/35 hover:shadow-md sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
        style={{ backgroundColor: iconColor }}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-foreground/60">
            {label}
          </p>
          <p className="mt-3 break-words text-[clamp(1.65rem,2.4vw,2.15rem)] font-bold leading-none tracking-tight text-foreground tabular-nums">
            {displayValue}
          </p>

          <div className="mt-4 flex min-h-6 flex-wrap items-center gap-2">
            {hasComparison ? (
              <span
                className={[
                  "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold tabular-nums",
                  isPositive
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : isNegative
                    ? "bg-red-500/10 text-red-600 dark:text-red-400"
                    : "bg-foreground/[0.06] text-foreground/60",
                ].join(" ")}
              >
                {isPositive ? (
                  <IconTrendingUp size={12} />
                ) : isNegative ? (
                  <IconTrendingDown size={12} />
                ) : (
                  <IconMinus size={12} />
                )}
                {deltaValue > 0 ? "+" : ""}
                {deltaValue.toFixed(1)}%
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-foreground/[0.06] px-2 py-1 text-[10px] font-semibold text-foreground/60">
                {numericValue > 0 ? "Sin referencia" : "—"}
              </span>
            )}

            <span className="text-[10px] text-foreground/60">
              frente a ayer
            </span>
          </div>
        </div>

        {Icon ? (
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-foreground/10"
            style={{
              backgroundColor: `${iconColor}14`,
              color: iconColor,
            }}
          >
            <Icon size={21} stroke={iconStroke} />
          </div>
        ) : null}
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────
// REVENUE TREND
// ─────────────────────────────────────────────────────────────

export function RevenueTrendChart({ data, currencySymbol = "€" }) {
  const normalized = useMemo(
    () =>
      safeArray(data)
        .map((item) => ({
          date: item.date,
          timestamp: new Date(item.date).getTime(),
          revenue: safeNumber(item.revenue),
        }))
        .filter((item) => Number.isFinite(item.timestamp))
        .sort((a, b) => a.timestamp - b.timestamp),
    [data]
  );

  const categories = normalized.map((item) =>
    formatDate(item.date, { weekday: "short", day: "numeric" })
  );

  const series = [
    {
      name: "Ventas",
      data: normalized.map((item) => item.revenue),
    },
  ];

  const options = {
    ...chartBaseConfig,
    chart: {
      ...chartBaseConfig.chart,
      type: "area",
      height: 260,
    },
    colors: [THEME.positive],
    stroke: { curve: "smooth", width: 2.75, lineCap: "round" },
    fill: {
      type: "gradient",
      gradient: {
        shadeIntensity: 0.4,
        opacityFrom: 0.20,
        opacityTo: 0.015,
        stops: [0, 90, 100],
      },
    },
    markers: {
      size: 0,
      hover: { size: 5, sizeOffset: 2 },
      strokeWidth: 0,
    },
    xaxis: {
      categories,
      labels: { style: axisLabelStyle, trim: true, hideOverlappingLabels: true },
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        style: axisLabelStyle,
        formatter: (value) => formatCurrency(value, currencySymbol, true),
      },
    },
    tooltip: {
      ...chartBaseConfig.tooltip,
      x: { show: true },
      y: { formatter: (value) => formatCurrency(value, currencySymbol) },
      marker: { show: true },
    },
    grid: {
      ...chartBaseConfig.grid,
      yaxis: { lines: { show: true } },
      xaxis: { lines: { show: false } },
    },
  };

  return (
    <section className={cardClass}>
      <WidgetHeader
        title="Evolución de las ventas"
        subtitle="Facturación diaria de los últimos días"
        aside={
          <span className="rounded-full border border-foreground/10 bg-foreground/[0.045] px-2.5 py-1 text-[10px] font-semibold text-foreground/60">
            Últimos 7 días
          </span>
        }
      />

      {normalized.length === 0 ? (
        <EmptyState
          icon={IconReceipt2}
          title="Todavía no hay ventas"
          description="Cuando se registren ventas, aquí verás su evolución."
        />
      ) : (
        <Chart options={options} series={series} type="area" height={260} />
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// PEAK HOURS
// ─────────────────────────────────────────────────────────────

export function PeakHoursChart({ data, currencySymbol = "€" }) {
  const fullHours = useMemo(() => {
    const hourMap = new Map();
    safeArray(data).forEach((item) => {
      const hour = Number(item.hour);
      if (Number.isInteger(hour) && hour >= 0 && hour <= 23) {
        hourMap.set(hour, item);
      }
    });

    return Array.from({ length: 24 }, (_, hour) => {
      const item = hourMap.get(hour) || {};
      return {
        hour,
        label: formatHour(hour),
        revenue: safeNumber(item.revenue),
        orders: safeNumber(item.orders),
      };
    });
  }, [data]);

  const hasData = fullHours.some((item) => item.orders > 0 || item.revenue > 0);
  const peak = fullHours.reduce(
    (best, item) => (item.orders > best.orders ? item : best),
    { hour: 0, orders: 0, revenue: 0 }
  );

  const maxOrders = Math.max(...fullHours.map((item) => item.orders), 1);
  const barColors = fullHours.map((item) => {
    const ratio = item.orders / maxOrders;
    if (item.orders === 0) return "#A0A6B0";
    if (ratio >= 0.85) return THEME.accent;
    if (ratio >= 0.60) return THEME.warning;
    if (ratio >= 0.30) return THEME.teal;
    return THEME.info;
  });

  const series = [
    {
      name: "Pedidos",
      data: fullHours.map((item) => item.orders),
    },
  ];

  const options = {
    ...chartBaseConfig,
    chart: {
      ...chartBaseConfig.chart,
      type: "bar",
      height: 230,
    },
    colors: barColors,
    plotOptions: {
      bar: {
        borderRadius: 5,
        borderRadiusApplication: "end",
        columnWidth: "52%",
        distributed: true,
      },
    },
    states: {
      hover: { filter: { type: "lighten", value: 0.08 } },
      active: { filter: { type: "none" } },
    },
    xaxis: {
      categories: fullHours.map((item) => item.label),
      tickAmount: 8,
      labels: {
        ...axisLabelStyle,
        rotate: 0,
        hideOverlappingLabels: true,
        formatter: (value) => value,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      decimalsInFloat: 0,
      labels: { style: axisLabelStyle, formatter: (value) => formatNumber(value) },
    },
    tooltip: {
      ...chartBaseConfig.tooltip,
      x: { formatter: (value) => `Hora: ${value}` },
      y: {
        formatter: (value, { dataPointIndex }) => {
          const hour = fullHours[dataPointIndex];
          return `${formatNumber(value)} pedidos · ${formatCurrency(hour?.revenue, currencySymbol)}`;
        },
      },
    },
    grid: {
      ...chartBaseConfig.grid,
      yaxis: { lines: { show: true } },
      xaxis: { lines: { show: false } },
    },
  };

  return (
    <section className={cardClass}>
      <WidgetHeader
        title="Horas de mayor actividad"
        subtitle="Pedidos registrados a lo largo del día"
        aside={
          hasData && peak.orders > 0 ? (
            <span className="rounded-full bg-[#D94343]/10 px-2.5 py-1 text-[10px] font-bold text-[#D94343]">
              Pico · {formatHour(peak.hour)}
            </span>
          ) : null
        }
      />

      {!hasData ? (
        <EmptyState
          icon={IconClock}
          title="Sin actividad registrada"
          description="El gráfico aparecerá cuando se registren pedidos."
        />
      ) : (
        <Chart options={options} series={series} type="bar" height={230} />
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// DONUT WIDGET
// ─────────────────────────────────────────────────────────────

export function DonutWidget({
  title,
  data,
  labelKey,
  valueKey,
  valuePrefix,
  isMoney = false,
  currencySymbol = "€",
}) {
  const normalized = useMemo(
    () =>
      safeArray(data)
        .map((item) => ({
          label: String(item?.[labelKey] || "Otros"),
          value: Math.max(0, safeNumber(item?.[valueKey])),
        }))
        .filter((item) => item.value > 0),
    [data, labelKey, valueKey]
  );

  const labels = normalized.map((item) => item.label);
  const values = normalized.map((item) => item.value);
  const total = values.reduce((sum, value) => sum + value, 0);

  const displayValue = (value) =>
    isMoney
      ? formatCurrency(value, currencySymbol)
      : `${valuePrefix || ""}${formatNumber(value)}`;

  const getSegmentColor = (label, index) => {
    const normalizedLabel = String(label).toLowerCase();

    if (/efectivo|cash|metálico|metalico/.test(normalizedLabel)) return THEME.positive;
    if (/tarjeta|card|visa|mastercard/.test(normalizedLabel)) return THEME.info;
    if (/online|digital|bizum|transferencia/.test(normalizedLabel)) return THEME.violet;
    if (/domicilio|delivery|reparto/.test(normalizedLabel)) return THEME.violet;
    if (/recoger|take.?away|para llevar/.test(normalizedLabel)) return THEME.warning;
    if (/sala|mesa|local|dine.?in|comer aquí/.test(normalizedLabel)) return THEME.teal;

    return THEME.chart[index % THEME.chart.length];
  };

  const segmentColors = labels.map((label, index) => getSegmentColor(label, index));

  const options = {
    ...chartBaseConfig,
    chart: {
      ...chartBaseConfig.chart,
      type: "donut",
      height: 270,
    },
    labels,
    colors: segmentColors,
    stroke: { width: 3, colors: ["var(--background, #fff)"] },
    dataLabels: { enabled: false },
    legend: {
      position: "bottom",
      horizontalAlign: "center",
      fontSize: "11px",
      fontWeight: 500,
      labels: { colors: THEME.muted },
      markers: { width: 8, height: 8, radius: 3 },
      itemMargin: { horizontal: 9, vertical: 5 },
    },
    plotOptions: {
      pie: {
        expandOnClick: false,
        donut: {
          size: "73%",
          labels: {
            show: true,
            name: {
              show: true,
              fontSize: "11px",
              fontWeight: 500,
              color: THEME.muted,
              offsetY: 18,
            },
            value: {
              show: true,
              fontSize: "19px",
              fontWeight: 700,
              color: "var(--foreground, #171717)",
              offsetY: -10,
              formatter: (value) => displayValue(value),
            },
            total: {
              show: true,
              showAlways: true,
              label: "Total",
              fontSize: "11px",
              fontWeight: 500,
              color: THEME.muted,
              formatter: () => displayValue(total),
            },
          },
        },
      },
    },
    tooltip: {
      ...chartBaseConfig.tooltip,
      y: {
        formatter: (value) => {
          const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : "0,0";
          return `${displayValue(value)} · ${percentage}%`;
        },
      },
    },
  };

  return (
    <section className={cardClass}>
      <WidgetHeader title={title} subtitle="Distribución del total" />

      {normalized.length === 0 ? (
        <EmptyState
          icon={IconReceipt2}
          title="Sin datos para mostrar"
          description="La distribución aparecerá cuando haya actividad."
        />
      ) : (
        <Chart options={options} series={values} type="donut" height={270} />
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// TOP SELLING ITEMS
// ─────────────────────────────────────────────────────────────

export function TopItemsList({ items, currencySymbol = "€" }) {
  const normalized = useMemo(
    () =>
      safeArray(items)
        .map((item) => ({
          ...item,
          count: Math.max(0, safeNumber(item.orders_count)),
          price: safeNumber(item.price),
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    [items]
  );

  const maxCount = Math.max(...normalized.map((item) => item.count), 1);

  return (
    <section className={cardClass}>
      <WidgetHeader
        title="Productos más vendidos"
        subtitle="Los productos con más pedidos de hoy"
        aside={
          <span className="rounded-full border border-foreground/10 bg-foreground/[0.045] px-2.5 py-1 text-[10px] font-semibold text-foreground/60">
            Top 8
          </span>
        }
      />

      {normalized.length === 0 ? (
        <EmptyState
          icon={IconCarrot}
          title="Todavía no hay ventas"
          description="Los productos más vendidos aparecerán aquí."
        />
      ) : (
        <div className="space-y-4">
          {normalized.map((item, index) => {
            const percentage = (item.count / maxCount) * 100;

            return (
              <div key={item.id ?? item.title ?? index} className="group">
                <div className="mb-2 flex items-center gap-3">
                  <span
                    className={[
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums",
                      index === 0
                        ? "bg-[#D94343]/10 text-[#D94343]"
                        : "bg-foreground/[0.06] text-foreground/60",
                    ].join(" ")}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {item.title || "Producto sin nombre"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-foreground/60">
                      {formatCurrency(item.price, currencySymbol)} por unidad
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-foreground tabular-nums">
                      {formatNumber(item.count)}
                    </p>
                    <p className="text-[9px] text-foreground/60">pedidos</p>
                  </div>
                </div>

                <div
                  className="ml-10 h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]"
                  role="progressbar"
                  aria-label={`Volumen de ventas de ${item.title || "producto"}`}
                  aria-valuemin={0}
                  aria-valuemax={maxCount}
                  aria-valuenow={item.count}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-700 ease-out"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: index === 0 ? THEME.accent : index < 3 ? THEME.teal : "#8792A2",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// LOW STOCK ALERTS
// ─────────────────────────────────────────────────────────────

export function LowStockAlerts({ items }) {
  const normalized = safeArray(items).slice(0, 6);

  return (
    <section className={cardClass}>
      <WidgetHeader
        title="Alertas de inventario"
        subtitle="Productos que necesitan atención"
        aside={
          normalized.length > 0 ? (
            <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-amber-500/10 px-2 text-[11px] font-bold text-amber-600 dark:text-amber-400">
              {normalized.length}
            </span>
          ) : (
            <IconAlertTriangle size={18} className="text-foreground/60" />
          )
        }
      />

      {normalized.length === 0 ? (
        <div className="flex min-h-[190px] flex-col items-center justify-center px-4 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <IconTrendingUp size={22} stroke={iconStroke} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            Inventario al día
          </p>
          <p className="mt-1 text-xs text-foreground/60">
            No hay productos por debajo del mínimo.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {normalized.map((item, index) => {
            const quantity = safeNumber(item.quantity);
            const isOut = item.status === "out" || quantity <= 0;

            return (
              <div
                key={item.id ?? `${item.title}-${index}`}
                className={[
                  "flex items-center justify-between gap-3 rounded-xl border px-3 py-3",
                  isOut
                    ? "border-red-500/20 bg-red-500/[0.045]"
                    : "border-amber-500/20 bg-amber-500/[0.045]",
                ].join(" ")}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={[
                      "h-2 w-2 shrink-0 rounded-full",
                      isOut ? "bg-red-500" : "bg-amber-500",
                    ].join(" ")}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {item.title || "Producto sin nombre"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-foreground/60">
                      {isOut ? "Sin existencias" : "Por debajo del mínimo"}
                    </p>
                  </div>
                </div>

                <span
                  className={[
                    "shrink-0 text-xs font-bold tabular-nums",
                    isOut
                      ? "text-red-600 dark:text-red-400"
                      : "text-amber-600 dark:text-amber-400",
                  ].join(" ")}
                >
                  {formatNumber(quantity, { maximumFractionDigits: 2 })}{" "}
                  {item.unit || ""}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// CUSTOMER FEEDBACK
// ─────────────────────────────────────────────────────────────

function StarRating({ rating, size = 13 }) {
  const value = Math.min(5, Math.max(0, safeNumber(rating)));

  return (
    <div
      className="flex shrink-0 items-center gap-0.5"
      aria-label={`${value.toFixed(1)} de 5 estrellas`}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const star = index + 1;

        if (star <= Math.floor(value)) {
          return (
            <IconStarFilled
              key={star}
              size={size}
              className="text-amber-400"
            />
          );
        }

        if (star - 0.5 <= value) {
          return (
            <IconStarHalfFilled
              key={star}
              size={size}
              className="text-amber-400"
            />
          );
        }

        return (
          <IconStar
            key={star}
            size={size}
            className="text-foreground/30"
            stroke={iconStroke}
          />
        );
      })}
    </div>
  );
}

export function FeedbackWidget({ feedbacks }) {
  const normalized = safeArray(feedbacks).slice(0, 4);

  return (
    <section className={cardClass}>
      <WidgetHeader
        title="Opiniones recientes"
        subtitle="La experiencia de tus clientes"
        aside={<IconStar size={18} className="text-foreground/60" />}
      />

      {normalized.length === 0 ? (
        <EmptyState
          icon={IconStar}
          title="Aún no hay opiniones"
          description="Las valoraciones de tus clientes aparecerán aquí."
        />
      ) : (
        <div className="space-y-3">
          {normalized.map((feedback, index) => (
            <article
              key={feedback.id ?? index}
              className="rounded-xl border border-foreground/10 bg-foreground/[0.035] p-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">
                    {feedback.customer_name || "Cliente"}
                  </p>
                  {feedback.created_at ? (
                    <p className="mt-1 text-[10px] text-foreground/60">
                      {formatDate(feedback.created_at, {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  ) : null}
                </div>

                <StarRating rating={feedback.average_rating} />
              </div>

              {feedback.remarks ? (
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-foreground/60">
                  “{feedback.remarks}”
                </p>
              ) : (
                <p className="mt-2 text-[10px] italic text-foreground/60">
                  Sin comentario escrito.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// RESERVATIONS
// ─────────────────────────────────────────────────────────────

export function ReservationWidget({ reservations }) {
  const normalized = useMemo(
    () =>
      safeArray(reservations)
        .map((reservation) => ({
          ...reservation,
          timestamp: new Date(reservation.date).getTime(),
        }))
        .filter((reservation) => Number.isFinite(reservation.timestamp))
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(0, 5),
    [reservations]
  );

  return (
    <section className={cardClass}>
      <WidgetHeader
        title="Reservas de hoy"
        subtitle="Próximas mesas previstas"
        aside={<IconArmchair2 size={18} className="text-foreground/60" />}
      />

      {normalized.length === 0 ? (
        <EmptyState
          icon={IconArmchair2}
          title="No hay reservas previstas"
          description="Cuando recibas reservas, podrás consultarlas aquí."
        />
      ) : (
        <div className="space-y-2.5">
          {normalized.map((reservation, index) => (
            <article
              key={reservation.id ?? index}
              className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/[0.035] px-3 py-3"
            >
              <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-[#4386C6]/10 text-[#4386C6]">
                <IconClock size={17} stroke={iconStroke} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">
                  {reservation.customer_name ||
                    (reservation.customer_id
                      ? `Cliente #${reservation.customer_id}`
                      : "Reserva sin nombre")}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-foreground/60">
                  <span className="font-semibold text-foreground">
                    {formatDate(reservation.timestamp, {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </span>

                  {reservation.people_count != null ? (
                    <span className="inline-flex items-center gap-1">
                      <IconFriends size={12} />
                      {formatNumber(reservation.people_count)}
                    </span>
                  ) : null}

                  {reservation.table_title ? (
                    <span className="inline-flex items-center gap-1">
                      <IconArmchair2 size={12} />
                      {reservation.table_title}
                    </span>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// PUBLIC HELPERS — consumed by DashboardPage
// ─────────────────────────────────────────────────────────────

export { calcDelta, formatCurrency, formatNumber };
