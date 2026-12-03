import React from "react";
import ReactApexChart from "react-apexcharts";
import { formatReportValue } from "../../utils/reportExports.jsx";

// MYSTRA POS · Visual system for reports
const REPORT_THEME = {
  brand: "#D94343",
  positive: "#159A72",
  blue: "#4386C6",
  amber: "#D69A32",
  violet: "#8873C7",
  teal: "#319C9A",
  muted: "#9299A5",
  palette: ["#4386C6", "#159A72", "#D69A32", "#8873C7", "#319C9A", "#8792A2", "#C47777", "#A0A6B0"],
};

const REPORT_FONT = "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
const REPORT_GRID = "rgba(148, 153, 163, 0.16)";
const REPORT_AXIS = {
  colors: REPORT_THEME.muted,
  fontFamily: REPORT_FONT,
  fontSize: "11px",
  fontWeight: 500,
};

const reportChartBase = {
  chart: {
    toolbar: { show: false },
    fontFamily: REPORT_FONT,
    foreColor: REPORT_THEME.muted,
    parentHeightOffset: 0,
    animations: { enabled: true, speed: 450 },
  },
  dataLabels: { enabled: false },
  grid: {
    borderColor: REPORT_GRID,
    strokeDashArray: 4,
    padding: { left: 5, right: 10, top: 0, bottom: 0 },
  },
  tooltip: {
    theme: "dark",
    style: { fontFamily: REPORT_FONT },
  },
};

const getRows = (data, tableIndex = 0) => data?.tables?.[tableIndex]?.rows || [];
const getColumns = (data, tableIndex = 0) => data?.tables?.[tableIndex]?.columns || [];

const pickColumn = (columns, keys) => columns.find((column) => keys.includes(column.key))?.key;

const getCategoryKey = (columns) => (
  columns.find((column) => !["money", "number", "quantity"].includes(column.type))?.key || columns[0]?.key
);

const getValueKey = (columns) => (
  pickColumn(columns, ["revenue", "total", "gross_sales", "net_sales", "tax_total", "service_charge_total", "estimated_total", "quantity", "orders", "feedback_count"])
  || columns.find((column) => ["money", "number", "quantity"].includes(column.type))?.key
);

const hasUsableValues = (rows, keys) => (
  rows.length > 0 && keys.some((key) => rows.some((row) => Number(row?.[key] || 0) !== 0))
);

const availableKeys = (columns, keys) => keys.filter((key) => columns.some((column) => column.key === key));

const formatChartCategory = (value, key, columns = []) => {
  const columnType = columns.find((column) => column.key === key)?.type;
  const rawValue = value == null ? "-" : String(value);

  if (columnType === "date" || columnType === "datetime" || /date|created_at|updated_at|last_.*_at|first_.*|last_.*/.test(String(key))) {
    const dateOnlyMatch = rawValue.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch;
      return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
    }

    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
  }

  return rawValue;
};

const groupRowsByDate = (rows, dateKey = "created_at", valueKey = "total") => {
  const grouped = new Map();

  rows.forEach((row) => {
    if (!row?.[dateKey]) return;
    const date = formatChartCategory(row[dateKey], dateKey, [{ key: dateKey, type: "datetime" }]);
    const current = grouped.get(date) || { date, total: 0, invoices: 0 };
    current.total += Number(row[valueKey] || 0);
    current.invoices += 1;
    grouped.set(date, current);
  });

  return [...grouped.values()].reverse();
};

const makeMatrixSeries = (rows, xKey, yKey, valueKey, columns) => {
  const xValues = [...new Set(rows.map((row) => formatChartCategory(row[xKey], xKey, columns)))];
  const yValues = [...new Set(rows.map((row) => String(row[yKey] ?? "-")))];

  return yValues.map((yValue) => ({
    name: yValue,
    data: xValues.map((xValue) => {
      const value = rows
        .filter((row) => formatChartCategory(row[xKey], xKey, columns) === xValue && String(row[yKey] ?? "-") === yValue)
        .reduce((sum, row) => sum + Number(row[valueKey] || 0), 0);

      return { x: xValue, y: value };
    }),
  }));
};

