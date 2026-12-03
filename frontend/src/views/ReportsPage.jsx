import React, { useMemo, useState } from "react";
import toast from "react-hot-toast";
import Page from "../components/Page";
import {
  IconArrowLeft,
  IconChevronRight,
  IconDownload,
  IconFileSpreadsheet,
  IconLoader2,
  IconSearch,
  IconCalendar,
  IconChartBar,
  IconX,
} from "@tabler/icons-react";
import { useNavigate, useParams } from "react-router-dom";
import { iconStroke } from "../config/config";
import { CURRENCIES } from "../config/currencies.config";
import { REPORT_CATALOG, REPORT_CATEGORIES } from "../config/reportCatalog";
import { useReport } from "../controllers/reports.controller";
import {
  exportReportToExcel,
  exportReportToPdf,
  formatReportValue,
} from "../utils/reportExports.jsx";
import { getReportPageComponent } from "./reports/reportPageRegistry.jsx";

const DATE_FILTERS = [
  { key: "today", label: "Hoy" },
  { key: "yesterday", label: "Ayer" },
  { key: "last_7days", label: "Últimos 7 días" },
  { key: "this_month", label: "Este mes" },
  { key: "last_month", label: "Mes anterior" },
  { key: "custom", label: "Personalizado" },
];

const READY_REPORTS = new Set([
  "sales-summary", "gross-sales", "net-sales", "sales-by-hour", "sales-by-day",
  "sales-by-month", "sales-by-order-type", "sales-by-table", "invoice-detail",
  "voids-cancellations", "average-order-value", "payment-summary", "cash-report",
  "card-report", "unpaid-orders", "payment-type-mix", "top-selling-items",
  "low-selling-items", "item-sales", "category-sales", "variant-sales",
  "addon-sales", "menu-price-audit", "customer-summary", "new-customers",
  "returning-customers", "top-customers", "customer-birthdays", "member-customers",
  "order-status", "kitchen-performance", "token-report", "qr-order-report",
  "table-turnover", "staff-created-orders", "inventory-summary", "low-stock",
  "stock-movements", "wastage", "recipe-usage", "stock-reorder", "tax-summary",
  "tax-by-item", "service-charge", "daily-close", "invoice-register",
  "reservation-summary", "upcoming-reservations", "reservation-no-show",
  "feedback-summary", "negative-feedback", "recommendation-score",
]);

const CATEGORY_ES = {
  All: "Todos los informes",
  Sales: "Ventas",
  Payments: "Pagos",
  Menu: "Carta y productos",
  Customers: "Clientes",
  Operations: "Operativa",
  Inventory: "Inventario",
  Accounting: "Contabilidad",
  Reservations: "Reservas",
  Feedback: "Opiniones",
  "Sales Reports": "Ventas",
  "Payment Reports": "Pagos",
  "Menu Reports": "Carta y productos",
  "Customer Reports": "Clientes",
  "Operational Reports": "Operativa",
  "Inventory Reports": "Inventario",
  "Accounting Reports": "Contabilidad",
  "Reservation Reports": "Reservas",
  "Feedback Reports": "Opiniones",
};

