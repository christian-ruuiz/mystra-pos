
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IconArmchair2,
  IconLayoutGrid,
  IconMap2,
  IconMinus,
  IconPlus,
  IconTrash,
  IconX,
  IconChefHat,
  IconToolsKitchen2,
  IconRefresh,
  IconQrcode,
  IconCalendarPlus,
} from "@tabler/icons-react";
import Page from "../components/Page";
import {
  addNewStoreTable,
  deleteTable,
  updateStoreTable,
  useStoreTables,
  useStoreSettings,
} from "../controllers/settings.controller";
import { getOrders } from "../controllers/orders.controller";
import { addReservation, useReservations } from "../controllers/reservations.controller";
import { getUserDetailsInLocalStorage } from "../helpers/UserDetails";
import { toast } from "react-hot-toast";
import { mutate } from "swr";
import QRCode from "qrcode";
import { getTableQRMenuLink } from "../helpers/QRMenuHelper";

const STORAGE_PREFIX = "restropro-floorplan-v3";

const ZONES = [
  { id: "interior", label: "Interior" },
  { id: "terraza", label: "Terraza" },
];

const DEFAULT_ROOM = {
  width: 12,
  height: 8,
};

const DEFAULT_FIXTURES = {
  bar: {
    x: 70,
    y: 18,
    width: 190,
    height: 70,
    rotation: 0,
  },
  kitchen: {
    x: 20,
    y: 18,
    width: 150,
    height: 100,
    rotation: 0,
  },
};

const clamp = (value, min, max) =>
  Math.min(max, Math.max(min, value));

const isOutdoorFloor = (floor) =>
  /terraza|exterior|outdoor|outside/i.test(String(floor || ""));

function getStorageKey() {
  const user = getUserDetailsInLocalStorage();
  return `${STORAGE_PREFIX}:${user?.tenant_id || "default"}`;
}

function readLayout() {
  try {
    return JSON.parse(localStorage.getItem(getStorageKey()) || "{}");
  } catch {
    return {};
  }
}

function getDefaultPosition(index) {
  return {
    x: 15 + (index % 5) * 18,
    y: 45 + Math.floor(index / 5) * 22,
    shape: "round",
    width: 100,
    height: 100,
    manualStatus: "",
  };
}