function ChartPanel({ title, children, subtitle = "Análisis de datos" }) {
  return (
    <section className="group relative min-w-0 overflow-hidden rounded-2xl border border-foreground/10 bg-background shadow-[0_8px_28px_rgba(0,0,0,0.035)] transition duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-[0_14px_36px_rgba(0,0,0,0.07)]">
      <div className="flex items-start justify-between gap-4 border-b border-foreground/[0.07] px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D94343]" />
            <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-foreground/45">
              MYSTRA ANALYTICS
            </span>
          </div>
          <h2 className="text-sm font-bold tracking-tight text-foreground">{title}</h2>
          <p className="mt-1 text-[11px] text-foreground/55">{subtitle}</p>
        </div>
        <span className="mt-1 shrink-0 rounded-lg border border-foreground/10 bg-foreground/[0.025] px-2 py-1 text-[9px] font-semibold uppercase tracking-wide text-foreground/45">
          Informe
        </span>
      </div>
      <div className="min-w-0 p-3 sm:p-5">
        {children}
      </div>
    </section>
  );
}

function BarChart({ rows, columns, title, categoryKey, valueKey, currency }) {
  const category = categoryKey || getCategoryKey(columns);
  const value = valueKey || getValueKey(columns);
  const chartRows = rows.slice(0, 12);

  if (!category || !value || !hasUsableValues(chartRows, [value])) return null;

  return (
    <ChartPanel title={title}>
      <ReactApexChart
        type="bar"
        height={300}
        series={[{ name: columns.find((column) => column.key === value)?.label || "Value", data: chartRows.map((row) => Number(row[value] || 0)) }]}
        options={{
          ...reportChartBase,
          chart: { ...reportChartBase.chart, type: "bar" },
          colors: [REPORT_THEME.blue],
          plotOptions: { bar: { borderRadius: 6, borderRadiusApplication: "end", columnWidth: "46%" } },
          states: { hover: { filter: { type: "lighten", value: 0.08 } }, active: { filter: { type: "none" } } },
          xaxis: {
            categories: chartRows.map((row) => formatChartCategory(row[category], category, columns)),
            labels: { style: REPORT_AXIS, rotate: -30, trim: true, hideOverlappingLabels: true },
            axisBorder: { show: false },
            axisTicks: { show: false },
          },
          yaxis: {
            labels: {
              style: REPORT_AXIS,
              formatter: (amount) => formatReportValue(amount, columns.find((column) => column.key === value)?.type, currency),
            },
          },
          tooltip: {
            ...reportChartBase.tooltip,
            y: { formatter: (amount) => formatReportValue(amount, columns.find((column) => column.key === value)?.type, currency) },
          },
        }}
      />
    </ChartPanel>
  );
}

function LineChart({ rows, columns, title, categoryKey, valueKeys, currency, chartType = "line" }) {
  const category = categoryKey || getCategoryKey(columns);
  const keys = valueKeys || [getValueKey(columns)].filter(Boolean);
  const chartRows = [...rows].reverse();

  if (!category || keys.length === 0 || !hasUsableValues(chartRows, keys)) return null;

  return (
    <ChartPanel title={title}>
      <ReactApexChart
        type={chartType}
        height={300}
        series={keys.map((key) => ({
          name: columns.find((column) => column.key === key)?.label || key,
          data: chartRows.map((row) => Number(row[key] || 0)),
        }))}
        options={{
          ...reportChartBase,
          chart: { ...reportChartBase.chart, type: chartType },
          colors: keys.length === 1 ? [REPORT_THEME.positive] : [REPORT_THEME.positive, REPORT_THEME.blue, REPORT_THEME.amber, REPORT_THEME.violet],
          fill: chartType === "area"
            ? { type: "gradient", gradient: { shadeIntensity: 0.3, opacityFrom: 0.22, opacityTo: 0.015, stops: [0, 90, 100] } }
            : { opacity: 1 },
          stroke: { curve: "smooth", width: keys.map(() => 2.5), lineCap: "round" },
          markers: { size: 0, hover: { size: 5 } },
          xaxis: {
            categories: chartRows.map((row) => formatChartCategory(row[category], category, columns)),
            labels: { style: REPORT_AXIS, hideOverlappingLabels: true },
            axisBorder: { show: false },
            axisTicks: { show: false },
          },
          yaxis: {
            labels: {
              style: REPORT_AXIS,
              formatter: (amount) => formatReportValue(amount, columns.find((column) => column.key === keys[0])?.type, currency),
            },
          },
          tooltip: {
            ...reportChartBase.tooltip,
            y: { formatter: (amount) => formatReportValue(amount, columns.find((column) => column.key === keys[0])?.type, currency) },
          },
        }}
      />
    </ChartPanel>
  );
}