// Traducciones ligadas al ID: no dependen del idioma original del catálogo.
const REPORT_ES = {
  "sales-summary": ["Resumen de ventas", "Visión general de ingresos, ventas y rendimiento del periodo."],
  "gross-sales": ["Ventas brutas", "Importe total de las ventas antes de descuentos y ajustes."],
  "net-sales": ["Ventas netas", "Ingresos después de descuentos, devoluciones y ajustes aplicables."],
  "sales-by-hour": ["Ventas por hora", "Distribución de las ventas a lo largo del día."],
  "sales-by-day": ["Ventas por día", "Comparativa del rendimiento diario dentro del periodo."],
  "sales-by-month": ["Ventas por mes", "Evolución mensual de las ventas."],
  "sales-by-order-type": ["Ventas por tipo de pedido", "Desglose de ventas según el tipo de servicio."],
  "sales-by-table": ["Ventas por mesa", "Rendimiento de ventas de cada mesa."],
  "invoice-detail": ["Detalle de facturas", "Listado detallado de las facturas emitidas."],
  "voids-cancellations": ["Anulaciones y cancelaciones", "Control de pedidos anulados y cancelados."],
  "average-order-value": ["Ticket medio", "Valor medio de cada pedido durante el periodo."],
  "payment-summary": ["Resumen de pagos", "Visión general de los cobros recibidos."],
  "cash-report": ["Informe de efectivo", "Detalle de los cobros y movimientos en efectivo."],
  "card-report": ["Informe de pagos con tarjeta", "Detalle de las operaciones cobradas con tarjeta."],
  "unpaid-orders": ["Pedidos pendientes de cobro", "Pedidos que todavía no constan como pagados."],
  "payment-type-mix": ["Distribución por método de pago", "Peso de cada método de pago sobre el total."],
  "top-selling-items": ["Productos más vendidos", "Ranking de los productos con mayor volumen de ventas."],
  "low-selling-items": ["Productos menos vendidos", "Productos con menor rotación durante el periodo."],
  "item-sales": ["Ventas por producto", "Unidades e ingresos generados por cada producto."],
  "category-sales": ["Ventas por categoría", "Comparativa de resultados entre categorías de la carta."],
  "variant-sales": ["Ventas por variantes", "Rendimiento de tamaños, formatos y variantes."],
  "addon-sales": ["Ventas de extras", "Análisis de los complementos añadidos a los pedidos."],
  "menu-price-audit": ["Revisión de precios de carta", "Consulta y revisión de los precios configurados."],
  "customer-summary": ["Resumen de clientes", "Indicadores generales de actividad y recurrencia de clientes."],
  "new-customers": ["Nuevos clientes", "Clientes que han realizado su primera compra en el periodo."],
  "returning-customers": ["Clientes recurrentes", "Actividad de los clientes que vuelven a comprar."],
  "top-customers": ["Mejores clientes", "Clientes con mayor volumen de compras."],
  "customer-birthdays": ["Cumpleaños de clientes", "Próximos cumpleaños registrados en la base de clientes."],
  "member-customers": ["Clientes miembros", "Actividad de los clientes pertenecientes al programa de fidelización."],
  "order-status": ["Estado de los pedidos", "Distribución de pedidos según su estado actual."],
  "kitchen-performance": ["Rendimiento de cocina", "Tiempos y carga de trabajo del servicio de cocina."],
  "token-report": ["Informe de turnos", "Seguimiento de los turnos y avisos asociados a los pedidos."],
  "qr-order-report": ["Pedidos por código QR", "Actividad y resultados de los pedidos realizados mediante QR."],
  "table-turnover": ["Rotación de mesas", "Frecuencia de ocupación y liberación de las mesas."],
  "staff-created-orders": ["Pedidos por empleado", "Pedidos registrados por cada miembro del equipo."],
  "inventory-summary": ["Resumen de inventario", "Estado general de las existencias y su valoración."],
  "low-stock": ["Stock bajo", "Productos y materias primas por debajo del nivel establecido."],
  "stock-movements": ["Movimientos de inventario", "Entradas, salidas y ajustes de existencias."],
  "wastage": ["Mermas", "Registro y análisis de pérdidas de producto."],
  "recipe-usage": ["Consumo por receta", "Consumo estimado de ingredientes según las recetas."],
  "stock-reorder": ["Reposición de stock", "Productos que necesitan reposición y cantidades recomendadas."],
  "tax-summary": ["Resumen de impuestos", "Desglose de impuestos aplicados durante el periodo."],
  "tax-by-item": ["Impuestos por producto", "Detalle fiscal de los productos vendidos."],
  "service-charge": ["Cargo por servicio", "Resumen de los cargos de servicio aplicados."],
  "daily-close": ["Cierre diario", "Resumen de caja y actividad al cierre de cada jornada."],
  "invoice-register": ["Registro de facturas", "Registro de facturas emitidas durante el periodo."],
  "reservation-summary": ["Resumen de reservas", "Visión general de las reservas del establecimiento."],
  "upcoming-reservations": ["Próximas reservas", "Reservas previstas para las próximas fechas."],
  "reservation-no-show": ["Reservas no presentadas", "Seguimiento de reservas cuyos clientes no acudieron."],
  "feedback-summary": ["Resumen de opiniones", "Valoraciones y comentarios recibidos de los clientes."],
  "negative-feedback": ["Opiniones negativas", "Comentarios y valoraciones que requieren atención."],
  "recommendation-score": ["Índice de recomendación", "Indicador de la predisposición de los clientes a recomendar el negocio."],
};

