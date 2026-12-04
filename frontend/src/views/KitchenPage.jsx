import React, { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Page from "../components/Page";
import {
  IconArmchair,
  IconBoxSeam,
  IconCheck,
  IconChecks,
  IconClock,
  IconRefresh,
  IconX,
  IconChefHat,
  IconClipboardList,
  IconMaximize,
  IconMinimize,
  IconUser,
  IconMapPin,
} from "@tabler/icons-react";
import {
  getKitchenOrders,
  updateKitchenOrderItemStatus,
} from "../controllers/kitchen.controller";
import { toast } from "react-hot-toast";
import { SocketContext } from "../contexts/SocketContext";
import { initSocket } from "../utils/socket";
import { getUserDetailsInLocalStorage } from "../helpers/UserDetails";

const isDeliveredOrCancelled = (item) =>
  item?.status === "delivered" || item?.status === "cancelled";

export default function KitchenPage() {
  const { t } = useTranslation();
  const user = getUserDetailsInLocalStorage();
  const { socket, isSocketConnected } = useContext(SocketContext);

  const [state, setState] = useState({
    kitchenOrders: [],
    isLoading: true,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const pageRef = useRef(null);

  useEffect(() => {
    const updateClock = () => setNow(Date.now());
    const timer = window.setInterval(updateClock, 30000);
    const handleFullscreenChange = () =>
      setIsFullscreen(document.fullscreenElement === pageRef.current);

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await pageRef.current?.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch (error) {
      console.error("No se pudo cambiar el modo de pantalla completa:", error);
      toast.error("No se pudo activar la pantalla completa");
    }
  };

  const formatClock = (value) => {
    if (!value) return "Hora no disponible";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Hora no disponible";
    return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const getElapsedLabel = (value) => {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "—";
    const minutes = Math.max(0, Math.floor((now - parsed.getTime()) / 60000));
    if (minutes < 1) return "Ahora";
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder ? `${hours} h ${remainder} min` : `${hours} h`;
  };

  const loadOrders = async (showToast = false) => {
    try {
      if (showToast) setIsRefreshing(true);
      const res = await getKitchenOrders();

      if (res?.status === 200) {
        setState((current) => ({
          ...current,
          kitchenOrders: Array.isArray(res?.data) ? res.data : [],
          isLoading: false,
        }));
      }
    } catch (error) {
      console.error(error);
      toast.dismiss();
      toast.error(t("kitchen.error_loading_orders"));
      setState((current) => ({ ...current, isLoading: false }));
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadOrders();

    if (!socket) {
      initSocket();
      return undefined;
    }

    const audio = new Audio("/new_order_sound.mp3");
    const authenticateAndListen = () => {
      if (user?.tenant_id) socket.emit("authenticate", user.tenant_id);
    };

    const handleNewOrder = () => {
      audio.play().catch(() => {});
      loadOrders();
    };
    const handleOrderUpdate = () => loadOrders();

    if (isSocketConnected) authenticateAndListen();
    else {
      initSocket();
      authenticateAndListen();
    }

    socket.on("new_order", handleNewOrder);
    socket.on("order_update", handleOrderUpdate);

    return () => {
      socket.off("new_order", handleNewOrder);
      socket.off("order_update", handleOrderUpdate);
    };
  }, []);

  const sendOrderUpdateEvent = () => {
    const currentUser = getUserDetailsInLocalStorage();
    if (!currentUser?.tenant_id) return;

    if (!isSocketConnected) initSocket();
    socket?.emit("order_update_backend", {}, currentUser.tenant_id);
  };

  const btnRefresh = async () => {
    await loadOrders(true);
  };

  const updateItemStatus = async (orderItemId, nextStatus) => {
    try {
      toast.loading(t("kitchen.loading_message"));
      const res = await updateKitchenOrderItemStatus(orderItemId, nextStatus);
      toast.dismiss();

      if (res?.status === 200) {
        await loadOrders();
        sendOrderUpdateEvent();
        const feedback = {
          preparing: "Comanda en preparación",
          completed: "Plato marcado como preparado",
          delivered: "Entregado al camarero",
        };
        toast.success(res?.data?.message || feedback[nextStatus] || "Estado actualizado");
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        t("kitchen.error_processing_request");
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const activeOrders = state.kitchenOrders.filter((order) =>
    (Array.isArray(order?.items) ? order.items : []).some(
      (item) => !isDeliveredOrCancelled(item)
    )
  );

  const boardItems = activeOrders.flatMap((order) =>
    (Array.isArray(order?.items) ? order.items : [])
      .filter((item) => !isDeliveredOrCancelled(item))
      .map((item) => ({ order, item }))
  );

  const newItems = boardItems.filter(({ item }) => item.status === "created");
  const preparingItems = boardItems.filter(({ item }) => item.status === "preparing");
  const preparedItems = boardItems.filter(({ item }) => item.status === "completed");

  const columns = [
    {
      status: "created",
      title: "Nuevo",
      subtitle: "Pendiente de empezar",
      count: newItems.length,
      items: newItems,
      accent: "sky",
      empty: "No hay platos nuevos",
      actionLabel: "Empezar",
      nextStatus: "preparing",
      actionIcon: <IconClock size={15} />,
    },
    {
      status: "preparing",
      title: "Preparando",
      subtitle: "En elaboración",
      count: preparingItems.length,
      items: preparingItems,
      accent: "amber",
      empty: "No hay platos en preparación",
      actionLabel: "Marcar preparado",
      nextStatus: "completed",
      actionIcon: <IconCheck size={15} />,
    },
    {
      status: "completed",
      title: "Preparado",
      subtitle: "Listo para entregar",
      count: preparedItems.length,
      items: preparedItems,
      accent: "emerald",
      empty: "No hay platos listos",
      actionLabel: "Entregar al camarero",
      nextStatus: "delivered",
      actionIcon: <IconChecks size={15} />,
    },
  ];

  const getItemStatus = (status) => {
    switch (status) {
      case "preparing":
        return {
          label: "Preparando",
          icon: <IconClock size={15} />,
          className: "bg-amber-400/10 text-amber-300 ring-1 ring-amber-400/15",
        };
      case "completed":
        return {
          label: "Completado",
          icon: <IconCheck size={15} />,
          className: "bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/15",
        };
      case "delivered":
        return {
          label: "Entregado",
          icon: <IconChecks size={15} />,
          className: "bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/15",
        };
      case "cancelled":
        return {
          label: "Cancelado",
          icon: <IconX size={15} />,
          className: "bg-rose-400/10 text-rose-300 ring-1 ring-rose-400/15",
        };
      default:
        return {
          label: "Nuevo",
          icon: <span className="h-1.5 w-1.5 rounded-full bg-sky-300" />,
          className: "bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/15",
        };
    }
  };

  return (
    <Page>
      <div
        ref={pageRef}
        className={`min-h-full space-y-4 pb-6 ${isFullscreen ? "w-full" : ""}`}
        style={
          isFullscreen
            ? {
                background: "#0b0d10",
                padding: "22px",
                overflowY: "auto",
                minHeight: "100vh",
              }
            : undefined
        }
      >
        <header className="flex flex-col gap-3 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-restro-text">
              <IconChefHat size={21} stroke={1.7} />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-restro-text">
                {t("kitchen.title")}
              </h1>
              <p className="mt-0.5 text-[11px] text-gray-500">
                Seguimiento de platos · En tiempo real
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                Cocina activa
              </span>
            </div>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.045] px-3 text-xs font-medium text-gray-300 transition hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
              title={isFullscreen ? "Salir de pantalla completa" : "Ver a pantalla completa"}
            >
              {isFullscreen ? <IconMinimize size={16} /> : <IconMaximize size={16} />}
              <span className="hidden sm:inline">
                {isFullscreen ? "Salir" : "Pantalla completa"}
              </span>
            </button>
            <button
              type="button"
              onClick={btnRefresh}
              disabled={isRefreshing}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.045] px-3 text-xs font-medium text-gray-300 transition hover:bg-white/[0.08] hover:text-white active:scale-[0.98] disabled:opacity-50"
            >
              <IconRefresh size={15} className={isRefreshing ? "animate-spin" : ""} />
              Actualizar
            </button>
          </div>
        </header>

        <section className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-white/[0.06] pb-3">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-semibold tabular-nums text-restro-text">
              {activeOrders.length}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-gray-500">
              Comandas activas
            </span>
          </div>
          <span className="hidden h-4 w-px bg-white/10 sm:block" />
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-semibold tabular-nums text-sky-300">
              {newItems.length}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-gray-500">
              Nuevos
            </span>
          </div>
          <span className="hidden h-4 w-px bg-white/10 sm:block" />
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-semibold tabular-nums text-amber-300">
              {preparingItems.length}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-gray-500">
              Preparando
            </span>
          </div>
          <span className="hidden h-4 w-px bg-white/10 sm:block" />
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-semibold tabular-nums text-emerald-300">
              {preparedItems.length}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-gray-500">
              Preparados
            </span>
          </div>
        </section>

        {state.isLoading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <IconRefresh size={18} className="animate-spin" />
              {t("kitchen.loading_message")}
            </div>
          </div>
        ) : (
          <section
            className={`grid grid-cols-1 items-start gap-3 ${
              isFullscreen
                ? "md:grid-cols-3"
                : "lg:grid-cols-3"
            }`}
          >
            {columns.map((column) => {
              const accentClasses = {
                sky: {
                  dot: "bg-sky-400",
                  count: "text-sky-300 bg-sky-400/10",
                  border: "border-sky-400/15",
                  action: "bg-sky-400/10 text-sky-200 hover:bg-sky-400/20",
                },
                amber: {
                  dot: "bg-amber-400",
                  count: "text-amber-300 bg-amber-400/10",
                  border: "border-amber-400/15",
                  action: "bg-amber-400/10 text-amber-200 hover:bg-amber-400/20",
                },
                emerald: {
                  dot: "bg-emerald-400",
                  count: "text-emerald-300 bg-emerald-400/10",
                  border: "border-emerald-400/15",
                  action: "bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20",
                },
              }[column.accent];

              return (
                <div
                  key={column.status}
                  className={`min-w-0 overflow-hidden rounded-2xl border ${accentClasses.border} bg-white/[0.018]`}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2 w-2 rounded-full ${accentClasses.dot}`} />
                      <div>
                        <h2 className="text-sm font-semibold text-restro-text">
                          {column.title}
                        </h2>
                        <p className="text-[9px] text-gray-500">
                          {column.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${accentClasses.count}`}>
                      {column.count}
                    </span>
                  </div>

                  <div className="max-h-[calc(100vh-250px)] min-h-[180px] space-y-2 overflow-y-auto p-2.5">
                    {column.items.length === 0 ? (
                      <div className="flex min-h-[150px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.07] px-3 text-center">
                        <IconClipboardList size={22} className="text-gray-600" stroke={1.4} />
                        <p className="mt-2 text-[10px] text-gray-500">
                          {column.empty}
                        </p>
                      </div>
                    ) : (
                      column.items.map(({ order, item }) => {
                        const {
                          id: itemId,
                          item_title,
                          variant_title,
                          quantity,
                          addons,
                          notes,
                          removed_ingredients,
                          date: itemDate,
                        } = item;
                        const isDineIn = order.delivery_type === "dinein";
                        const destination = order.table_id
                          ? order.table_title || `Mesa ${order.table_id}`
                          : `${order.delivery_type || ""} ${order.customer_type || ""}`.trim();
                        const addonsText = addons?.length
                          ? addons.map((addon) => addon.title).join(", ")
                          : null;

                        return (
                          <article
                            key={`${order.id}-${itemId}`}
                            className="rounded-xl border border-white/[0.07] bg-[#15171b] p-3 shadow-[0_4px_18px_rgba(0,0,0,0.12)]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-[11px] font-semibold text-white">
                                  {destination}
                                </p>
                                <p className="mt-0.5 text-[9px] text-gray-500">
                                  {order.floor || (isDineIn ? "Sala" : "Para llevar")}
                                  {order.token_no != null ? ` · Comanda ${order.token_no}` : ""}
                                </p>
                              </div>
                              <span className="shrink-0 rounded-md bg-white/[0.05] px-2 py-1 text-[9px] tabular-nums text-gray-400">
                                {formatClock(itemDate || order.date)}
                              </span>
                            </div>

                            <div className="mt-3 flex items-start gap-2.5">
                              <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-white/[0.07] px-1.5 text-sm font-bold tabular-nums text-white">
                                {quantity}×
                              </span>
                              <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-semibold leading-5 text-gray-100">
                                  {item_title} {variant_title}
                                </h3>
                                {addonsText && (
                                  <p className="mt-1 text-[10px] leading-4 text-gray-400">
                                    <span className="text-gray-500">Extras · </span>
                                    {addonsText}
                                  </p>
                                )}
                                {removed_ingredients?.length > 0 && (
                                  <p className="mt-1 rounded-lg bg-rose-500/10 px-2 py-1.5 text-[10px] leading-4 text-rose-300">
                                    <span className="font-semibold">SIN · </span>
                                    {removed_ingredients.map((ingredient) => ingredient.title).join(", ")}
                                  </p>
                                )}
                                {notes && (
                                  <p className="mt-2 rounded-lg bg-amber-300/[0.07] px-2.5 py-2 text-[10px] leading-4 text-amber-200/90">
                                    <span className="font-semibold">Nota · </span>
                                    {notes}
                                  </p>
                                )}
                              </div>
                            </div>

                            {order.customer_name && (
                              <p className="mt-2 flex items-center gap-1 text-[9px] text-gray-500">
                                <IconUser size={11} />
                                {order.customer_name}
                              </p>
                            )}

                            <button
                              type="button"
                              onClick={() => updateItemStatus(itemId, column.nextStatus)}
                              className={`mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-[10px] font-semibold transition active:scale-[0.98] ${accentClasses.action}`}
                            >
                              {column.actionIcon}
                              {column.actionLabel}
                            </button>
                          </article>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>
    </Page>
  );
}