function PieChart({ rows, columns, title, labelKey, valueKey, currency }) {
  const label = labelKey || getCategoryKey(columns);
  const value = valueKey || getValueKey(columns);

  if (!label || !value || !hasUsableValues(rows, [value])) return null;

  return (
    <ChartPanel title={title}>
      <ReactApexChart
        type="donut"
        height={300}
        series={rows.map((row) => Number(row[value] || 0))}
        options={{
          ...reportChartBase,
          chart: { ...reportChartBase.chart, type: "donut" },
          colors: REPORT_THEME.palette,
          labels: rows.map((row) => String(row[label] ?? "-")),
          stroke: { width: 3, colors: ["var(--background, #fff)"] },
          legend: {
            position: "bottom",
            fontFamily: REPORT_FONT,
            fontSize: "11px",
            fontWeight: 500,
            labels: { colors: REPORT_THEME.muted },
            markers: { width: 8, height: 8, radius: 3 },
            itemMargin: { horizontal: 9, vertical: 5 },
          },
          plotOptions: { pie: { expandOnClick: false, donut: { size: "68%" } } },
          dataLabels: { enabled: false },
          tooltip: {
            ...reportChartBase.tooltip,
            y: { formatter: (amount) => formatReportValue(amount, columns.find((column) => column.key === value)?.type, currency) },
          },
        }}
      />
    </ChartPanel>
  );
}

function HeatmapChart({ rows, columns, title, xKey, yKey, valueKey, currency }) {
  if (!xKey || !yKey || !valueKey || !hasUsableValues(rows, [valueKey])) return null;

  const valueColumn = columns.find((column) => column.key === valueKey);
  const series = makeMatrixSeries(rows, xKey, yKey, valueKey, columns);

  return (
    <ChartPanel title={title}>
      <ReactApexChart
        type="heatmap"
        height={320}
        series={series}
        options={{
          ...reportChartBase,
          chart: { ...reportChartBase.chart, type: "heatmap" },
          dataLabels: { enabled: false },
          plotOptions: {
            heatmap: {
              radius: 4,
              shadeIntensity: 0.55,
              colorScale: {
                ranges: [
                  { from: 0, to: 0, color: "#EEF0F3", name: "Sin actividad" },
                  { from: 0.000001, to: 5, color: "#C9DDF0", name: "Baja" },
                  { from: 5.000001, to: 25, color: "#6FA5D3", name: "Media" },
                  { from: 25.000001, to: 100000000, color: "#245B83", name: "Alta" },
                ],
              },
            },
          },
          tooltip: {
            ...reportChartBase.tooltip,
            y: { formatter: (amount) => formatReportValue(amount, valueColumn?.type, currency) },
          },
          xaxis: { labels: { style: REPORT_AXIS, rotate: -30, trim: true } },
        }}
      />
    </ChartPanel>
  );
}

function TreemapChart({ rows, columns, title, labelKey, valueKey, currency }) {
  if (!labelKey || !valueKey || !hasUsableValues(rows, [valueKey])) return null;
  const valueColumn = columns.find((column) => column.key === valueKey);

  return (
    <ChartPanel title={title}>
      <ReactApexChart
        type="treemap"
        height={320}
        series={[{
          data: rows.slice(0, 24).map((row) => ({
            x: String(row[labelKey] ?? "-"),
            y: Number(row[valueKey] || 0),
          })),
        }]}
        options={{
          ...reportChartBase,
          chart: { ...reportChartBase.chart, type: "treemap" },
          colors: [REPORT_THEME.blue, REPORT_THEME.teal, REPORT_THEME.positive, REPORT_THEME.violet, REPORT_THEME.amber],
          legend: { show: false },
          plotOptions: { treemap: { distributed: true, enableShades: false } },
          dataLabels: { enabled: true, style: { fontSize: "11px", fontWeight: 600 }, formatter: (text) => String(text).length > 22 ? `${String(text).slice(0, 20)}…` : text },
          tooltip: {
            ...reportChartBase.tooltip,
            y: { formatter: (amount) => formatReportValue(amount, valueColumn?.type, currency) },
          },
        }}
      />
    </ChartPanel>
  );
}