const LABEL_ES = {
  "Today": "Hoy", "Yesterday": "Ayer", "Last 7 Days": "Últimos 7 días",
  "This Month": "Este mes", "Last Month": "Mes anterior", "Custom Range": "Personalizado",
  "Date": "Fecha", "Time": "Hora", "Amount": "Importe", "Total": "Total",
  "Sales": "Ventas", "Gross Sales": "Ventas brutas", "Net Sales": "Ventas netas",
  "Orders": "Pedidos", "Order": "Pedido", "Items": "Productos", "Item": "Producto",
  "Product": "Producto", "Category": "Categoría", "Quantity": "Cantidad",
  "Price": "Precio", "Average": "Media", "Average Order Value": "Ticket medio",
  "Payment Method": "Método de pago", "Payment Type": "Método de pago",
  "Status": "Estado", "Customer": "Cliente", "Customers": "Clientes",
  "Table": "Mesa", "Staff": "Empleado", "Employee": "Empleado",
  "Tax": "Impuesto", "Discount": "Descuento", "Refund": "Devolución",
  "Cash": "Efectivo", "Card": "Tarjeta", "Reservations": "Reservas",
  "Rating": "Valoración", "Feedback": "Opinión", "Count": "N.º",
  "Name": "Nombre", "Description": "Descripción", "Subtotal": "Subtotal",
  "Service Charge": "Cargo por servicio", "No data available": "No hay datos disponibles",
};

const translateLabel = (value) => {
  if (typeof value !== "string") return value;
  return LABEL_ES[value.trim()] || value;
};

const getReportTitle = (report) => REPORT_ES[report.id]?.[0] || translateLabel(report.title);
const getReportDescription = (report) => REPORT_ES[report.id]?.[1] || translateLabel(report.description);
const getCategoryTitle = (category) => CATEGORY_ES[category] || category;