function parseReservationDate(value) {
  if (!value) return null;
  const normalized = typeof value === "string" ? value.replace(" ", "T") : value;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatReservationTime(value) {
  return value.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

function formatReservationDay(value) {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(value, today)) return "Hoy";
  if (sameDay(value, tomorrow)) return "Mañana";
  return value.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
}

export default function TablesPage() {
  const navigate = useNavigate();

  const { data: storeSettings } = useStoreSettings();

  // El filtro "all" usa el comportamiento por defecto del backend y devuelve todas las reservas.
  const { data: reservationsData } = useReservations({ type: "all" });

  const {
    data: storeTables = [],
    error,
    isLoading,
    APIURL,
  } = useStoreTables();

  const [zone, setZone] = useState("interior");
  const [layout, setLayout] = useState(readLayout);

  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showRoomSettings, setShowRoomSettings] = useState(false);
  const [showReservation, setShowReservation] = useState(false);
  const [reservationName, setReservationName] = useState("");
  const [reservationDate, setReservationDate] = useState("");
  const [reservationPeople, setReservationPeople] = useState(2);
  const [reservationNotes, setReservationNotes] = useState("");
  const [searchingCustomers, setSearchingCustomers] = useState(false);
  const [savingReservation, setSavingReservation] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newCapacity, setNewCapacity] = useState(4);

  const [capacityDraft, setCapacityDraft] = useState(4);
  const [savingCapacity, setSavingCapacity] = useState(false);
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef(null);
  const interactionRef = useRef(null);

  const visibleTables = useMemo(() => {
    return (storeTables || []).filter((table) =>
      zone === "terraza"
        ? isOutdoorFloor(table.floor)
        : !isOutdoorFloor(table.floor)
    );
  }, [storeTables, zone]);

  const selectedTable = selected?.type === "table"
    ? visibleTables.find(
        (table) => String(table.id) === String(selected.id)
      ) || null
    : null;

  const selectedFixture = selected?.type === "fixture"
    ? selected.id
    : null;

  const settings = layout.__settings?.[zone] || {};

  const room = {
    ...DEFAULT_ROOM,
    ...(settings.room || {}),
  };

  const fixtures = {
    ...DEFAULT_FIXTURES,
    ...(settings.fixtures || {}),
  };

  const activeOrdersByTable = useMemo(() => {
    const result = {};

    (orders || []).forEach((group) => {
      if (group?.table_id == null) return;

      const groupOrders = Array.isArray(group.orders)
        ? group.orders
        : [];

      const hasUnpaid = groupOrders.some(
        (order) =>
          String(order.payment_status || "").toLowerCase() !== "paid"
      );

      if (hasUnpaid || groupOrders.length === 0) {
        result[String(group.table_id)] = group;
      }
    });

    return result;
  }, [orders]);

  const upcomingReservationsByTable = useMemo(() => {
    const grouped = {};
    const now = Date.now();
    const rows = Array.isArray(reservationsData)
      ? reservationsData
      : Array.isArray(reservationsData?.reservations)
        ? reservationsData.reservations
        : Array.isArray(reservationsData?.data)
          ? reservationsData.data
          : Array.isArray(reservationsData?.data?.reservations)
            ? reservationsData.data.reservations
            : [];

    rows.forEach((reservation) => {
      if (!reservation?.table_id) return;
      const reservationStatus = String(reservation.status || "").trim().toLowerCase();
      if (["cancelled", "canceled", "deleted", "cancelada", "anulada"].includes(reservationStatus)) return;
      const date = parseReservationDate(reservation.date);
      if (!date || date.getTime() < now) return;
      const key = String(reservation.table_id);
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push({ ...reservation, _date: date });
    });

    Object.values(grouped).forEach((items) => items.sort((a, b) => a._date - b._date));
    return grouped;
  }, [reservationsData]);

  const getUpcomingReservations = (table) =>
    upcomingReservationsByTable[String(table?.id)] || [];

  useEffect(() => {
    setCapacityDraft(
      Number(selectedTable?.seating_capacity || 4)
    );
  }, [selectedTable?.id, selectedTable?.seating_capacity]);

  useEffect(() => {
    if (!storeTables?.length) return;

    setLayout((previous) => {
      const next = { ...previous };
      let changed = false;

      storeTables.forEach((table) => {
        if (!next[table.id]) {
          const sameZone = storeTables.filter(
            (item) =>
              isOutdoorFloor(item.floor) === isOutdoorFloor(table.floor)
          );

          const index = sameZone.findIndex(
            (item) => String(item.id) === String(table.id)
          );

          next[table.id] = getDefaultPosition(index);
          changed = true;
        }
      });

      return changed ? next : previous;
    });
  }, [storeTables]);

  useEffect(() => {
    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(layout));
    } catch (error) {
      console.warn("No se pudo guardar el plano", error);
    }
  }, [layout]);

  const loadOrders = useCallback(async () => {
    try {
      const response = await getOrders();

      if (response?.status === 200) {
        setOrders(response.data || []);
      }
    } catch (error) {
      console.warn("No se pudieron cargar los pedidos", error);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Mantiene visibles los cambios de reservas sin tener que recargar la página.
  useEffect(() => {
    const refreshReservations = () => {
      mutate((key) => typeof key === "string" && key.startsWith("/reservations?"), undefined, { revalidate: true });
    };
    const interval = setInterval(refreshReservations, 30000);
    return () => clearInterval(interval);
  }, []);

  const updateTableLayout = (id, patch) => {
    setLayout((previous) => ({
      ...previous,
      [id]: {
        ...getDefaultPosition(0),
        ...previous[id],
        ...patch,
      },
    }));
  };

  const updateZoneSettings = (patch) => {
    setLayout((previous) => {
      const current = previous.__settings || {};
      const currentZone = current[zone] || {};

      return {
        ...previous,
        __settings: {
          ...current,
          [zone]: {
            ...currentZone,
            ...patch,
          },
        },
      };
    });
  };

  const updateRoom = (patch) => {
    updateZoneSettings({
      room: {
        ...room,
        ...patch,
      },
    });
  };

  const updateFixture = (id, patch) => {
    updateZoneSettings({
      fixtures: {
        ...fixtures,
        [id]: {
          ...fixtures[id],
          ...patch,
        },
      },
    });
  };

  const getTableStatus = (table) => {
    if (activeOrdersByTable[String(table.id)]) {
      return "occupied";
    }

    const manual = layout[table.id]?.manualStatus || "";

    if (manual === "cleaning") return "cleaning";
    if (manual === "occupied") return "occupied";

    return "free";
  };

  const statusStyles = {
    free: {
      label: "Libre",
      dot: "bg-emerald-400",
      shell: "border-emerald-500/60 bg-emerald-500/10 text-emerald-400",
    },
    occupied: {
      label: "Ocupada",
      dot: "bg-rose-400",
      shell: "border-rose-500/60 bg-rose-500/15 text-rose-300",
    },
    cleaning: {
      label: "Limpieza",
      dot: "bg-amber-400",
      shell: "border-amber-500/60 bg-amber-500/15 text-amber-300",
    },
  };

  const startInteraction = (event, target, action = "move", direction = null) => {
    if (!isEditing || (event.button != null && event.button !== 0)) return;

    event.preventDefault();
    event.stopPropagation();

    const rect = canvasRef.current?.getBoundingClientRect();

    if (!rect) return;

    const isTable = target.type === "table";

    const current = isTable
      ? layout[target.id] || getDefaultPosition(0)
      : fixtures[target.id];

    try {
      event.currentTarget?.setPointerCapture?.(event.pointerId);
    } catch {}

    interactionRef.current = {
      ...target,
      action,
      direction,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rect,
      originX: current.x,
      originY: current.y,
      originWidth: current.width,
      originHeight: current.height,
      moved: false,
    };

    setSelected(target);
  };

  const handlePointerMove = (event) => {
    const interaction = interactionRef.current;

    if (!interaction) return;
    if (interaction.pointerId !== event.pointerId) return;

    const {
      type,
      id,
      action,
      direction,
      rect,
      startX,
      startY,
      originX,
      originY,
      originWidth,
      originHeight,
    } = interaction;

    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (Math.abs(dx) + Math.abs(dy) > 2) {
      interaction.moved = true;
    }

    if (!interaction.moved) return;

    if (action === "move") {
      const currentWidth = (type === "table" ? (layout[id]?.width || 100) : fixtures[id]?.width || 100) / (room.width * 100) * 100;
      const currentHeight = (type === "table" ? (layout[id]?.height || 100) : fixtures[id]?.height || 100) / (room.height * 100) * 100;
      const x = clamp(originX + (dx / rect.width) * 100, currentWidth / 2, 100 - currentWidth / 2);
      const y = clamp(originY + (dy / rect.height) * 100, currentHeight / 2, 100 - currentHeight / 2);

      if (type === "table") {
        updateTableLayout(id, { x, y });
      } else {
        updateFixture(id, { x, y });
      }

      return;
    }

    if (action === "resize") {
      const signX = direction.includes("right") ? 1 : -1;
      const signY = direction.includes("bottom") ? 1 : -1;

      // Dimensiones almacenadas en centimetros: 100 unidades equivalen a 1 metro.
      const deltaWidth = (dx / rect.width) * room.width * 100;
      const deltaHeight = (dy / rect.height) * room.height * 100;
      let width = clamp(originWidth + deltaWidth * signX, 30, room.width * 100);
      let height = clamp(originHeight + deltaHeight * signY, 30, room.height * 100);

      const x = clamp(
        originX + (dx / rect.width) * 50,
        3,
        97
      );

      const y = clamp(
        originY + (dy / rect.height) * 50,
        5,
        95
      );

      if (type === "table") {
        const currentShape = layout[id]?.shape || "round";

        if (currentShape === "round") {
          const size = Math.max(width, height);
          width = size;
          height = size;
        }

        updateTableLayout(id, {
          x,
          y,
          width,
          height,
        });
      } else {
        updateFixture(id, {
          x,
          y,
          width,
          height,
        });
      }
    }
  };

  const finishInteraction = (event) => {
    const interaction = interactionRef.current;

    if (!interaction) return;
    if (
      event?.pointerId != null &&
      interaction.pointerId !== event.pointerId
    ) return;

    interactionRef.current = null;
  };

  const handleAddTable = async () => {
    const title = newTitle.trim();

    if (!title) {
      toast.error("Pon un nombre a la mesa.");
      return;
    }

    if (Number(newCapacity) < 1) {
      toast.error("La capacidad debe ser de al menos una persona.");
      return;
    }

    setSaving(true);

    try {
      const response = await addNewStoreTable(
        title,
        zone === "terraza" ? "Terraza" : "Interior",
        Number(newCapacity)
      );

      if (response?.status === 200) {
        await mutate(APIURL);

        setNewTitle("");
        setNewCapacity(4);
        setShowAdd(false);

        toast.success("Mesa creada.");
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
        "No se ha podido crear la mesa."
      );
    } finally {
      setSaving(false);
    }
  };

  const openReservationForm = () => {
    setReservationName("");
    setReservationPeople(Math.min(2, Number(selectedTable?.seating_capacity || 2)) || 1);
    setReservationNotes("");
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    setReservationDate(now.toISOString().slice(0, 16));
    setShowReservation(true);
  };

  const handleCreateReservation = async () => {
    if (!selectedTable) return;
    const customerName = reservationName.trim();
    if (!customerName) {
      toast.error("Introduce el nombre de la reserva.");
      return;
    }
    if (!reservationDate) {
      toast.error("Selecciona la fecha y hora de la reserva.");
      return;
    }
    if (Number(reservationPeople) < 1) {
      toast.error("Indica cuántas personas asistirán.");
      return;
    }

    setSavingReservation(true);
    try {
      const response = await addReservation(
        null,
        reservationDate,
        selectedTable.id,
        "booked",
        reservationNotes.trim() || null,
        Number(reservationPeople),
        customerName
      );

      if (response?.status === 200) {
        await mutate(
          (key) => typeof key === "string" && key.startsWith("/reservations"),
          undefined,
          { revalidate: true }
        );
        toast.success(response.data?.message || `Reserva creada para ${selectedTable.table_title}.`);
        setShowReservation(false);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "No se ha podido crear la reserva.");
    } finally {
      setSavingReservation(false);
    }
  };

  const handleDownloadTableQR = async (table) => {
    try {
      if (!storeSettings?.isQRMenuEnabled) {
        toast.error("Activa primero el menú QR en los ajustes del local.");
        return;
      }

      const qrCode = storeSettings?.uniqueQRCode;
      const encryptedTableId = table?.encrypted_id;
      if (!qrCode || !encryptedTableId) {
        toast.error("No se ha podido generar el QR de esta mesa. Comprueba la configuración del menú QR.");
        return;
      }

      const tableUrl = getTableQRMenuLink(qrCode, encryptedTableId);
      const qrDataUrl = await QRCode.toDataURL(tableUrl, {
        width: 1200,
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: "#111111", light: "#FFFFFF" },
      });

      const link = document.createElement("a");
      const safeName = String(table.table_title || `mesa-${table.id}`)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase();
      link.href = qrDataUrl;
      link.download = `${safeName || `mesa-${table.id}`}-qr.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("QR de la mesa descargado.");
    } catch (error) {
      console.error("Error al generar el QR de la mesa:", error);
      toast.error("No se ha podido descargar el QR de la mesa.");
    }
  };

  const handleDeleteTable = async (table) => {
    if (
      !window.confirm(
        `¿Eliminar ${table.table_title}?`
      )
    ) return;

    try {
      await deleteTable(table.id);

      setLayout((previous) => {
        const next = { ...previous };
        delete next[table.id];
        return next;
      });

      setSelected(null);

      await mutate(APIURL);

      toast.success("Mesa eliminada.");
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
        "No se ha podido eliminar la mesa."
      );
    }
  };

  const saveCapacity = async () => {
    if (!selectedTable) return;

    const capacity = Number(capacityDraft);

    if (
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 50
    ) {
      toast.error("Introduce un número entre 1 y 50.");
      return;
    }

    if (
      capacity === Number(selectedTable.seating_capacity)
    ) return;

    setSavingCapacity(true);

    try {
      const response = await updateStoreTable(
        selectedTable.id,
        selectedTable.table_title,
        selectedTable.floor,
        capacity
      );

      if (response?.status === 200) {
        await mutate(APIURL);
        toast.success("Capacidad actualizada.");
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
        "No se ha podido actualizar la capacidad."
      );
    } finally {
      setSavingCapacity(false);
    }
  };

  const changeCapacity = (amount) => {
    setCapacityDraft((value) =>
      clamp(Number(value || 1) + amount, 1, 50)
    );
  };

  const changeStatus = (status) => {
    if (!selectedTable) return;

    updateTableLayout(selectedTable.id, {
      manualStatus: status,
    });
  };

  const occupiedCount = visibleTables.filter(
    (table) => getTableStatus(table) === "occupied"
  ).length;

  const freeCount = visibleTables.filter(
    (table) => getTableStatus(table) === "free"
  ).length;

  const cleaningCount = visibleTables.filter(
    (table) => getTableStatus(table) === "cleaning"
  ).length;

  const renderResizeHandles = (target) => {
    if (!isEditing) return null;

    return (
      <>
        {[
          "top-left",
          "top-right",
          "bottom-left",
          "bottom-right",
        ].map((direction) => {
          const positions = {
            "top-left": "-left-2 -top-2 cursor-nwse-resize",
            "top-right": "-right-2 -top-2 cursor-nesw-resize",
            "bottom-left": "-left-2 -bottom-2 cursor-nesw-resize",
            "bottom-right": "-right-2 -bottom-2 cursor-nwse-resize",
          };

          return (
            <span
              key={direction}
              onPointerDown={(event) =>
                startInteraction(
                  event,
                  target,
                  "resize",
                  direction
                )
              }
              className={`absolute z-30 h-4 w-4 rounded-full border-2 border-white bg-emerald-500 shadow-lg ${positions[direction]}`}
            />
          );
        })}
      </>
    );
  };

  if (isLoading) {
    return (
      <Page className="flex h-[calc(100dvh-161px)] items-center justify-center overflow-hidden md:h-[calc(100dvh-65px)]">
        Cargando plano de mesas…
      </Page>
    );
  }

  if (error) {
    return (
      <Page className="flex h-[calc(100dvh-161px)] items-center justify-center overflow-hidden md:h-[calc(100dvh-65px)]">
        No se han podido cargar las mesas.
      </Page>
    );
  }

  return (
    <Page className="flex h-[calc(100dvh-161px)] min-h-0 flex-col gap-2 overflow-hidden px-3 py-2 md:h-[calc(100dvh-65px)] md:gap-3 md:px-5 md:py-3">
      {/* CABECERA COMPACTA */}
      <header className="flex shrink-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-gray-500 md:text-xs">
            <IconMap2 size={14} />
            Operaciones / Sala
          </div>
          <h1 className="truncate text-lg font-semibold leading-tight tracking-tight md:text-2xl">
            Plano del local
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <button
            onClick={() => {
              loadOrders();
              mutate(APIURL);
            }}
            title="Actualizar mesas y pedidos"
            aria-label="Actualizar"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-restro-border-green bg-restro-gray/60 hover:bg-restro-button-hover md:w-auto md:px-3"
          >
            <IconRefresh size={17} />
            <span className="ml-1.5 hidden text-sm md:inline">Actualizar</span>
          </button>

          {isEditing && (
            <>
              <button
                onClick={() => setShowRoomSettings(true)}
                className="h-9 rounded-xl border border-restro-border-green px-2.5 text-xs font-medium hover:bg-restro-button-hover md:px-3 md:text-sm"
              >
                Ajustar local
              </button>
              <button
                onClick={() => setShowAdd(true)}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-restro-green px-3 text-xs font-semibold text-white md:text-sm"
              >
                <IconPlus size={16} />
                <span className="hidden sm:inline">Añadir mesa</span>
                <span className="sm:hidden">Añadir</span>
              </button>
            </>
          )}

          <button
            onClick={() => {
              if (isEditing) {
                setSelected(null);
                setShowRoomSettings(false);
                setShowAdd(false);
              }
              setIsEditing((value) => !value);
            }}
            className={`h-9 rounded-xl px-3 text-xs font-semibold md:px-4 md:text-sm ${
              isEditing
                ? "bg-white text-black"
                : "border border-restro-border-green bg-restro-gray"
            }`}
          >
            {isEditing ? "Guardar" : "Editar plano"}
          </button>
        </div>
      </header>

      {/* ESTADOS Y ZONAS EN UNA SOLA FILA */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {[
            ["Libres", freeCount, "bg-emerald-400"],
            ["Ocupadas", occupiedCount, "bg-rose-400"],
            ["Limpieza", cleaningCount, "bg-amber-400"],
          ].map(([label, count, dot]) => (
            <div
              key={label}
              className="flex h-8 items-center gap-1.5 rounded-xl border border-restro-border-green bg-restro-card-bg/60 px-2 sm:px-2.5"
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
              <span className="text-[10px] text-gray-500 sm:text-xs">{label}</span>
              <span className="text-xs font-bold tabular-nums sm:text-sm">{count}</span>
            </div>
          ))}
        </div>

        <div className="flex shrink-0 rounded-xl border border-restro-border-green bg-restro-gray/70 p-0.5">
          {ZONES.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setZone(item.id);
                setSelected(null);
                setShowRoomSettings(false);
              }}
              className={`h-8 rounded-lg px-2.5 text-[11px] font-semibold sm:px-4 sm:text-sm ${
                zone === item.id
                  ? "bg-restro-green text-white"
                  : "text-gray-500 hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* PLANO: OCUPA TODO EL ESPACIO RESTANTE, SIN SCROLL EXTERIOR */}
      <div className="relative flex min-h-0 flex-1 gap-3 overflow-hidden">
        <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black p-2 shadow-inner md:p-3">
          <div
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerUp={finishInteraction}
            onPointerCancel={finishInteraction}
            className="relative h-full w-auto max-h-full max-w-full overflow-hidden rounded-2xl border border-white/10 bg-black touch-none select-none"
            style={{
              aspectRatio: `${room.width} / ${room.height}`,
              backgroundColor: "#000000",
              backgroundImage: isEditing
                ? "linear-gradient(rgba(255,255,255,.075) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.075) 1px, transparent 1px)"
                : "none",
              backgroundSize: "24px 24px",
            }}
          >
            <div className={`pointer-events-none absolute inset-[1.5%] rounded-xl border ${isEditing ? "border-dashed border-white/20" : "border-white/10"}`} />

            {/* BARRA Y COCINA: SOLO EN INTERIOR */}
            {zone === "interior" && ["bar", "kitchen"].map((id) => {
              const fixture = fixtures[id];
              const isBar = id === "bar";
              const target = { type: "fixture", id };
              const isSelected = selectedFixture === id;

              return (
                <div
                  key={id}
                  onPointerDown={(event) => startInteraction(event, target)}
                  onClick={() => {
                    if (isEditing) setSelected(target);
                  }}
                  style={{
                    left: `${fixture.x}%`,
                    top: `${fixture.y}%`,
                    width: `${(fixture.width / (room.width * 100)) * 100}%`,
                    height: `${(fixture.height / (room.height * 100)) * 100}%`,
                    minWidth: "42px",
                    minHeight: "36px",
                    touchAction: "none",
                  }}
                  className={`absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-xl border-2 ${
                    isBar
                      ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                      : "border-sky-400/50 bg-sky-500/15 text-sky-200"
                  } ${isSelected ? "ring-4 ring-white/20" : ""} ${isEditing ? "cursor-move" : "cursor-default"}`}
                >
                  {isBar ? <IconToolsKitchen2 size={22} /> : <IconChefHat size={22} />}
                  <span className="text-xs font-semibold">{isBar ? "BARRA" : "COCINA"}</span>
                  {isEditing && renderResizeHandles(target)}
                </div>
              );
            })}

            {/* MESAS */}
            {visibleTables.map((table) => {
              const position = layout[table.id] || getDefaultPosition(0);
              const status = getTableStatus(table);
              const style = statusStyles[status];
              const target = { type: "table", id: table.id };
              const isSelected =
                selected?.type === "table" &&
                String(selected.id) === String(table.id);
              const shapeClass =
                position.shape === "square"
                  ? "rounded-2xl"
                  : position.shape === "rectangle"
                    ? "rounded-xl"
                    : "rounded-full";

              return (
                <div
                  key={table.id}
                  onPointerDown={(event) => startInteraction(event, target)}
                  onClick={() => setSelected(target)}
                  style={{
                    left: `${position.x}%`,
                    top: `${position.y}%`,
                    width: `${((position.width || 100) / (room.width * 100)) * 100}%`,
                    height: `${((position.height || 100) / (room.height * 100)) * 100}%`,
                    minWidth: "48px",
                    minHeight: "48px",
                    touchAction: "none",
                  }}
                  className={`absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1 border-2 ${shapeClass} ${style.shell} ${isSelected ? "ring-4 ring-white/25" : "shadow-xl"} ${isEditing ? "cursor-move" : "cursor-pointer"}`}
                >
                  <span className="max-w-[90%] truncate px-1 text-xs font-bold">{table.table_title}</span>
                  <IconArmchair2 size={20} />
                  <span className="text-[10px] opacity-70">{table.seating_capacity} personas</span>
                  <span className={`absolute right-2 top-2 h-2 w-2 rounded-full ${style.dot}`} />
                  {getUpcomingReservations(table)[0] && (() => {
                    const nextReservation = getUpcomingReservations(table)[0];
                    const minutesUntil = Math.max(0, Math.round((nextReservation._date.getTime() - Date.now()) / 60000));
                    const urgent = minutesUntil <= 60;
                    return (
                      <span
                        title={`${nextReservation.customer_name || "Reserva"} · ${formatReservationDay(nextReservation._date)} ${formatReservationTime(nextReservation._date)} · ${nextReservation.people_count || "?"} personas`}
                        className={`absolute -top-3 left-1/2 z-30 max-w-[90%] -translate-x-1/2 truncate rounded-full border px-2 py-0.5 text-[9px] font-bold shadow-lg ${urgent ? "border-rose-400/40 bg-rose-500 text-white" : "border-amber-300/30 bg-amber-400 text-black"}`}
                      >
                        {formatReservationTime(nextReservation._date)} · {nextReservation.people_count || "?"}p
                      </span>
                    );
                  })()}
                  {isEditing && renderResizeHandles(target)}
                </div>
              );
            })}

            {visibleTables.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center p-5 text-center">
                <div>
                  <IconLayoutGrid size={32} className="mx-auto text-white/30" />
                  <p className="mt-2 text-sm font-semibold text-white/80">No hay mesas en esta zona</p>
                  {isEditing ? (
                    <button
                      onClick={() => setShowAdd(true)}
                      className="mt-3 rounded-xl bg-restro-green px-4 py-2 text-sm font-semibold text-white"
                    >
                      Añadir primera mesa
                    </button>
                  ) : (
                    <p className="mt-1 text-xs text-white/40">Activa Editar plano para añadir mesas.</p>
                  )}
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-2 left-3 text-[9px] uppercase tracking-widest text-white/30 sm:text-[10px]">
              {room.width} m × {room.height} m · {visibleTables.length} mesas
            </div>
          </div>
        </div>

        {/* PANEL: LATERAL EN TABLET/PC; TARJETA FLOTANTE EN MÓVIL */}
        <aside
          className={`${selected ? "flex" : "hidden md:flex"} absolute inset-2 z-30 flex-col overflow-hidden rounded-3xl border border-restro-border-green bg-restro-card-bg/95 p-3 shadow-2xl backdrop-blur-xl lg:static lg:max-h-full lg:w-[270px] lg:shrink-0 lg:overflow-hidden lg:p-4 xl:w-[300px] 2xl:w-[320px]`}
        >
          {selectedTable ? (
            <>
              <div className="flex shrink-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-widest text-gray-500">
                    {isEditing ? "Editar mesa" : "Mesa seleccionada"}
                  </p>
                  <h2 className="truncate text-lg font-semibold">{selectedTable.table_title}</h2>
                  <p className="text-xs text-gray-500">
                    {selectedTable.floor} · {selectedTable.seating_capacity} personas
                  </p>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-1.5 hover:bg-restro-button-hover"
                  aria-label="Cerrar"
                >
                  <IconX size={18} />
                </button>
              </div>

              {!isEditing ? (
                <div className="mt-3 flex min-h-0 flex-col gap-3">
                  <div className="flex items-center gap-3 rounded-2xl border border-restro-border-green bg-black/20 p-3">
                    <span className={`h-3 w-3 rounded-full ${statusStyles[getTableStatus(selectedTable)].dot}`} />
                    <div className="min-w-0">
                      <p className="text-[10px] text-gray-500">Estado actual</p>
                      <p className="text-sm font-semibold">{statusStyles[getTableStatus(selectedTable)].label}</p>
                    </div>
                    {activeOrdersByTable[String(selectedTable.id)] && (
                      <span className="ml-auto rounded-full bg-rose-500/10 px-2 py-1 text-[9px] font-semibold text-rose-300">CON PEDIDO</span>
                    )}
                  </div>

                  <section className="shrink-0 rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-400/[0.09] to-transparent p-3">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <IconCalendarPlus size={15} className="shrink-0 text-amber-300" />
                        <p className="truncate text-[10px] font-bold uppercase tracking-widest text-amber-200">Próximas reservas</p>
                      </div>
                      <span className="shrink-0 rounded-full border border-amber-300/15 bg-amber-300/10 px-2 py-0.5 text-[9px] font-bold tabular-nums text-amber-100">
                        {getUpcomingReservations(selectedTable).length}
                      </span>
                    </div>
                    {getUpcomingReservations(selectedTable).length > 0 ? (
                      <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                        {getUpcomingReservations(selectedTable).map((reservation, index) => {
                          const minutesUntil = Math.max(0, Math.round((reservation._date.getTime() - Date.now()) / 60000));
                          const urgent = minutesUntil <= 60;
                          const dayLabel = formatReservationDay(reservation._date);
                          return (
                            <article key={reservation.id || reservation.unique_code || `${reservation.table_id}-${reservation.date}-${index}`} className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-black/20 px-2.5 py-2">
                              <div className={`flex h-9 w-1 shrink-0 rounded-full ${urgent ? "bg-rose-400" : "bg-amber-300/70"}`} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[11px] font-semibold text-restro-text">{reservation.customer_name || reservation.name || "Sin nombre"}</p>
                                <p className="mt-0.5 truncate text-[9px] text-gray-400">{dayLabel} · {reservation.people_count || reservation.peopleCount || "?"} personas</p>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className={`text-xs font-bold tabular-nums ${urgent ? "text-rose-300" : "text-amber-200"}`}>{formatReservationTime(reservation._date)}</p>
                                <p className="mt-0.5 text-[8px] uppercase tracking-wide text-gray-500">{minutesUntil < 60 ? `En ${minutesUntil} min` : minutesUntil < 1440 ? `En ${Math.floor(minutesUntil / 60)} h` : dayLabel}</p>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-white/10 bg-black/10 px-3 py-3 text-center">
                        <p className="text-[10px] font-medium text-gray-400">No hay reservas próximas</p>
                        <p className="mt-0.5 text-[9px] text-gray-600">Esta mesa está libre de reservas futuras</p>
                      </div>
                    )}
                  </section>

                  <button
                    onClick={() => navigate("/dashboard/pos", {
                      state: {
                        selectedTableId: String(selectedTable.id),
                        selectedDiningOption: "dinein",
                      },
                    })}
                    className="w-full rounded-xl bg-restro-green px-3 py-3 text-sm font-semibold text-white transition hover:brightness-110"
                  >
                    {activeOrdersByTable[String(selectedTable.id)] ? "Continuar pedido" : "Abrir mesa / Nuevo pedido"}
                  </button>

                  <button
                    onClick={openReservationForm}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/15"
                  >
                    <IconCalendarPlus size={17} />
                    Reservar esta mesa
                  </button>

                  <button
                    onClick={() => handleDownloadTableQR(selectedTable)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-restro-border-green bg-white/[0.03] px-3 py-2.5 text-xs font-semibold text-restro-text transition hover:bg-white/[0.07]"
                  >
                    <IconQrcode size={17} />
                    Descargar QR de la mesa
                  </button>

                  <div className="border-t border-restro-border-green pt-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-gray-500">Acciones rápidas</p>
                    <div className="grid grid-cols-2 gap-2">
                      {getTableStatus(selectedTable) !== "free" ? (
                        <button
                          onClick={() => changeStatus("")}
                          disabled={!!activeOrdersByTable[String(selectedTable.id)]}
                          className="rounded-xl border border-emerald-500/30 px-2 py-2.5 text-xs font-medium text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                        >Marcar libre</button>
                      ) : (
                        <button
                          onClick={() => changeStatus("occupied")}
                          className="rounded-xl border border-rose-500/30 px-2 py-2.5 text-xs font-medium text-rose-300"
                        >Marcar ocupada</button>
                      )}
                      <button
                        onClick={() => changeStatus(getTableStatus(selectedTable) === "cleaning" ? "" : "cleaning")}
                        disabled={!!activeOrdersByTable[String(selectedTable.id)]}
                        className="rounded-xl border border-amber-500/30 px-2 py-2.5 text-xs font-medium text-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                      >{getTableStatus(selectedTable) === "cleaning" ? "Quitar limpieza" : "En limpieza"}</button>
                    </div>
                    {!!activeOrdersByTable[String(selectedTable.id)] && (
                      <p className="mt-2 text-[10px] text-gray-500">Para liberar esta mesa, primero termina o cobra el pedido desde el TPV.</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex min-h-0 flex-col gap-3">
                  <div className="rounded-2xl border border-restro-border-green p-3">
                    <p className="text-xs font-semibold">Capacidad</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button onClick={() => changeCapacity(-1)} className="h-9 w-9 rounded-xl border border-restro-border-green"><IconMinus size={16} className="mx-auto" /></button>
                      <input
                        type="number" min="1" max="50" value={capacityDraft}
                        onChange={(event) => setCapacityDraft(event.target.value)}
                        className="h-9 w-20 rounded-xl border border-restro-border-green bg-restro-gray text-center text-sm font-semibold"
                      />
                      <button onClick={() => changeCapacity(1)} className="h-9 w-9 rounded-xl border border-restro-border-green"><IconPlus size={16} className="mx-auto" /></button>
                    </div>
                    <button
                      disabled={savingCapacity || Number(capacityDraft) === Number(selectedTable.seating_capacity)}
                      onClick={saveCapacity}
                      className="mt-2 w-full rounded-xl bg-restro-green px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                    >{savingCapacity ? "Guardando…" : "Guardar capacidad"}</button>
                  </div>

                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-gray-500">Forma de mesa</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {["round", "square", "rectangle"].map((shape) => (
                        <button
                          key={shape}
                          onClick={() => updateTableLayout(selectedTable.id, {
                            shape, width: shape === "rectangle" ? 140 : 100, height: 100,
                          })}
                          className={`rounded-xl border px-1.5 py-2 text-[10px] ${layout[selectedTable.id]?.shape === shape ? "border-restro-green bg-restro-green/10 text-restro-green" : "border-restro-border-green"}`}
                        >
                          <span className={`mx-auto mb-1.5 block h-5 border-2 border-current ${shape === "round" ? "w-5 rounded-full" : shape === "square" ? "w-5 rounded-md" : "w-8 rounded-md"}`} />
                          {shape === "round" ? "Redonda" : shape === "square" ? "Cuadrada" : "Rectangular"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-gray-500">Dimensiones · metros</p>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] text-gray-500">Ancho
                        <input type="number" min="0.3" max={room.width} step="0.1"
                          value={((layout[selectedTable.id]?.width || 100) / 100).toFixed(2)}
                          onChange={(event) => {
                            const value = Math.max(30, Math.min(room.width * 100, Number(event.target.value || 0.3) * 100));
                            updateTableLayout(selectedTable.id, { width: value, ...(layout[selectedTable.id]?.shape === "round" ? { height: value } : {}) });
                          }}
                          className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-2 py-2 text-xs" />
                      </label>
                      <label className="text-[10px] text-gray-500">Alto
                        <input type="number" min="0.3" max={room.height} step="0.1"
                          value={((layout[selectedTable.id]?.height || 100) / 100).toFixed(2)}
                          disabled={layout[selectedTable.id]?.shape === "round"}
                          onChange={(event) => updateTableLayout(selectedTable.id, { height: Math.max(30, Math.min(room.height * 100, Number(event.target.value || 0.3) * 100)) })}
                          className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-2 py-2 text-xs disabled:opacity-40" />
                      </label>
                    </div>
                  </div>

                  <button onClick={() => handleDeleteTable(selectedTable)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 px-3 py-2 text-xs text-rose-400">
                    <IconTrash size={15} /> Eliminar mesa
                  </button>
                </div>
              )}
            </>
          ) : selectedFixture && isEditing && zone === "interior" ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-gray-500">Elemento seleccionado</p>
                  <h2 className="text-lg font-semibold">{selectedFixture === "bar" ? "Barra" : "Cocina"}</h2>
                </div>
                <button onClick={() => setSelected(null)} className="rounded-lg p-1.5 hover:bg-restro-button-hover" aria-label="Cerrar"><IconX size={18} /></button>
              </div>
              <p className="mt-2 text-xs text-gray-500">Arrastra para mover y usa las esquinas para cambiar el tamaño.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-[10px] text-gray-500">Ancho · m
                  <input type="number" min="0.3" max={room.width} step="0.1" value={(fixtures[selectedFixture].width / 100).toFixed(2)} onChange={(event) => updateFixture(selectedFixture, { width: Math.max(30, Math.min(room.width * 100, Number(event.target.value || 0.3) * 100)) })} className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-2 py-2 text-xs" />
                </label>
                <label className="text-[10px] text-gray-500">Alto · m
                  <input type="number" min="0.3" max={room.height} step="0.1" value={(fixtures[selectedFixture].height / 100).toFixed(2)} onChange={(event) => updateFixture(selectedFixture, { height: Math.max(30, Math.min(room.height * 100, Number(event.target.value || 0.3) * 100)) })} className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-2 py-2 text-xs" />
                </label>
              </div>
            </>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-restro-gray text-gray-500">
                <IconArmchair2 size={24} />
              </div>
              <h3 className="mt-3 text-sm font-semibold">{isEditing ? "Selecciona un elemento" : "Selecciona una mesa"}</h3>
              <p className="mt-1 max-w-[230px] text-xs text-gray-500">
                {isEditing
                  ? zone === "terraza"
                    ? "Arrastra las mesas para colocarlas y selecciona una para editarla."
                    : "Selecciona una mesa, la barra o la cocina para ajustar su distribución."
                  : "Toca una mesa para abrir el pedido y gestionar su estado."}
              </p>
              {isEditing && <p className="mt-2 text-[10px] text-amber-500">Arrastra para mover · esquinas para redimensionar</p>}
              <button onClick={() => setSelected(null)} className="mt-3 rounded-xl border border-restro-border-green px-3 py-1.5 text-xs md:hidden">Cerrar</button>
            </div>
          )}
        </aside>
      </div>

      {/* AJUSTES DEL LOCAL COMO MODAL: NO EMPUJA EL PLANO NI CREA SCROLL */}
      {showRoomSettings && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowRoomSettings(false);
          }}
        >
          <div className="w-full max-w-lg rounded-3xl border border-restro-border-green bg-restro-card-bg p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Configuración</p>
                <h2 className="text-xl font-semibold">Dimensiones del {zone === "terraza" ? "exterior" : "local"}</h2>
              </div>
              <button onClick={() => setShowRoomSettings(false)} className="rounded-lg p-2 hover:bg-restro-button-hover" aria-label="Cerrar"><IconX size={18} /></button>
            </div>

            <p className="mt-2 text-sm text-gray-500">Indica las medidas reales. El plano ajustará proporcionalmente las mesas.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs text-gray-500">Ancho · metros
                <input type="number" min="0.5" max="100" step="0.1" value={room.width} onChange={(event) => updateRoom({ width: Math.max(0.5, Math.min(100, Number(event.target.value) || 0.5)) })} className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 py-2.5 text-sm text-restro-text" />
              </label>
              <label className="text-xs text-gray-500">Largo · metros
                <input type="number" min="0.5" max="100" step="0.1" value={room.height} onChange={(event) => updateRoom({ height: Math.max(0.5, Math.min(100, Number(event.target.value) || 0.5)) })} className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 py-2.5 text-sm text-restro-text" />
              </label>
            </div>

            {zone === "interior" && (
              <div className="mt-4 border-t border-restro-border-green pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gray-500">Elementos del interior</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => updateFixture("bar", { x: 70, y: 18, width: 190, height: 70 })} className="rounded-xl border border-restro-border-green px-3 py-2.5 text-xs">Restablecer barra</button>
                  <button onClick={() => updateFixture("kitchen", { x: 20, y: 18, width: 150, height: 100 })} className="rounded-xl border border-restro-border-green px-3 py-2.5 text-xs">Restablecer cocina</button>
                </div>
              </div>
            )}

            <button onClick={() => setShowRoomSettings(false)} className="mt-5 w-full rounded-xl bg-restro-green px-4 py-3 text-sm font-semibold text-white">Listo</button>
          </div>
        </div>
      )}

      {/* MODAL RESERVAR MESA */}
      {showReservation && selectedTable && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingReservation) setShowReservation(false);
          }}
        >
          <div className="w-full max-w-md rounded-3xl border border-restro-border-green bg-restro-card-bg p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Nueva reserva</p>
                <h2 className="mt-1 text-xl font-semibold">{selectedTable.table_title}</h2>
                <p className="mt-1 text-xs text-gray-500">{selectedTable.floor} · Capacidad: {selectedTable.seating_capacity} personas</p>
              </div>
              <button onClick={() => setShowReservation(false)} disabled={savingReservation} className="rounded-lg p-2 hover:bg-restro-button-hover" aria-label="Cerrar"><IconX size={18} /></button>
            </div>

            <label className="mt-5 block text-xs font-medium text-gray-400">
              Nombre de la reserva
              <input
                autoFocus
                value={reservationName}
                onChange={(event) => setReservationName(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter") handleCreateReservation(); }}
                placeholder="Ej. Marta García"
                maxLength={100}
                className="mt-2 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 py-3 text-sm text-restro-text outline-none focus:border-restro-green"
              />
            </label>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs text-gray-400">Fecha y hora
                <input type="datetime-local" min={(() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })()} value={reservationDate} onChange={(event) => setReservationDate(event.target.value)} className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 py-3 text-sm text-restro-text" />
              </label>
              <label className="text-xs text-gray-400">Personas
                <input type="number" min="1" max={selectedTable.seating_capacity || 50} value={reservationPeople} onChange={(event) => setReservationPeople(event.target.value)} className="mt-1 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 py-3 text-sm text-restro-text" />
              </label>
            </div>
            <label className="mt-4 block text-xs text-gray-400">Notas (opcional)
              <textarea value={reservationNotes} onChange={(event) => setReservationNotes(event.target.value)} rows={2} placeholder="Alergias, trona, ocasión especial…" className="mt-1 w-full resize-none rounded-xl border border-restro-border-green bg-restro-gray px-3 py-3 text-sm text-restro-text outline-none" />
            </label>

            <div className="mt-5 flex gap-2">
              <button onClick={() => setShowReservation(false)} disabled={savingReservation} className="flex-1 rounded-xl border border-restro-border-green px-4 py-3 text-sm">Cancelar</button>
              <button onClick={handleCreateReservation} disabled={savingReservation || !reservationName.trim()} className="flex-1 rounded-xl bg-restro-green px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{savingReservation ? "Guardando…" : "Confirmar reserva"}</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NUEVA MESA */}
      {showAdd && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowAdd(false);
          }}
        >
          <div className="w-full max-w-md rounded-3xl border border-restro-border-green bg-restro-card-bg p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500">Nueva mesa</p>
                <h2 className="mt-1 text-xl font-semibold">Añadir al plano</h2>
              </div>
              <button onClick={() => setShowAdd(false)} className="rounded-lg p-2 hover:bg-restro-button-hover" aria-label="Cerrar"><IconX size={18} /></button>
            </div>

            <label className="mt-5 block text-sm text-gray-500">Nombre o número</label>
            <input
              autoFocus
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") handleAddTable(); }}
              placeholder="Ej. Mesa 01"
              className="mt-2 w-full rounded-xl border border-restro-border-green bg-restro-gray px-4 py-3 outline-none"
            />

            <label className="mt-4 block text-sm text-gray-500">Capacidad</label>
            <div className="mt-2 flex items-center gap-3">
              <button onClick={() => setNewCapacity((value) => Math.max(1, Number(value) - 1))} className="h-11 w-11 rounded-xl border border-restro-border-green"><IconMinus size={16} className="mx-auto" /></button>
              <span className="min-w-8 text-center text-lg font-semibold">{newCapacity}</span>
              <button onClick={() => setNewCapacity((value) => Math.min(30, Number(value) + 1))} className="h-11 w-11 rounded-xl border border-restro-border-green"><IconPlus size={16} className="mx-auto" /></button>
              <span className="text-sm text-gray-500">personas</span>
            </div>

            <div className="mt-6 flex gap-2">
              <button onClick={() => setShowAdd(false)} className="flex-1 rounded-xl border border-restro-border-green px-4 py-3 text-sm">Cancelar</button>
              <button disabled={saving} onClick={handleAddTable} className="flex-1 rounded-xl bg-restro-green px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Creando…" : "Crear mesa"}</button>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