function RadarChart({ title, metrics }) {
  const chartMetrics = metrics.filter((metric) => Number.isFinite(Number(metric.value)) && Number(metric.value) !== 0);
  if (chartMetrics.length === 0) return null;

  return (
    <ChartPanel title={title}>
      <ReactApexChart
        type="radar"
        height={320}
        series={[{ name: "Valoración", data: chartMetrics.map((metric) => Number(metric.value || 0)) }]}
        options={{
          ...reportChartBase,
          chart: { ...reportChartBase.chart, type: "radar" },
          colors: [REPORT_THEME.violet],
          labels: chartMetrics.map((metric) => metric.label),
          yaxis: { min: 0, max: 10, tickAmount: 5, labels: { style: REPORT_AXIS } },
          markers: { size: 4, colors: [REPORT_THEME.violet], strokeWidth: 0 },
          stroke: { width: 2 },
          fill: { opacity: 0.16 },
        }}
      />
    </ChartPanel>
  );
}

function ChartGrid({ children }) {
  const visibleChildren = React.Children.toArray(children).filter((child) => {
    if (!React.isValidElement(child)) return Boolean(child);

    const { rows = [], columns = [], categoryKey, valueKey, valueKeys, labelKey, xKey, yKey, metrics = [] } = child.props || {};

    if (child.type === BarChart) {
      const category = categoryKey || getCategoryKey(columns);
      const value = valueKey || getValueKey(columns);
      return Boolean(category && value && hasUsableValues(rows.slice(0, 12), [value]));
    }

    if (child.type === LineChart) {
      const category = categoryKey || getCategoryKey(columns);
      const keys = valueKeys || [getValueKey(columns)].filter(Boolean);
      return Boolean(category && keys.length > 0 && hasUsableValues(rows, keys));
    }

    if (child.type === PieChart) {
      const label = labelKey || getCategoryKey(columns);
      const value = valueKey || getValueKey(columns);
      return Boolean(label && value && hasUsableValues(rows, [value]));
    }

    if (child.type === HeatmapChart) {
      return Boolean(xKey && yKey && valueKey && hasUsableValues(rows, [valueKey]));
    }

    if (child.type === TreemapChart) {
      return Boolean(labelKey && valueKey && hasUsableValues(rows, [valueKey]));
    }

    if (child.type === RadarChart) {
      return metrics.some((metric) => Number.isFinite(Number(metric.value)) && Number(metric.value) !== 0);
    }

    return true;
  });
  if (visibleChildren.length === 0) return null;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-2">
      {visibleChildren}
    </div>
  );
}

function GenericReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      {rows.length > 0 && (
        <BarChart rows={rows} columns={columns} title={`${data.title} · Resumen visual`} currency={currency} />
      )}
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function SalesReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);
  const categoryKey = pickColumn(columns, ["date", "month", "hour", "order_type", "table_title", "item", "category", "created_at", "invoice_id"]);
  const valueKeys = availableKeys(columns, ["revenue", "net_sales", "gross_sales", "total", "average_order_value"]);
  const hasHour = columns.some((column) => column.key === "hour");
  const hasOrderType = columns.some((column) => column.key === "order_type");
  const hasTable = columns.some((column) => column.key === "table_title");

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <LineChart rows={rows} columns={columns} title="Evolución de ventas" categoryKey={categoryKey} valueKeys={valueKeys} currency={currency} chartType="area" />
        <BarChart rows={rows} columns={columns} title="Desglose de ventas" categoryKey={categoryKey} valueKey={pickColumn(columns, ["revenue", "gross_sales", "total", "net_sales"])} currency={currency} />
        {hasHour && <BarChart rows={rows} columns={columns} title="Ventas por hora" categoryKey="hour" valueKey="revenue" currency={currency} />}
        {hasOrderType && <PieChart rows={rows} columns={columns} title="Facturación por tipo de pedido" labelKey="order_type" valueKey="revenue" currency={currency} />}
        {hasTable && <TreemapChart rows={rows} columns={columns} title="Facturación por mesa" labelKey="table_title" valueKey="revenue" currency={currency} />}
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function PaymentReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);
  const labelKey = pickColumn(columns, ["payment_type", "date", "created_at", "order_type", "customer"]);
  const valueKey = pickColumn(columns, ["total", "estimated_total", "invoice_count"]);

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        {columns.some((column) => column.key === "payment_type") && <PieChart rows={rows} columns={columns} title="Distribución de pagos" labelKey="payment_type" valueKey={valueKey} currency={currency} />}
        <BarChart rows={rows} columns={columns} title="Volumen de pagos" categoryKey={labelKey} valueKey={valueKey} currency={currency} />
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function PaymentMethodProgressPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const groupedRows = groupRowsByDate(rows);
  const groupedColumns = [
    { key: "date", label: "Fecha", type: "date" },
    { key: "total", label: "Importe", type: "money" },
    { key: "invoices", label: "Operaciones", type: "number" },
  ];

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <LineChart rows={groupedRows} columns={groupedColumns} title={`${data.title} · Evolución del importe`} categoryKey="date" valueKeys={["total"]} currency={currency} chartType="area" />
        <BarChart rows={groupedRows} columns={groupedColumns} title={`${data.title} · Operaciones por fecha`} categoryKey="date" valueKey="invoices" currency={currency} />
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function MenuReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);
  const labelKey = pickColumn(columns, ["item", "category", "variant", "addon", "type"]);
  const primaryValueKey = pickColumn(columns, ["gross_sales", "addon_sales", "quantity_sold", "price"]);

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <BarChart rows={rows} columns={columns} title="Rendimiento de productos" categoryKey={labelKey} valueKey={primaryValueKey} currency={currency} />
        <TreemapChart rows={rows} columns={columns} title="Aportación a la facturación" labelKey={labelKey} valueKey={primaryValueKey} currency={currency} />
        <BarChart rows={rows} columns={columns} title="Unidades vendidas" categoryKey={labelKey} valueKey={pickColumn(columns, ["quantity_sold", "order_lines"])} currency={currency} />
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function InventoryReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <BarChart rows={rows} columns={columns} title="Existencias por producto" categoryKey={pickColumn(columns, ["title", "item", "inventory_item"])} valueKey={pickColumn(columns, ["reorder_quantity", "quantity", "quantity_change", "wasted_quantity", "estimated_usage"])} currency={currency} />
        <TreemapChart rows={rows} columns={columns} title="Necesidades de reposición" labelKey={pickColumn(columns, ["title", "item", "inventory_item"])} valueKey={pickColumn(columns, ["reorder_quantity", "wasted_quantity", "estimated_usage", "quantity"])} currency={currency} />
        {columns.some((column) => column.key === "movement_type") && <HeatmapChart rows={rows} columns={columns} title="Movimientos de inventario" xKey="created_at" yKey="movement_type" valueKey="quantity_change" currency={currency} />}
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function CustomerReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);
  const labelKey = pickColumn(columns, ["name", "customer", "membership", "created_at", "phone"]);
  const activityValueKey = pickColumn(columns, ["revenue", "orders", "days_until_birthday"]);

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <BarChart rows={rows} columns={columns} title="Actividad de clientes" categoryKey={labelKey} valueKey={activityValueKey} currency={currency} />
        <BarChart rows={rows} columns={columns} title="Pedidos por cliente" categoryKey={labelKey} valueKey={pickColumn(columns, ["orders"])} currency={currency} />
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function OperationsReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);
  const hasStatusAndPayment = columns.some((column) => column.key === "status") && columns.some((column) => column.key === "payment_status");

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <BarChart rows={rows} columns={columns} title="Actividad operativa" categoryKey={pickColumn(columns, ["status", "table_title", "staff_name", "date", "token_no", "order_type"])} valueKey={pickColumn(columns, ["orders", "quantity", "item_lines", "revenue", "estimated_total"])} currency={currency} />
        {hasStatusAndPayment && <HeatmapChart rows={rows} columns={columns} title="Estado de pedidos y pagos" xKey="status" yKey="payment_status" valueKey="orders" currency={currency} />}
        {columns.some((column) => column.key === "table_title") && <TreemapChart rows={rows} columns={columns} title="Actividad por mesa" labelKey="table_title" valueKey={pickColumn(columns, ["orders", "revenue", "estimated_total"])} currency={currency} />}
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function AccountingReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <LineChart rows={rows} columns={columns} title="Evolución contable" categoryKey={pickColumn(columns, ["date", "created_at"])} valueKeys={["revenue", "tax_total", "service_charge_total", "total"].filter((key) => columns.some((column) => column.key === key))} currency={currency} chartType="area" />
        <BarChart rows={rows} columns={columns} title="Desglose contable" categoryKey={pickColumn(columns, ["date", "tax", "item", "invoice_id"])} valueKey={pickColumn(columns, ["tax_total", "estimated_tax", "service_charge_total", "total", "revenue"])} currency={currency} />
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function ReservationReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <BarChart rows={rows} columns={columns} title="Volumen de reservas" categoryKey={pickColumn(columns, ["status", "date", "table_title"])} valueKey={pickColumn(columns, ["reservations", "people_count", "guests"])} currency={currency} />
        {columns.some((column) => column.key === "table_title") && <HeatmapChart rows={rows} columns={columns} title="Reservas por mesa y estado" xKey={pickColumn(columns, ["status", "date"])} yKey="table_title" valueKey={pickColumn(columns, ["reservations", "people_count"])} currency={currency} />}
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