const getDefaultDate = (offsetDays = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

function getCurrencySymbol(currencyCode) {
  return CURRENCIES.find((currency) => currency.cc === currencyCode)?.symbol || "";
}

const surface = "border border-[#29292D] bg-[#111113]";
const muted = "text-[#92929B]";
const primary = "text-[#F4F4F5]";
const accent = "text-[#E05252]";

function ReportStatus({ status }) {
  const ready = status === "ready";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${ready ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400" : "border-[#38383E] bg-[#202024] text-[#A1A1AA]"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ready ? "bg-emerald-400" : "bg-[#71717A]"}`} />
      {ready ? "Disponible" : "En preparación"}
    </span>
  );
}

function ReportCard({ report, onOpen }) {
  const Icon = report.icon;
  const ready = report.status === "ready";

  return (
    <button
      type="button"
      onClick={() => onOpen(report)}
      className="group relative flex min-h-[184px] w-full flex-col overflow-hidden rounded-[22px] border border-white/[0.085] bg-white/[0.035] p-5 text-left shadow-[0_8px_30px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.055)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-white/[0.16] hover:bg-white/[0.06] hover:shadow-[0_18px_45px_rgba(0,0,0,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05252]/70"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-36 w-36 rounded-full bg-white/[0.035] blur-3xl transition group-hover:bg-[#E05252]/[0.09]" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.18] to-transparent" />

      <div className="relative flex w-full items-start justify-between gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.10] bg-white/[0.055] text-[#D1D1D8] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-300 group-hover:border-[#E05252]/25 group-hover:bg-[#E05252]/[0.10] group-hover:text-[#F18A8A]">
          <Icon size={20} stroke={iconStroke} />
        </span>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-semibold tracking-wide ${
          ready
            ? "border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300"
            : "border-white/[0.10] bg-white/[0.045] text-white/40"
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full ${ready ? "bg-emerald-400" : "bg-white/25"}`} />
          {ready ? "Disponible" : "En preparación"}
        </span>
      </div>

      <div className="relative mt-5 flex-1">
        <h3 className="text-[15px] font-semibold tracking-tight text-white transition group-hover:text-[#FFEAEA]">{getReportTitle(report)}</h3>
        <p className="mt-2 line-clamp-2 text-[12px] leading-[1.65] text-white/45">{getReportDescription(report)}</p>
      </div>

      <div className="relative mt-5 flex w-full items-center justify-between border-t border-white/[0.075] pt-3.5">
        <span className="text-[10px] font-medium uppercase tracking-[0.13em] text-white/30">{getCategoryTitle(report.category)}</span>
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white/50 transition group-hover:text-[#F08080]">
          {ready ? "Ver informe" : "Ver detalles"}
          <IconChevronRight size={14} stroke={1.8} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function ReportsIndex() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const normalizedQuery = query.trim().toLocaleLowerCase("es");

  const filteredReports = useMemo(() => REPORT_CATALOG.filter((report) => {
    if (category !== "All" && report.category !== category) return false;
    if (!normalizedQuery) return true;
    const translated = `${getReportTitle(report)} ${getReportDescription(report)} ${getCategoryTitle(report.category)}`;
    const searchable = [
      report.title,
      report.category,
      report.description,
      report.priority,
      ...(report.keywords || []),
      translated,
    ].filter(Boolean).join(" ").toLocaleLowerCase("es");
    return searchable.includes(normalizedQuery);
  }), [category, normalizedQuery]);

  const groupedReports = useMemo(() => {
    if (category !== "All") {
      const selectedCategory = REPORT_CATEGORIES.find((name) => name === category);
      return selectedCategory
        ? [{ category: selectedCategory, reports: filteredReports }]
        : [];
    }

    return REPORT_CATEGORIES.map((categoryName) => ({
      category: categoryName,
      reports: filteredReports.filter((report) => report.category === categoryName),
    })).filter((group) => group.reports.length > 0);
  }, [category, filteredReports]);

  const readyReports = REPORT_CATALOG.filter((report) => report.status === "ready").length;
  const plannedReports = REPORT_CATALOG.length - readyReports;

  return (
    <Page className="relative isolate min-h-[calc(100vh-8rem)] overflow-hidden bg-[#09090B] px-4 py-8 text-[#F4F4F5] sm:px-6 lg:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute -left-44 top-0 -z-10 h-[520px] w-[520px] rounded-full bg-[#A72E38]/[0.09] blur-[130px]" />
      <div aria-hidden="true" className="pointer-events-none absolute right-0 top-36 -z-10 h-[460px] w-[460px] rounded-full bg-[#7777A8]/[0.065] blur-[140px]" />

      <div className="mx-auto max-w-[1480px]">
        {/* Page heading */}
        <header className="mb-8 flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[#E87979]">
              MYSTRA <span className="text-white/20">/</span> ANALÍTICA
              <span className="h-px w-7 bg-[#E05252]/60" />
            </p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em] text-white sm:text-[38px]">Informes<span className="text-[#E05252]">.</span></h1>
            <p className="mt-3 max-w-xl text-[13px] leading-6 text-white/45 sm:text-sm">
              Explora el rendimiento de tu negocio. Encuentra los datos que necesitas y conviértelos en mejores decisiones.
            </p>
          </div>

          {/* Compact overview metrics */}
          <div className="grid grid-cols-3 gap-2 sm:min-w-[390px]">
            {[
              { value: REPORT_CATALOG.length, label: "Informes totales" },
              { value: readyReports, label: "Disponibles", active: true },
              { value: plannedReports, label: "En preparación" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/[0.09] bg-white/[0.035] px-3 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.055)] backdrop-blur-xl sm:px-4">
                <p className={`text-xl font-semibold tracking-tight tabular-nums sm:text-2xl ${item.active ? "text-white" : "text-white/80"}`}>{item.value}</p>
                <p className="mt-1 text-[9px] font-medium leading-4 text-white/35 sm:text-[10px]">{item.label}</p>
              </div>
            ))}
          </div>
        </header>

        {/* Search and category controls */}
        <section className="mb-8 rounded-[24px] border border-white/[0.09] bg-white/[0.035] p-3 shadow-[0_16px_50px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.07)] backdrop-blur-2xl sm:p-4">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-white">Encuentra un informe</h2>
                <p className="mt-1 text-[11px] text-white/35">Busca por nombre o filtra por área de negocio.</p>
              </div>
              <div className="relative w-full sm:max-w-[360px]">
                <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" size={17} stroke={iconStroke} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Buscar informes"
                  className="h-11 w-full rounded-xl border border-white/[0.10] bg-black/20 pl-10 pr-10 text-sm text-white outline-none placeholder:text-white/30 transition focus:border-[#E05252]/50 focus:bg-black/30 focus:ring-2 focus:ring-[#E05252]/10"
                  placeholder="Ej. ventas, clientes, inventario..."
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} aria-label="Borrar búsqueda" className="absolute right-3 top-1/2 -translate-y-1/2 text-white/35 transition hover:text-white">
                    <IconX size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="h-px bg-white/[0.07]" />

            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">Filtrar por categoría</p>
                <p className="text-[10px] tabular-nums text-white/35">{filteredReports.length} {filteredReports.length === 1 ? "informe" : "informes"}</p>
              </div>
              <nav aria-label="Filtrar informes por categoría" className="custom-scroll-wrapper flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCategory("All")}
                  aria-pressed={category === "All"}
                  className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[11px] font-medium transition-all duration-200 ${
                    category === "All"
                      ? "border-white/[0.18] bg-white/[0.13] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_3px_12px_rgba(0,0,0,0.12)]"
                      : "border-white/[0.08] bg-white/[0.025] text-white/45 hover:border-white/[0.15] hover:bg-white/[0.07] hover:text-white/80"
                  }`}
                >
                  Todas las áreas
                  <span className={`text-[9px] tabular-nums ${category === "All" ? "text-white/55" : "text-white/25"}`}>{REPORT_CATALOG.length}</span>
                </button>

                {REPORT_CATEGORIES.map((name) => {
                  const selected = category === name;
                  const count = REPORT_CATALOG.filter((item) => item.category === name).length;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setCategory(name)}
                      aria-pressed={selected}
                      className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[11px] font-medium transition-all duration-200 ${
                        selected
                          ? "border-[#E05252]/35 bg-[#E05252]/[0.13] text-[#F18A8A] shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
                          : "border-white/[0.08] bg-white/[0.025] text-white/45 hover:border-white/[0.15] hover:bg-white/[0.07] hover:text-white/80"
                      }`}
                    >
                      {getCategoryTitle(name)}
                      <span className={`text-[9px] tabular-nums ${selected ? "text-[#F18A8A]/65" : "text-white/25"}`}>{count}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </section>

        {/* Report collection */}
        <main className="space-y-9">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#E87979]">Biblioteca</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
                {category === "All" ? "Todos los informes" : getCategoryTitle(category)}
              </h2>
            </div>
            {query && (
              <button type="button" onClick={() => setQuery("")} className="text-[11px] font-medium text-white/40 transition hover:text-white">
                Borrar búsqueda
              </button>
            )}
          </div>

          {groupedReports.length > 0 ? (
            groupedReports.map((group) => (
              <section key={group.category}>
                {category === "All" && (
                  <div className="mb-4 flex items-center gap-3">
                    <h3 className="text-[10px] font-semibold uppercase tracking-[0.19em] text-white/50">{getCategoryTitle(group.category)}</h3>
                    <span className="h-px flex-1 bg-white/[0.075]" />
                    <span className="text-[10px] tabular-nums text-white/25">{group.reports.length}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {group.reports.map((report) => (
                    <ReportCard key={report.id} report={report} onOpen={(item) => navigate(`/dashboard/reports/${item.id}`)} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-[24px] border border-dashed border-white/[0.12] bg-white/[0.025] px-6 text-center backdrop-blur-xl">
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.05] text-white/40"><IconSearch size={22} /></span>
              <h3 className="font-semibold text-white">No hay informes que coincidan</h3>
              <p className="mt-1 max-w-sm text-sm leading-6 text-white/40">Prueba con otra búsqueda o selecciona una categoría diferente.</p>
              <button type="button" onClick={() => { setQuery(""); setCategory("All"); }} className="mt-4 rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-semibold text-white/65 transition hover:border-[#E05252]/40 hover:bg-white/[0.08] hover:text-white">
                Restablecer filtros
              </button>
            </div>
          )}
        </main>
      </div>
    </Page>
  );
}

function SummaryGrid({ summary, currency }) {
  if (!summary?.length) return null;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {summary.map((item) => (
        <div key={item.label} className={`rounded-2xl ${surface} p-5`}>
          <p className={`text-xs font-medium ${muted}`}>{translateLabel(item.label)}</p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-white">{formatReportValue(item.value, item.type, currency)}</p>
        </div>
      ))}
    </div>
  );
}

function DataTable({ table, currency }) {
  return (
    <div className={`overflow-hidden rounded-2xl ${surface}`}>
      <div className="border-b border-[#29292D] px-5 py-4">
        <h2 className="text-sm font-semibold text-white">{translateLabel(table.title)}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#171719]">
            <tr className="border-b border-[#29292D] text-[11px] uppercase tracking-wide text-[#9999A3]">
              {(table.columns || []).map((column) => (
                <th key={column.key} className={`whitespace-nowrap px-5 py-3 font-semibold ${["money", "number", "quantity"].includes(column.type) ? "text-right" : ""}`}>
                  {translateLabel(column.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#242428]">
            {(table.rows || []).length === 0 && (
              <tr><td colSpan={(table.columns || []).length || 1} className={`py-12 text-center text-sm ${muted}`}>No hay datos para el periodo seleccionado.</td></tr>
            )}
            {(table.rows || []).map((row, index) => (
              <tr key={row.id || row.invoice_id || row.order_item_id || index} className="text-[#D4D4D8] transition hover:bg-white/[0.025]">
                {(table.columns || []).map((column) => (
                  <td key={column.key} className={`whitespace-nowrap px-5 py-3.5 ${["money", "number", "quantity"].includes(column.type) ? "text-right tabular-nums" : ""}`}>
                    {formatReportValue(row[column.key], column.type, currency)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ReportFilterBar({ state, setState, isLoading }) {
  const custom = state.filter === "custom";
  return (
    <div className={`rounded-2xl ${surface} p-3`}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex gap-1.5 overflow-x-auto">
          {DATE_FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              disabled={isLoading}
              onClick={() => {
                if (filter.key === "custom") {
                  setState((current) => ({
                    filter: "custom",
                    fromDate: current.fromDate || getDefaultDate(-6),
                    toDate: current.toDate || getDefaultDate(),
                  }));
                } else {
                  setState({ filter: filter.key, fromDate: null, toDate: null });
                }
              }}
              className={`h-9 shrink-0 rounded-lg px-3 text-xs font-semibold transition disabled:opacity-40 ${state.filter === filter.key ? "bg-[#E05252] text-white shadow-[0_3px_12px_rgba(224,82,82,0.18)]" : "text-[#A1A1AA] hover:bg-[#222226] hover:text-white"}`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        {custom && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-[#35353B] bg-[#171719] px-3">
              <span className="text-[11px] font-medium text-[#92929B]">Desde</span>
              <input type="date" value={state.fromDate || getDefaultDate(-6)} max={state.toDate || undefined} onChange={(event) => setState((current) => ({ ...current, fromDate: event.target.value }))} className="min-w-0 bg-transparent text-xs text-white outline-none [color-scheme:dark]" />
            </label>
            <label className="flex h-10 items-center gap-2 rounded-lg border border-[#35353B] bg-[#171719] px-3">
              <span className="text-[11px] font-medium text-[#92929B]">Hasta</span>
              <input type="date" value={state.toDate || getDefaultDate()} min={state.fromDate || undefined} onChange={(event) => setState((current) => ({ ...current, toDate: event.target.value }))} className="min-w-0 bg-transparent text-xs text-white outline-none [color-scheme:dark]" />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

function ExportMenu({ isExporting, data, onExport }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" disabled={isExporting || !data} onClick={() => onExport("excel")} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#38383E] bg-[#171719] px-3.5 text-xs font-semibold text-[#D4D4D8] transition hover:border-[#55555D] hover:bg-[#202024] disabled:cursor-not-allowed disabled:opacity-40">
        <IconFileSpreadsheet size={16} stroke={iconStroke} /> Excel
      </button>
      <button type="button" disabled={isExporting || !data} onClick={() => onExport("pdf")} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#E05252] px-3.5 text-xs font-semibold text-white transition hover:bg-[#C94343] disabled:cursor-not-allowed disabled:opacity-40">
        <IconDownload size={16} stroke={iconStroke} /> Exportar PDF
      </button>
    </div>
  );
}

function BackButton({ navigate }) {
  return (
    <button type="button" onClick={() => navigate("/dashboard/reports")} className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-[#92929B] transition hover:text-white">
      <IconArrowLeft size={16} stroke={iconStroke} /> Volver a informes
    </button>
  );
}

function PlannedReport({ report }) {
  const navigate = useNavigate();
  const Icon = report.icon;
  return (
    <Page className="min-h-full bg-[#0B0B0D] px-4 py-7 text-white sm:px-6">
      <div className="mx-auto max-w-4xl">
        <BackButton navigate={navigate} />
        <div className={`rounded-2xl ${surface} p-7 md:p-10`}>
          <div className="flex flex-col gap-5 sm:flex-row">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#38383E] bg-[#1B1B1F] text-[#C1C1C8]"><Icon size={27} stroke={iconStroke} /></span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E05252]">{getCategoryTitle(report.category)}</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">{getReportTitle(report)}</h1>
              <p className={`mt-3 max-w-2xl text-sm leading-6 ${muted}`}>{getReportDescription(report)}</p>
            </div>
          </div>
          <div className="mt-9 flex items-start gap-3 rounded-xl border border-dashed border-[#39393F] bg-[#171719] p-4 text-sm text-[#A1A1AA]">
            <IconCalendar size={19} className="mt-0.5 shrink-0 text-[#E05252]" />
            <p>Este informe todavía no está disponible. Está previsto en la hoja de ruta del producto.</p>
          </div>
        </div>
      </div>
    </Page>
  );
}

function ReportDetail({ report }) {
  const navigate = useNavigate();
  const ReportPageComponent = getReportPageComponent(report.id);
  const [filterState, setFilterState] = useState({ filter: "today", fromDate: null, toDate: null });
  const [isExporting, setIsExporting] = useState(false);
  const { data, error, isLoading } = useReport({
    reportId: report.id,
    type: filterState.filter,
    from: filterState.fromDate,
    to: filterState.toDate,
  });

  const filterLabel = DATE_FILTERS.find((filter) => filter.key === filterState.filter)?.label || filterState.filter;
  const currency = getCurrencySymbol(data?.currency);

  const exportReport = async (format) => {
    if (!data || isExporting) return;
    try {
      setIsExporting(true);
      if (format === "excel") {
        await exportReportToExcel(data, currency);
      } else {
        await exportReportToPdf(data, currency, filterLabel);
      }
      toast.success(`Informe ${format === "excel" ? "Excel" : "PDF"} exportado correctamente`);
    } catch (exportError) {
      console.error(exportError);
      toast.error("No se ha podido exportar el informe. Inténtalo de nuevo.");
    } finally {
      setIsExporting(false);
    }
  };

  const ReportIcon = report.icon;

  return (
    <Page className="min-h-full bg-[#0B0B0D] px-4 py-7 text-[#F4F4F5] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1440px]">
        <BackButton navigate={navigate} />
        <div className="flex flex-col gap-5 border-b border-[#29292D] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E05252]/25 bg-[#E05252]/10 text-[#F07878]"><ReportIcon size={17} stroke={iconStroke} /></span>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E05252]">{getCategoryTitle(report.category)}</p>
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{getReportTitle(report)}</h1>
            <p className={`mt-2 text-sm ${muted}`}>Periodo seleccionado: <span className="font-medium text-[#D4D4D8]">{filterLabel}</span></p>
          </div>
          <ExportMenu isExporting={isExporting} data={data} onExport={exportReport} />
        </div>

        <div className="mt-5">
          <ReportFilterBar state={filterState} setState={setFilterState} isLoading={isLoading} />
        </div>

        {isLoading && (
          <div role="status" aria-live="polite" className="mt-8 flex min-h-[36vh] flex-col items-center justify-center gap-3 text-[#92929B]">
            <IconLoader2 className="animate-spin text-[#E05252]" size={30} stroke={iconStroke} />
            <p className="text-sm">Cargando y analizando los datos...</p>
          </div>
        )}

        {error && !isLoading && (
          <div role="alert" className="mt-8 rounded-2xl border border-red-500/20 bg-red-500/[0.07] p-8 text-center">
            <h3 className="font-semibold text-red-300">No se han podido cargar los datos</h3>
            <p className="mt-2 text-sm text-[#B1A0A0]">Ha ocurrido un problema al consultar este informe. Vuelve a intentarlo en unos instantes.</p>
          </div>
        )}

        {!isLoading && !error && data && (
          <div className="mt-6 space-y-5">
            <ReportPageComponent
              report={report}
              data={data}
              currency={currency}
              filterLabel={filterLabel}
              components={{ SummaryGrid, DataTable }}
            />
          </div>
        )}

        {!isLoading && !error && !data && (
          <div className={`mt-8 rounded-2xl ${surface} p-8 text-center`}>
            <IconChartBar className="mx-auto mb-3 text-[#777781]" size={28} />
            <p className="text-sm font-medium text-white">Todavía no hay datos para mostrar</p>
            <p className={`mt-1 text-xs ${muted}`}>Prueba a seleccionar otro periodo.</p>
          </div>
        )}
      </div>
    </Page>
  );
}

export default function ReportsPage() {
  const { reportId } = useParams();
  const selectedReport = REPORT_CATALOG.find((report) => report.id === reportId);

  if (reportId && !selectedReport) {
    return (
      <Page className="flex min-h-[50vh] items-center justify-center bg-[#0B0B0D] px-4 py-8 text-white">
        <div className={`max-w-md rounded-2xl ${surface} p-8 text-center`}>
          <h2 className="text-xl font-semibold text-white">Informe no encontrado</h2>
          <p className={`mt-2 text-sm leading-6 ${muted}`}>El informe que buscas no existe o ya no está disponible.</p>
        </div>
      </Page>
    );
  }

  if (selectedReport && (!READY_REPORTS.has(selectedReport.id) || selectedReport.status !== "ready")) {
    return <PlannedReport report={selectedReport} />;
  }

  if (selectedReport) return <ReportDetail report={selectedReport} />;
  return <ReportsIndex />;
}
