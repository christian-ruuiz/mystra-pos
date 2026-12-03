import React, { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Page from "../components/Page";
import {
  cancelKitchenOrder,
  completeKitchenOrder,
  getCompleteOrderPaymentSummary,
  getInvoiceIdFromOrderId,
  getOrders,
  getOrdersInit,
  payAndCompleteKitchenOrder,
  updateKitchenOrderItemStatus,
} from "../controllers/orders.controller";
import { toast } from "react-hot-toast";
import {
  IconArmchair,
  IconBoxSeam,
  IconCash,
  IconCheck,
  IconChecks,
  IconClock,
  IconDotsVertical,
  IconExternalLink,
  IconReceipt,
  IconRefresh,
  IconSearch,
  IconStars,
  IconX,
} from "@tabler/icons-react";
import { FRONTEND_DOMAIN, VITE_BACKEND_SOCKET_IO, iconStroke } from "../config/config";
import { CURRENCIES } from "../config/currencies.config";
import { PAYMENT_ICONS } from "../config/payment_icons";
import { setDetailsForReceiptPrint } from "../helpers/ReceiptHelper";

import { SocketContext } from "../contexts/SocketContext";
import { initSocket } from "../utils/socket";
import { textToSpeech } from "../utils/textToSpeech";
import { getUserDetailsInLocalStorage } from "../helpers/UserDetails";
import QRCode from "qrcode"
import { getQRMenuLink } from "../helpers/QRMenuHelper";
import { useTheme } from "../contexts/ThemeContext";
import clsx from "clsx";

export default function OrdersPage() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const printReceiptRef = useRef();
  const user = getUserDetailsInLocalStorage();
  const { socket, isSocketConnected } = useContext(SocketContext);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");

  const [state, setState] = useState({
    kitchenOrders: [],
    printSettings: null,
    storeSettings: null,
    paymentTypes: [],
    isLoading: true,

    cancelOrderIds: [],
    completeOrderIds: [],
    completeTokenIds: "",

    currency: null,

    summaryNetTotal: 0,
    summaryTaxTotal: 0,
    summaryServiceChargeTotal:0,
    summaryTotal: 0,
    summaryOrders: [],
    order: null,

    selectedPaymentType: null,

    feedbackInvoiceId: null,
    feedbackCustomerId: null,
    feedbackQRCode: null,
  });

  useEffect(() => {
    _init();
    _initSocket();

    return () => {
      // socket.disconnect()
      socket.off('new_order')
      socket.off('order_update')
    }
  }, []);

  const {
    kitchenOrders,
    printSettings,
    storeSettings,
    paymentTypes,
    isLoading,
    currency,
  } = state;

  const _init = async () => {
    try {
      const [ordersResponse, ordersInitResponse] = await Promise.all([
        getOrders(),
        getOrdersInit(),
      ]);

      if (ordersResponse.status == 200 && ordersInitResponse.status == 200) {
        const orders = ordersResponse?.data || [];
        const ordersInit = ordersInitResponse.data;

        const currency = CURRENCIES.find(
          (c) => c.cc == ordersInit?.storeSettings?.currency
        );

        setState({
          ...state,
          kitchenOrders: orders,
          printSettings: ordersInit.printSettings || {},
          storeSettings: ordersInit.storeSettings || {},
          paymentTypes: ordersInit.paymentTypes || {},
          currency: currency?.symbol,
          isLoading: false,
        });
      }
    } catch (error) {
      console.error(error);
      toast.dismiss();
      toast.error("Error loading orders! Please try later!");

      setState({
        ...state,
        isLoading: false,
      });
    }
  };

  const refreshOrders = async () => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getOrders();
      toast.dismiss();
      if (res.status == 200) {
        toast.success(t('orders.orders_loaded'));
        setState({
          ...state,
          kitchenOrders: res.data,
          isLoading: false,
        });
      }
    } catch (error) {
      const message =
        error.response.data.message ||
        "Error loading orders! Please try later!";
      console.error(error);
      toast.dismiss();
      toast.error(message);
      setState({
        ...state,
        isLoading: false,
      });
    }
  };

  const _initSocket = () => {
    const audio = new Audio("/new_order_sound.mp3");
    if (isSocketConnected) {
      socket.emit("authenticate", user.tenant_id);
      socket.on("new_order", (payload) => {
        console.log(payload);
        // textToSpeech(`New order received, token number: ${payload}`)
        audio.play();
        refreshOrders();
      });

      socket.on("order_update", () => {
        console.log("Order update");
        refreshOrders();
      });
    } else {
      initSocket();
      socket.emit("authenticate", user.tenant_id);
      socket.on("new_order", (payload) => {
        console.log(payload);
        // textToSpeech(`New order received, token number: ${payload}`);
        audio.play();
        refreshOrders();
      });

      socket.on("order_update", () => {
        console.log("Order update");
        refreshOrders();
      });
    }
  };

  const sendOrderUpdateEvent = () => {
    const user = getUserDetailsInLocalStorage();

    if (isSocketConnected) {
      socket.emit("order_update_backend", {}, user.tenant_id);
    } else {
      // Handle disconnected state (optional)
      initSocket();
      socket.emit("order_update_backend", {}, user.tenant_id);
    }
  };

  if (state.isLoading) {
    return <Page>{t('orders.loading_message')}</Page>;
  }

  const btnChangeOrderItemStatus = async (orderItemId, status) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await updateKitchenOrderItemStatus(orderItemId, status);
      toast.dismiss();
      if (res.status == 200) {
        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-item-status-update").showModal();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnShowCancelOrderModal = (orderIds) => {
    setState({
      ...state,
      cancelOrderIds: orderIds,
    });
    document.getElementById("modal-order-cancel").showModal();
  };
  const btnCancelOrder = async () => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await cancelKitchenOrder(state.cancelOrderIds);
      toast.dismiss();
      if (res.status == 200) {
        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-cancel").close();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnShowCompleteOrderModal = (orderIds) => {
    setState({
      ...state,
      completeOrderIds: orderIds,
    });
    document.getElementById("modal-order-complete").showModal();
  };
  const btnCompleteOrder = async () => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await completeKitchenOrder(state.completeOrderIds);
      toast.dismiss();
      if (res.status == 200) {
        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-complete").close();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnShowPayAndComplete = async (orderIds, order) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getCompleteOrderPaymentSummary(orderIds);
      toast.dismiss();

      if (res.status == 200) {
        const { subtotal, taxTotal, serviceChargeTotal, total, orders } = res.data;


        const tokenNoArray = orders.map(o=>o.token_no);
        const tokens = tokenNoArray.join(",");

        setState({
          ...state,
          summaryNetTotal: subtotal,
          summaryTaxTotal: taxTotal,
          summaryServiceChargeTotal:serviceChargeTotal,
          summaryTotal: total,
          summaryOrders: orders,
          completeOrderIds: orderIds,
          completeTokenIds: tokens,
          order: order,
        });

        document.getElementById("modal-order-summary-complete").showModal();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };
  const btnPayAndComplete = async () => {
    const isPrintReceipt = printReceiptRef.current.checked || false;

    if(!state.selectedPaymentType) {
      return toast.error(t('orders.select_payment_method'));
    }
    try {
      toast.loading(t('orders.loading_message'));
      const res = await payAndCompleteKitchenOrder(
        state.completeOrderIds,
        state.summaryNetTotal,
        state.summaryTaxTotal,
        state.summaryServiceChargeTotal,
        state.summaryTotal,
        state.selectedPaymentType,
      );
      toast.dismiss();
      if (res.status == 200) {
        const invoiceId = res.data?.invoiceId || null;
        const customerId = res.data?.customerId || null;

        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-summary-complete").close();

        if (isPrintReceipt) {
          const { table_id, table_title, floor } = state.order;

          const orders = [];
          const orderIds = state.completeOrderIds.join(", ");

          for (const o of state.summaryOrders) {
            const items = o.items;
            items.forEach((i) => {
              const variant = i.variant_id
                ? {
                    id: i.variant_id,
                    title: i.variant_title,
                    price: i.variant_price,
                  }
                : null;
              orders.push({
                ...i,
                title: i.item_title,
                addons_ids:
                  i?.addons?.length > 0 ? i?.addons?.map((a) => a.id) : [],
                variant: variant,
              });
            });
          }

          const {
            customer_id,
            customer_type,
            customer_name,
            date,
            delivery_type,
          } = state.summaryOrders[0];

          const paymentType = paymentTypes.find((v)=>v.id == state.selectedPaymentType);
          let paymentMethodText;
          if(paymentType) {
            paymentMethodText = paymentType.title;
          }

          setDetailsForReceiptPrint({
            cartItems: orders,
            deliveryType: delivery_type,
            customerType: customer_type,
            customer: { id: customer_id, name: customer_name },
            tableId: table_id,
            currency,
            storeSettings,
            printSettings,
            itemsTotal: state.summaryNetTotal,
            taxTotal: state.summaryTaxTotal,
            serviceChargeTotal:state.summaryServiceChargeTotal,
            payableTotal: state.summaryTotal,
            tokenNo: state.completeTokenIds,
            orderId: orderIds,
            paymentMethod: paymentMethodText
          });

          const receiptWindow = window.open(
            "/print-receipt",
            "_blank",
            "toolbar=yes,scrollbars=yes,resizable=yes,top=500,left=500,width=400,height=400"
          );
          receiptWindow.onload = (e) => {
            setTimeout(() => {
              receiptWindow.print();
            }, 400);
          };
        }



        // Feedback
        const link = getQRMenuLink(storeSettings?.unique_qr_code) + `/feedback?_ref=${invoiceId}${customerId?`&_cref=${customerId}`:''}`

        const qrDataURL = await QRCode.toDataURL(link, {width: 1080});

        if(storeSettings?.is_feedback_enabled) {
          document.getElementById("modal-collect-feedback").showModal();
        }

        setState((prev)=>({...prev,
          selectedPaymentType: null,
          feedbackInvoiceId: invoiceId,
          feedbackCustomerId: customerId,
          feedbackQRCode: qrDataURL
        }));
        // Feedback
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnPrintReceipt = async (orderIdsArr, tokens) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getCompleteOrderPaymentSummary(orderIdsArr);
      toast.dismiss();

      if (res.status == 200) {
        const { subtotal, taxTotal, serviceChargeTotal, total, orders: ordersArr } = res.data;

        const orders = [];
        const orderIds = orderIdsArr.join(", ");

        for (const o of ordersArr) {
          const items = o.items;
          items.forEach((i) => {
            const variant = i.variant_id
              ? {
                  id: i.variant_id,
                  title: i.variant_title,
                  price: i.variant_price,
                }
              : null;
            orders.push({
              ...i,
              title: i.item_title,
              addons_ids:
                i?.addons?.length > 0 ? i?.addons?.map((a) => a.id) : [],
              variant: variant,
            });
          });
        }

        const {
          customer_id,
          customer_type,
          customer_name,
          date,
          delivery_type,
        } = ordersArr;

        setDetailsForReceiptPrint({
          cartItems: orders,
          deliveryType: delivery_type,
          customerType: customer_type,
          customer: { id: customer_id, name: customer_name },
          tableId: null,
          currency,
          storeSettings,
          printSettings,
          itemsTotal: subtotal,
          taxTotal: taxTotal,
          serviceChargeTotal:serviceChargeTotal,
          payableTotal: total,
          tokenNo: tokens,
          orderId: orderIds,
        });

        const receiptWindow = window.open(
          "/print-receipt",
          "_blank",
          "toolbar=yes,scrollbars=yes,resizable=yes,top=500,left=500,width=400,height=400"
        );
        receiptWindow.onload = (e) => {
          setTimeout(() => {
            receiptWindow.print();
          }, 400);
        };
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnCollectFeedback = async (orderIdsArr) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getInvoiceIdFromOrderId(orderIdsArr);
      toast.dismiss();

      if (res.status == 200) {
        const { invoiceId, customerId } = res.data;

        if(!invoiceId) {
          toast.error("Please finish the order to collect feedback!");
          return;
        }

        const link = getQRMenuLink(storeSettings?.unique_qr_code) + `/feedback?_ref=${invoiceId}${customerId?`&_cref=${customerId}`:''}`

        const qrDataURL = await QRCode.toDataURL(link, {width: 1080});

        setState({
          ...state,
          feedbackInvoiceId: invoiceId,
          feedbackCustomerId: customerId,
          feedbackQRCode: qrDataURL
        })

        document.getElementById("modal-collect-feedback").showModal();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnOpenFeedbackLink = () => {
    const a = document.createElement("a");
    a.href = getQRMenuLink(storeSettings?.unique_qr_code) + `/feedback?_ref=${state.feedbackInvoiceId}${state.feedbackCustomerId?`&_cref=${state.feedbackCustomerId}`:''}`;
    a.target = '_blank';
    a.click();
    a.remove();

    document.getElementById("modal-collect-feedback").close();
  };

  const getOrderSearchText = (order) => {
    const orders = Array.isArray(order.orders) ? order.orders : [];
    return [
      order.table_title,
      order.floor,
      ...orders.flatMap((o) => [
        o.customer_name,
        o.token_no,
        o.delivery_type,
        o.customer_type,
        ...(Array.isArray(o.items)
          ? o.items.flatMap((item) => [
              item.item_title,
              item.variant_title,
              item.notes,
              ...(item.addons || []).map((addon) => addon.title),
            ])
          : []),
      ]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
  };

  const filteredOrders = (kitchenOrders || []).filter((order) => {
    const orders = Array.isArray(order.orders) ? order.orders : [];
    const items = orders.flatMap((o) => o.items || []);
    const paid = orders.length > 0 && orders.every((o) => o.payment_status === "paid");
    const hasPending = items.some((item) => !["completed", "delivered", "cancelled"].includes(item.status));
    const hasPreparing = items.some((item) => item.status === "preparing");
    const hasReady = items.some((item) => item.status === "completed");
    const searchMatches = getOrderSearchText(order).includes(orderSearch.trim().toLocaleLowerCase());

    let filterMatches = true;
    if (orderFilter === "pending") filterMatches = hasPending;
    if (orderFilter === "preparing") filterMatches = hasPreparing;
    if (orderFilter === "ready") filterMatches = hasReady;
    if (orderFilter === "paid") filterMatches = paid;
    if (orderFilter === "unpaid") filterMatches = !paid;

    return searchMatches && filterMatches;
  });

  const allItems = (kitchenOrders || []).flatMap((order) =>
    (order.orders || []).flatMap((o) => o.items || [])
  );
  const pendingCount = allItems.filter((item) =>
    !["completed", "delivered", "cancelled"].includes(item.status)
  ).length;
  const preparingCount = allItems.filter((item) => item.status === "preparing").length;
  const readyCount = allItems.filter((item) => item.status === "completed").length;
  const unpaidCount = (kitchenOrders || []).filter((order) =>
    (order.orders || []).some((o) => o.payment_status !== "paid")
  ).length;

  return (
    <Page>
      <div className="min-h-full space-y-5 pb-6">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-white/[0.07] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-restro-text">
              {t("orders.title")}
            </h1>
            <p className="mt-1 text-xs text-gray-500">
              Consulta, gestiona y cobra los pedidos desde un solo lugar
            </p>
          </div>
          <button
            type="button"
            onClick={refreshOrders}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-white/[0.08] bg-white/[0.045] px-3 text-xs font-medium text-restro-text transition hover:bg-white/[0.08] active:scale-[0.98] sm:self-auto"
          >
            <IconRefresh size={16} />
            {t("orders.refresh")}
          </button>
        </header>

        {/* Overview */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "Pedidos", value: kitchenOrders.length, color: "text-restro-text" },
            { label: "Platos pendientes", value: pendingCount, color: "text-sky-400" },
            { label: "En preparación", value: preparingCount, color: "text-amber-400" },
            { label: "Por cobrar", value: unpaidCount, color: "text-rose-400" },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-3 sm:px-4"
            >
              <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-gray-500 sm:text-[10px]">
                {metric.label}
              </p>
              <p className={`mt-1 text-xl font-semibold tabular-nums ${metric.color}`}>
                {metric.value}
              </p>
            </div>
          ))}
        </section>

        {/* Search and filters */}
        <section className="space-y-3">
          <div className="relative">
            <IconSearch
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="search"
              value={orderSearch}
              onChange={(event) => setOrderSearch(event.target.value)}
              placeholder="Buscar por mesa, cliente, número o plato..."
              className="h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.025] pl-10 pr-4 text-sm text-restro-text outline-none transition placeholder:text-gray-600 focus:border-white/20 focus:bg-white/[0.04]"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {[
              ["all", "Todos"],
              ["pending", "Pendientes"],
              ["preparing", "Preparando"],
              ["ready", "Preparados"],
              ["unpaid", "Sin cobrar"],
              ["paid", "Cobrados"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setOrderFilter(value)}
                className={`shrink-0 rounded-lg px-3 py-2 text-[10px] font-semibold transition sm:text-xs ${
                  orderFilter === value
                    ? "bg-restro-text text-restro-bg"
                    : "border border-white/[0.07] bg-white/[0.025] text-gray-400 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Orders */}
        {kitchenOrders.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] px-5 text-center">
            <IconReceipt size={34} stroke={1.4} className="text-gray-600" />
            <p className="mt-3 text-sm font-medium text-restro-text">
              {t("orders.no_orders")}
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] px-5 text-center">
            <IconSearch size={26} className="text-gray-600" />
            <p className="mt-3 text-sm font-medium text-restro-text">
              No se encontraron pedidos
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Prueba con otra búsqueda o cambia el filtro
            </p>
            <button
              type="button"
              onClick={() => {
                setOrderSearch("");
                setOrderFilter("all");
              }}
              className="mt-3 rounded-lg px-3 py-2 text-xs font-semibold text-restro-text hover:bg-white/[0.06]"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {filteredOrders.map((order, index) => {
              const {
                table_id,
                table_title,
                floor,
                orders = [],
                order_ids = [],
              } = order;
              const tokenNoArray = orders.map((o) => o.token_no).filter((v) => v != null);
              const tokens = tokenNoArray.join(", ");
              const isPaid = orders.length > 0 && orders.every((o) => o.payment_status === "paid");
              const items = orders.flatMap((o) => o.items || []);
              const isDineIn = Boolean(table_id);
              const customerName = orders.find((o) => o.customer_name)?.customer_name;
              const orderDate = orders.find((o) => o.date)?.date;
              const itemCount = items.reduce((total, item) => total + Number(item.quantity || 0), 0);
              const hasPending = items.some((item) => !["completed", "delivered", "cancelled"].includes(item.status));
              const hasReady = items.some((item) => item.status === "completed");

              return (
                <article
                  key={order.id || `${table_id || "takeaway"}-${index}`}
                  className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#15171b] shadow-[0_6px_24px_rgba(0,0,0,0.10)]"
                >
                  {/* Card heading */}
                  <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.055] text-gray-300">
                        {isDineIn ? (
                          <IconArmchair size={20} stroke={1.7} />
                        ) : (
                          <IconBoxSeam size={20} stroke={1.7} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-white">
                          {table_id ? table_title || `Mesa ${table_id}` : "Dine out / Delivery"}
                        </h2>
                        <p className="mt-0.5 truncate text-[10px] text-gray-500">
                          {[floor, customerName].filter(Boolean).join(" · ") || (isDineIn ? "En sala" : "Pedido externo")}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className={`rounded-lg px-2 py-1 text-[9px] font-semibold ${
                        isPaid
                          ? "bg-emerald-400/10 text-emerald-300"
                          : "bg-amber-400/10 text-amber-300"
                      }`}>
                        {isPaid ? "Pagado" : "Pendiente de pago"}
                      </span>
                      <div className="dropdown dropdown-end">
                        <button
                          type="button"
                          tabIndex={0}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition hover:bg-white/[0.07] hover:text-white"
                          aria-label="Acciones del pedido"
                        >
                          <IconDotsVertical size={17} />
                        </button>
                        <ul
                          tabIndex={0}
                          className="dropdown-content z-[30] menu mt-1 w-56 rounded-xl border border-white/10 bg-[#202329] p-1.5 text-xs text-gray-200 shadow-2xl"
                        >
                          <li>
                            <button
                              type="button"
                              onClick={() => btnPrintReceipt(order_ids, tokens)}
                              className="flex items-center gap-2"
                            >
                              <IconReceipt size={16} /> {t("orders.print_receipt")}
                            </button>
                          </li>
                          {storeSettings?.is_feedback_enabled && (
                            <li>
                              <button
                                type="button"
                                onClick={() => btnCollectFeedback(order_ids)}
                                className="flex items-center gap-2"
                              >
                                <IconStars size={16} /> {t("orders.collect_feedback")}
                              </button>
                            </li>
                          )}
                          <li>
                            <button
                              type="button"
                              onClick={() => btnShowCancelOrderModal(order_ids)}
                              className="flex items-center gap-2 text-rose-300"
                            >
                              <IconX size={16} /> {t("orders.cancel")}
                            </button>
                          </li>
                          <li>
                            <button
                              type="button"
                              onClick={() => {
                                if (!isPaid) {
                                  toast.error(t("orders.payment_not_collected_error"));
                                  return;
                                }
                                btnShowCompleteOrderModal(order_ids);
                              }}
                              className="flex items-center gap-2 text-emerald-300"
                            >
                              <IconCheck size={16} /> {t("orders.complete")}
                            </button>
                          </li>
                          <li>
                            <button
                              type="button"
                              onClick={() => {
                                if (isPaid) {
                                  toast.error(t("orders.payment_already_collected_error"));
                                  return;
                                }
                                btnShowPayAndComplete(order_ids, order);
                              }}
                              className="flex items-center gap-2"
                            >
                              <IconCash size={16} /> {t("orders.pay_complete")}
                            </button>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Summary row */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/[0.06] px-4 py-2.5">
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-gray-500">
                        {t("orders.token")}
                      </p>
                      <p className="text-sm font-semibold tabular-nums text-restro-text">
                        {tokens || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-gray-500">
                        Hora
                      </p>
                      <p className="text-xs font-medium tabular-nums text-gray-300">
                        {orderDate
                          ? new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date(orderDate))
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-gray-500">
                        Artículos
                      </p>
                      <p className="text-xs font-medium tabular-nums text-gray-300">
                        {itemCount}
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-1.5">
                      {hasPending && (
                        <span className="rounded-md bg-sky-400/10 px-2 py-1 text-[9px] text-sky-300">
                          Pendiente
                        </span>
                      )}
                      {!hasPending && hasReady && (
                        <span className="rounded-md bg-emerald-400/10 px-2 py-1 text-[9px] text-emerald-300">
                          Listo
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Sub-orders and items */}
                  <div className="space-y-3 p-3">
                    {orders.map((o, orderIndex) => (
                      <div
                        key={o.id || orderIndex}
                        className="rounded-xl border border-white/[0.055] bg-black/[0.13] p-3"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold text-gray-300">
                              Comanda #{o.token_no ?? "—"}
                            </p>
                            {o.customer_name && (
                              <p className="mt-0.5 truncate text-[9px] text-gray-500">
                                {o.customer_name}
                              </p>
                            )}
                          </div>
                          <span className={`shrink-0 text-[9px] font-medium ${
                            o.payment_status === "paid" ? "text-emerald-300" : "text-amber-300"
                          }`}>
                            {o.payment_status === "paid" ? "Pagado" : "Sin cobrar"}
                          </span>
                        </div>

                        <div className="divide-y divide-white/[0.055]">
                          {(o.items || []).map((item, itemIndex) => {
                            const {
                              id: orderItemId,
                              item_title,
                              variant_title,
                              quantity,
                              status,
                              addons,
                              notes,
                            } = item;
                            const addonsText = addons?.length
                              ? addons.map((addon) => addon.title).join(", ")
                              : null;
                            const statusMeta = {
                              created: ["Nuevo", "bg-sky-400/10 text-sky-300"],
                              preparing: ["Preparando", "bg-amber-400/10 text-amber-300"],
                              completed: ["Preparado", "bg-emerald-400/10 text-emerald-300"],
                              delivered: ["Entregado", "bg-white/[0.07] text-gray-300"],
                              cancelled: ["Cancelado", "bg-rose-400/10 text-rose-300"],
                            }[status] || ["—", "bg-white/[0.05] text-gray-400"];

                            return (
                              <div
                                key={orderItemId || itemIndex}
                                className="flex items-start gap-2.5 py-3 first:pt-1 last:pb-1"
                              >
                                <div className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-white/[0.06] px-1.5 text-xs font-bold tabular-nums text-gray-200">
                                  {quantity}×
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold leading-5 text-gray-100">
                                    {item_title} {variant_title}
                                  </p>
                                  {addonsText && (
                                    <p className="mt-0.5 text-[10px] leading-4 text-gray-500">
                                      Extras · {addonsText}
                                    </p>
                                  )}
                                  {notes && (
                                    <p className="mt-1 rounded-lg bg-amber-300/[0.06] px-2 py-1.5 text-[10px] leading-4 text-amber-200/90">
                                      Nota · {notes}
                                    </p>
                                  )}
                                </div>
                                <div className="dropdown dropdown-end dropdown-bottom shrink-0">
                                  <button
                                    type="button"
                                    tabIndex={0}
                                    className={`rounded-md px-2 py-1 text-[9px] font-semibold transition hover:brightness-125 ${statusMeta[1]}`}
                                    aria-label={`Cambiar estado: ${statusMeta[0]}`}
                                  >
                                    {statusMeta[0]}
                                  </button>
                                  <ul
                                    tabIndex={0}
                                    className="dropdown-content z-[30] menu mt-1 w-48 rounded-xl border border-white/10 bg-[#202329] p-1.5 text-xs text-gray-200 shadow-2xl"
                                  >
                                    <li>
                                      <button type="button" onClick={() => btnChangeOrderItemStatus(orderItemId, "preparing")}>
                                        <IconClock size={15} /> {t("orders.preparing")}
                                      </button>
                                    </li>
                                    <li>
                                      <button type="button" onClick={() => btnChangeOrderItemStatus(orderItemId, "completed")}>
                                        <IconCheck size={15} /> {t("orders.completed")}
                                      </button>
                                    </li>
                                    <li>
                                      <button type="button" onClick={() => btnChangeOrderItemStatus(orderItemId, "delivered")}>
                                        <IconChecks size={15} /> {t("orders.delivered")}
                                      </button>
                                    </li>
                                    <li>
                                      <button type="button" onClick={() => btnChangeOrderItemStatus(orderItemId, "cancelled")} className="text-rose-300">
                                        <IconX size={15} /> {t("orders.cancelled")}
                                      </button>
                                    </li>
                                  </ul>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Primary payment action */}
                  {!isPaid && (
                    <div className="border-t border-white/[0.06] px-3 py-3">
                      <button
                        type="button"
                        onClick={() => btnShowPayAndComplete(order_ids, order)}
                        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-restro-green px-4 text-xs font-semibold text-white transition hover:bg-restro-green-button-hover active:scale-[0.99]"
                      >
                        <IconCash size={16} />
                        {t("orders.pay_complete")}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* dialog: successful order item status update */}
      <dialog id="modal-order-item-status-update" className="modal">
        <div className = "modal-box border border-restro-border-green rounded-2xl">
          <h3 className="font-bold text-lg">{t('orders.success')}</h3>
          <p className="py-4">{t('orders.order_item_status_success')}</p>
          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className="btn transition active:scale-95 hover:shadow-lg px-4 py-3 border border-restro-border-green rounded-xl dark:hover:border-restro-gray">{t('orders.close')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: successful order item status update */}

      {/* dialog: cancel order */}
      <dialog id="modal-order-cancel" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <h3 className="font-bold text-lg">{t('orders.alert')}</h3>
          <p className="py-4">
            {t('orders.cancel_order_alert')}
          </p>
          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className="btn transition active:scale-95 hover:shadow-lg px-4 py-3 border border-restro-border-green rounded-xl bg-restro-gray hover:bg-restro-button-hover">{t('orders.dismiss')}</button>
              <button
                onClick={() => {
                  btnCancelOrder();
                }}
                className={`ml-2 btn bg-restro-red text-white hover:bg-red-500 transition active:scale-95 px-4 py-3 rounded-xl border-restro-red hover:border-red-600`}
              >
                {t('orders.confirm')}
              </button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: cancel order */}

      {/* dialog: complete order */}
      <dialog id="modal-order-complete" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <h3 className="font-bold text-lg">{t('orders.alert')}</h3>
          <p className="py-4">
            {t('orders.complete_order_alert')}
          </p>
          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className="btn border-restro-gray bg-restro-gray rounded-xl hover:bg-restro-button-hover">{t('orders.dismiss')}</button>
              <button
                onClick={() => {
                  btnCompleteOrder();
                }}
                className="ml-2 btn bg-restro-green border-restro-green-light hover:bg-restro-green-button-hover rounded-xl"
              >
                {t('orders.confirm')}
              </button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: complete order */}

      {/* dialog: complete order & payment summary */}
      <dialog id="modal-order-summary-complete" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">{t('orders.pay_complete_order')}</h3>
            <form method='dialog'>
              <button className="btn btn-sm btn-circle text-restro-red border-none transition active:scale-95 hover:bg-restro-gray"><IconX size={18} stroke={iconStroke} /></button>
            </form>
          </div>

          <div className="my-6">
            <div className="my-8 space-y-4 px-1">
            {[
              { label: t('orders.items_net_total'), value: state.summaryNetTotal },
              { label: t('orders.tax_total'), value: state.summaryTaxTotal, prefix: "+" },
              { label: t('orders.service_charge_total'), value: state.summaryServiceChargeTotal, prefix: "+" },
            ].map(({ label, value, prefix = "" }, index) => (
              <div key={index} className="flex items-center justify-between text-restro-text">
                <p>{label}</p>
                <p className="text-lg">
                  {prefix}{currency}{value.toFixed(2)}
                </p>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-gray-300 dark:border-restro-bg-gray pt-2 mt-2">
              <p className="text-xl font-medium">{t('orders.payable_total')}</p>
              <p className="text-xl font-bold text-restro-green">
                {currency}{state.summaryTotal.toFixed(2)}
              </p>
            </div>
          </div>

            <label
              htmlFor="print_receipt"
              className="mt-4 w-full flex justify-end items-center gap-2 "
            >
              <input
                type="checkbox"
                className="checkbox rounded-lg"
                id="print_receipt"
                ref={printReceiptRef}
              />{" "}
              {t('orders.print_receipt_option')}
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {paymentTypes.map((paymentType, i)=>{
              const uniqueId = `icon-${paymentType?.id}`;
              return <label key={i} className=''>
                <input
                checked={state?.selectedPaymentType == paymentType?.id}
                onChange={e=>{
                  setState({
                    ...state,
                    selectedPaymentType: e.target.value,
                  });
                }} type="radio" name="payment_type" id={uniqueId} value={paymentType?.id} className='peer hidden' />
                <label htmlFor={uniqueId} className='border dark:border-restro-gray rounded-2xl flex items-center justify-center gap-1 flex-col px-4 py-3 peer-checked:border-restro-green peer-checked:text-restro-green peer-checked:font-bold cursor-pointer transition'>
                  {paymentType?.icon ? <div>{PAYMENT_ICONS[paymentType?.icon]}</div>:<></>}
                  <p className='text-xs'>{paymentType.title}</p>
                </label>
              </label>
            })}
          </div>

          <div className="modal-action">
            
              {/* if there is a button in form, it will close the modal */}
              <button
                onClick={() => {
                  btnPayAndComplete();
                }}
                className="w-full rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 bg-restro-green hover:bg-restro-green-button-hover"
              >
                {t('orders.pay_complete_order')}
              </button>
           
          </div>
        </div>
      </dialog>
      {/* dialog: complete order & payment summary */}

      {/* dialog: complete order */}
      <dialog id="modal-collect-feedback" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <div className="mx-auto w-16 h-16 flex items-center justify-center rounded-full bg-restro-gray">
            <IconStars stroke={iconStroke} />
          </div>
          <h3 className="mt-4 font-bold text-lg text-center">{t('orders.collect_feedback')}</h3>

          <div className="absolute top-6 right-6">
            <form method="dialog">
              <button className="btn btn-sm btn-circle border-none transition active:scale-95 text-restro-red hover:bg-restro-button-hover">
                <IconX stroke={iconStroke} size={18} />
              </button>
            </form>
          </div>

          <div className="my-4">
            <img src={state.feedbackQRCode} alt={t('orders.feedback_qr_img_alt')} className="w-52 h-52 mx-auto border rounded-lg" />
          </div>

          <p className="text-center italic mb-10" dangerouslySetInnerHTML={{__html: t('orders.feedback_message')}}>

          </p>

          <div className="flex items-center gap-2 text-sm">
            <div className="flex-1 border-b border-restro-gray"></div>
            <div className="w-12 h-12 flex items-center justify-center rounded-full bg-restro-gray">
              OR
            </div>
            <div className="flex-1 border-b border-restro-gray"></div>
          </div>

          <div className="modal-action justify-center">
            <form method="dialog">
              <button
                onClick={() => {
                  btnOpenFeedbackLink();
                }}
                className="btn ml-2 transition active:scale-95 hover:shadow-lg px-4 py-3 border bg-restro-green hover:bg-restro-green-button-hover text-white rounded-xl"
              >
                {t('orders.open_in_new_tab')} <IconExternalLink stroke={iconStroke} />
              </button>
            </form>
          </div>
          </div>
      </dialog>
      {/* dialog: complete order */}

    </Page>
  );
}