function FeedbackReportPage({ data, currency, components }) {
  const { SummaryGrid, DataTable } = components;
  const rows = getRows(data);
  const columns = getColumns(data);
  const ratingMetrics = ["average_rating", "food_quality_rating", "service_rating", "staff_behavior_rating", "ambiance_rating", "recommend_rating"]
    .filter((key) => rows.some((row) => row[key] != null))
    .map((key) => ({
      label: columns.find((column) => column.key === key)?.label || key,
      value: rows.length ? rows.reduce((sum, row) => sum + Number(row[key] || 0), 0) / rows.length : 0,
    }));

  return (
    <div className="mt-7 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
      <SummaryGrid summary={data.summary} currency={currency} />
      <ChartGrid>
        <LineChart rows={rows} columns={columns} title="Evolución de valoraciones" categoryKey={pickColumn(columns, ["date", "recommendation_group"])} valueKeys={["average_rating", "service_rating", "recommend_rating", "feedback_count"].filter((key) => columns.some((column) => column.key === key))} currency={currency} />
        {ratingMetrics.length > 0 && <RadarChart title="Valoración por dimensiones" metrics={ratingMetrics} />}
        {columns.some((column) => column.key === "recommendation_group") && <PieChart rows={rows} columns={columns} title="Distribución de recomendaciones" labelKey="recommendation_group" valueKey="feedback_count" currency={currency} />}
      </ChartGrid>
      {(data.tables || []).map((table) => (
        <DataTable key={table.title} table={table} currency={currency} />
      ))}
    </div>
  );
}

const REPORT_PAGE_COMPONENTS = {
  "sales-summary": SalesReportPage,
  "gross-sales": SalesReportPage,
  "net-sales": SalesReportPage,
  "sales-by-hour": SalesReportPage,
  "sales-by-day": SalesReportPage,
  "sales-by-month": SalesReportPage,
  "sales-by-order-type": SalesReportPage,
  "sales-by-table": SalesReportPage,
  "invoice-detail": SalesReportPage,
  "voids-cancellations": SalesReportPage,
  "average-order-value": SalesReportPage,
  "payment-summary": PaymentReportPage,
  "cash-report": PaymentMethodProgressPage,
  "card-report": PaymentMethodProgressPage,
  "unpaid-orders": PaymentReportPage,
  "payment-type-mix": PaymentReportPage,
  "top-selling-items": MenuReportPage,
  "low-selling-items": MenuReportPage,
  "item-sales": MenuReportPage,
  "category-sales": MenuReportPage,
  "variant-sales": MenuReportPage,
  "addon-sales": MenuReportPage,
  "menu-price-audit": MenuReportPage,
  "customer-summary": CustomerReportPage,
  "new-customers": CustomerReportPage,
  "returning-customers": CustomerReportPage,
  "top-customers": CustomerReportPage,
  "customer-birthdays": CustomerReportPage,
  "member-customers": CustomerReportPage,
  "order-status": OperationsReportPage,
  "kitchen-performance": OperationsReportPage,
  "token-report": OperationsReportPage,
  "qr-order-report": OperationsReportPage,
  "table-turnover": OperationsReportPage,
  "staff-created-orders": OperationsReportPage,
  "inventory-summary": InventoryReportPage,
  "low-stock": InventoryReportPage,
  "stock-movements": InventoryReportPage,
  "wastage": InventoryReportPage,
  "recipe-usage": InventoryReportPage,
  "stock-reorder": InventoryReportPage,
  "tax-summary": AccountingReportPage,
  "tax-by-item": AccountingReportPage,
  "service-charge": AccountingReportPage,
  "daily-close": AccountingReportPage,
  "invoice-register": AccountingReportPage,
  "reservation-summary": ReservationReportPage,
  "upcoming-reservations": ReservationReportPage,
  "reservation-no-show": ReservationReportPage,
  "feedback-summary": FeedbackReportPage,
  "negative-feedback": FeedbackReportPage,
  "recommendation-score": FeedbackReportPage,
};

export function getReportPageComponent(reportId) {
  return REPORT_PAGE_COMPONENTS[reportId] || GenericReportPage;
}

export { GenericReportPage };
