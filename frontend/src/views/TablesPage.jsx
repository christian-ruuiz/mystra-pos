import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
import {
  addReservation,
  useReservations,
} from "../controllers/reservations.controller";
import { getUserDetailsInLocalStorage } from "../helpers/UserDetails";
import { toast } from "react-hot-toast";
import { mutate } from "swr";
import QRCode from "qrcode";
import { getTableQRMenuLink } from "../helpers/QRMenuHelper";

const STORAGE_PREFIX = "restropro-floorplan-v3";
const PLAN_INSET = 1.5;
const MIN_OBJECT_SIZE_CM = 30;

const ZONES = [
  { id: "interior", label: "Interior" },
  { id: "terraza", label: "Terraza" },
];

const DEFAULT_ROOM = { width: 12, height: 8 };

const DEFAULT_FIXTURES = {
  bar: { x: 70, y: 18, width: 190, height: 70 },
  kitchen: { x: 20, y: 18, width: 150, height: 100 },
};

const STATUS_STYLES = {
  free: {
    label: "Libre",
    dot: "bg-emerald-400",
    shell: "border-emerald-400/50 bg-emerald-400/[0.10] text-emerald-200",
    badge: "bg-emerald-400/10 text-emerald-300",
  },
  occupied: {
    label: "Ocupada",
    dot: "bg-rose-400",
    shell: "border-rose-400/55 bg-rose-400/[0.14] text-rose-200",
    badge: "bg-rose-400/10 text-rose-300",
  },
  cleaning: {
    label: "Limpieza",
    dot: "bg-amber-400",
    shell: "border-amber-400/55 bg-amber-400/[0.14] text-amber-100",
    badge: "bg-amber-400/10 text-amber-200",
  },
};

const clamp = (value, min, max) =>
  Math.min(max, Math.max(min, Number.isFinite(Number(value)) ? Number(value) : min));

const isOutdoorFloor = (floor) =>
  /terraza|exterior|outdoor|outside/i.test(String(floor || ""));

function getStorageKey() {
  const user = getUserDetailsInLocalStorage();
  return `${STORAGE_PREFIX}:${user?.tenant_id || "default"}`;
}

function readLayout() {
  try {
    if (typeof window === "undefined") return {};
    const value = JSON.parse(window.localStorage.getItem(getStorageKey()) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function getDefaultPosition(index) {
  const column = index % 5;
  const row = Math.floor(index / 5);

  return {
    x: 12 + column * 19,
    y: 24 + row * 20,
    shape: "round",
    width: 100,
    height: 100,
    manualStatus: "",
  };
}

/**
 * Layout coordinates store each object's centre in percentages and its physical
 * dimensions in centimetres. This helper keeps the complete object inside the
 * usable floor boundary, not just its centre.
 */
function keepObjectInside(object, room, { preserveRound = true } = {}) {
  const roomWidth = Math.max(0.5, Number(room?.width) || DEFAULT_ROOM.width);
  const roomHeight = Math.max(0.5, Number(room?.height) || DEFAULT_ROOM.height);
  const maxWidth = roomWidth * (100 - PLAN_INSET * 2);
  const maxHeight = roomHeight * (100 - PLAN_INSET * 2);

  let width = clamp(object?.width ?? 100, MIN_OBJECT_SIZE_CM, maxWidth);
  let height = clamp(object?.height ?? 100, MIN_OBJECT_SIZE_CM, maxHeight);

  if (preserveRound && object?.shape === "round") {
    const maxRound = Math.min(maxWidth, maxHeight);
    const size = clamp(Math.max(width, height), MIN_OBJECT_SIZE_CM, maxRound);
    width = size;
    height = size;
  }

  const halfWidthPct = (width / roomWidth) / 2;
  const halfHeightPct = (height / roomHeight) / 2;

  return {
    ...object,
    width,
    height,
    x: clamp(object?.x ?? 50, PLAN_INSET + halfWidthPct, 100 - PLAN_INSET - halfWidthPct),
    y: clamp(object?.y ?? 50, PLAN_INSET + halfHeightPct, 100 - PLAN_INSET - halfHeightPct),
  };
}

function parseReservationDate(value) {
  if (!value) return null;
  const normalized = typeof value === "string" ? value.replace(" ", "T") : value;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatReservationTime(value) {
  return value.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatReservationDay(value) {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(value, today)) return "Hoy";
  if (sameDay(value, tomorrow)) return "Mañana";
  return value.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
}

function getLocalDateTimeValue() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function Modal({ children, onClose, wide = false, labelledBy }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-black/75 px-3 py-3 backdrop-blur-md sm:items-center sm:px-5"
      style={{
        paddingTop: "max(12px, env(safe-area-inset-top))",
        paddingBottom: "max(12px, env(safe-area-inset-bottom))",
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
      onTouchMove={(event) => {
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onMouseDown={(event) => event.stopPropagation()}
        className={`max-h-[calc(100dvh-24px)] w-full ${wide ? "max-w-xl" : "max-w-md"} overflow-y-auto overscroll-contain rounded-[24px] border border-white/[0.12] bg-[#151515]/[0.98] p-4 text-white shadow-[0_30px_100px_rgba(0,0,0,.65)] backdrop-blur-2xl sm:rounded-[28px] sm:p-6`}
      >
        {children}
      </section>
    </div>
  );
}

const inputClass =
  "mt-1.5 min-h-11 w-full min-w-0 rounded-xl border border-white/[0.10] bg-black/30 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-white/30 focus:ring-2 focus:ring-white/[0.06] disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.11] bg-white/[0.035] px-3 py-2 text-xs font-medium text-white/75 transition hover:border-white/20 hover:bg-white/[0.075] hover:text-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40";

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-restro-green px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,.20)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";

export default function TablesPage() {
  const navigate = useNavigate();

  const { data: storeSettings } = useStoreSettings();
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
  const [savingReservation, setSavingReservation] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newCapacity, setNewCapacity] = useState(4);
  const [capacityDraft, setCapacityDraft] = useState(4);
  const [savingCapacity, setSavingCapacity] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const canvasAreaRef = useRef(null);
  const canvasRef = useRef(null);
  const interactionRef = useRef(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  const settings = layout.__settings?.[zone] || {};
  const room = useMemo(
    () => ({
      width: Math.max(0.5, Number(settings.room?.width) || DEFAULT_ROOM.width),
      height: Math.max(0.5, Number(settings.room?.height) || DEFAULT_ROOM.height),
    }),
    [settings.room?.width, settings.room?.height]
  );

  const fixtures = useMemo(
    () => ({
      bar: keepObjectInside(
        { ...DEFAULT_FIXTURES.bar, ...(settings.fixtures?.bar || {}) },
        room,
        { preserveRound: false }
      ),
      kitchen: keepObjectInside(
        { ...DEFAULT_FIXTURES.kitchen, ...(settings.fixtures?.kitchen || {}) },
        room,
        { preserveRound: false }
      ),
    }),
    [settings.fixtures, room]
  );

  const visibleTables = useMemo(
    () =>
      (storeTables || []).filter((table) =>
        zone === "terraza"
          ? isOutdoorFloor(table.floor)
          : !isOutdoorFloor(table.floor)
      ),
    [storeTables, zone]
  );

  const selectedTable =
    selected?.type === "table"
      ? visibleTables.find((table) => String(table.id) === String(selected.id)) || null
      : null;
  const selectedFixture = selected?.type === "fixture" ? selected.id : null;

  const activeOrdersByTable = useMemo(() => {
    const result = {};

    (orders || []).forEach((group) => {
      if (group?.table_id == null) return;
      const groupOrders = Array.isArray(group.orders) ? group.orders : [];
      const hasUnpaid = groupOrders.some(
        (order) => String(order.payment_status || "").toLowerCase() !== "paid"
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
      const status = String(reservation.status || "").trim().toLowerCase();
      if (["cancelled", "canceled", "deleted", "cancelada", "anulada"].includes(status)) return;

      const date = parseReservationDate(reservation.date);
      if (!date || date.getTime() < now) return;

      const key = String(reservation.table_id);
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push({ ...reservation, _date: date });
    });

    Object.values(grouped).forEach((items) =>
      items.sort((a, b) => a._date - b._date)
    );

    return grouped;
  }, [reservationsData]);

  const getUpcomingReservations = useCallback(
    (table) => upcomingReservationsByTable[String(table?.id)] || [],
    [upcomingReservationsByTable]
  );

  const getTableStatus = useCallback(
    (table) => {
      if (activeOrdersByTable[String(table.id)]) return "occupied";
      const manual = layout[table.id]?.manualStatus || "";
      if (manual === "cleaning") return "cleaning";
      if (manual === "occupied") return "occupied";
      return "free";
    },
    [activeOrdersByTable, layout]
  );

  // Fit the drawing surface into the available area while preserving the real room ratio.
  useEffect(() => {
    const element = canvasAreaRef.current;
    if (!element) return undefined;

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      const availableWidth = Math.max(0, rect.width - 20);
      const availableHeight = Math.max(0, rect.height - 20);
      if (!availableWidth || !availableHeight) return;

      const ratio = room.width / room.height;
      let width = availableWidth;
      let height = width / ratio;

      if (height > availableHeight) {
        height = availableHeight;
        width = height * ratio;
      }

      setCanvasSize((previous) =>
        Math.abs(previous.width - width) < 0.5 &&
        Math.abs(previous.height - height) < 0.5
          ? previous
          : { width, height }
      );
    };

    updateSize();

    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateSize);
      observer.observe(element);
    } else {
      window.addEventListener("resize", updateSize);
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, [room.width, room.height]);

  useEffect(() => {
    setCapacityDraft(Number(selectedTable?.seating_capacity || 4));
  }, [selectedTable?.id, selectedTable?.seating_capacity]);

  // Add positions for newly created tables without changing positions already customized.
  useEffect(() => {
    if (!storeTables?.length) return;

    setLayout((previous) => {
      let changed = false;
      const next = { ...previous };

      storeTables.forEach((table) => {
        if (next[table.id]) return;
        const sameZone = storeTables.filter(
          (item) => isOutdoorFloor(item.floor) === isOutdoorFloor(table.floor)
        );
        const index = sameZone.findIndex(
          (item) => String(item.id) === String(table.id)
        );
        next[table.id] = getDefaultPosition(Math.max(0, index));
        changed = true;
      });

      return changed ? next : previous;
    });
  }, [storeTables]);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(getStorageKey(), JSON.stringify(layout));
      }
    } catch (storageError) {
      console.warn("No se pudo guardar el plano", storageError);
    }
  }, [layout]);

  const loadOrders = useCallback(async () => {
    try {
      const response = await getOrders();
      if (response?.status === 200) {
        setOrders(Array.isArray(response.data) ? response.data : []);
      }
    } catch (loadError) {
      console.warn("No se pudieron cargar los pedidos", loadError);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const refreshReservations = () => {
      mutate(
        (key) => typeof key === "string" && key.startsWith("/reservations?"),
        undefined,
        { revalidate: true }
      );
    };

    const interval = window.setInterval(refreshReservations, 30000);
    return () => window.clearInterval(interval);
  }, []);

  // Keep the object geometry normalized every time it changes.
  const updateTableLayout = useCallback(
    (id, patch) => {
      setLayout((previous) => {
        const current = {
          ...getDefaultPosition(0),
          ...(previous[id] || {}),
          ...patch,
        };
        return {
          ...previous,
          [id]: keepObjectInside(current, room),
        };
      });
    },
    [room]
  );

  const updateZoneSettings = useCallback(
    (patch) => {
      setLayout((previous) => {
        const allSettings = previous.__settings || {};
        const currentZone = allSettings[zone] || {};

        return {
          ...previous,
          __settings: {
            ...allSettings,
            [zone]: { ...currentZone, ...patch },
          },
        };
      });
    },
    [zone]
  );

  const updateRoom = (patch) => {
    const nextRoom = {
      width: clamp(patch.width ?? room.width, 0.5, 100),
      height: clamp(patch.height ?? room.height, 0.5, 100),
    };

    setLayout((previous) => {
      const next = { ...previous };
      const nextSettings = previous.__settings || {};
      const currentZone = nextSettings[zone] || {};
      const nextFixtures = { ...(currentZone.fixtures || fixtures) };

      ["bar", "kitchen"].forEach((id) => {
        nextFixtures[id] = keepObjectInside(
          { ...DEFAULT_FIXTURES[id], ...(nextFixtures[id] || {}) },
          nextRoom,
          { preserveRound: false }
        );
      });

      visibleTables.forEach((table) => {
        if (!next[table.id]) return;
        next[table.id] = keepObjectInside(next[table.id], nextRoom);
      });

      next.__settings = {
        ...nextSettings,
        [zone]: {
          ...currentZone,
          room: nextRoom,
          fixtures: nextFixtures,
        },
      };

      return next;
    });
  };

  const updateFixture = useCallback(
    (id, patch) => {
      const nextFixture = keepObjectInside(
        { ...fixtures[id], ...patch },
        room,
        { preserveRound: false }
      );
      updateZoneSettings({
        fixtures: { ...fixtures, [id]: nextFixture },
      });
    },
    [fixtures, room, updateZoneSettings]
  );

  const startInteraction = (event, target, action = "move", direction = null) => {
    if (!isEditing || (event.button != null && event.button !== 0)) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect?.height) return;

    const isTable = target.type === "table";
    const source = isTable
      ? layout[target.id] || getDefaultPosition(0)
      : fixtures[target.id];
    const current = keepObjectInside(source, room, {
      preserveRound: isTable,
    });

    try {
      event.currentTarget?.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is an enhancement; window-level pointer events still work.
    }

    interactionRef.current = {
      ...target,
      action,
      direction,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rect,
      origin: current,
      moved: false,
    };

    setSelected(target);
  };

  const handlePointerMove = (event) => {
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;

    const { type, id, action, direction, rect, startX, startY, origin } = interaction;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (Math.abs(dx) + Math.abs(dy) > 2) interaction.moved = true;
    if (!interaction.moved) return;

    const isTable = type === "table";
    const objectWidthPct = origin.width / room.width;
    const objectHeightPct = origin.height / room.height;

    if (action === "move") {
      const x = clamp(
        origin.x + (dx / rect.width) * 100,
        PLAN_INSET + objectWidthPct / 2,
        100 - PLAN_INSET - objectWidthPct / 2
      );
      const y = clamp(
        origin.y + (dy / rect.height) * 100,
        PLAN_INSET + objectHeightPct / 2,
        100 - PLAN_INSET - objectHeightPct / 2
      );

      if (isTable) updateTableLayout(id, { x, y });
      else updateFixture(id, { x, y });
      return;
    }

    if (action !== "resize" || !direction) return;

    const movingLeft = direction.includes("left");
    const movingTop = direction.includes("top");
    const startLeft = origin.x - objectWidthPct / 2;
    const startRight = origin.x + objectWidthPct / 2;
    const startTop = origin.y - objectHeightPct / 2;
    const startBottom = origin.y + objectHeightPct / 2;
    const deltaX = (dx / rect.width) * 100;
    const deltaY = (dy / rect.height) * 100;
    const minWidthPct = MIN_OBJECT_SIZE_CM / room.width;
    const minHeightPct = MIN_OBJECT_SIZE_CM / room.height;

    let left = movingLeft
      ? clamp(startLeft + deltaX, PLAN_INSET, startRight - minWidthPct)
      : startLeft;
    let right = movingLeft
      ? startRight
      : clamp(startRight + deltaX, startLeft + minWidthPct, 100 - PLAN_INSET);
    let top = movingTop
      ? clamp(startTop + deltaY, PLAN_INSET, startBottom - minHeightPct)
      : startTop;
    let bottom = movingTop
      ? startBottom
      : clamp(startBottom + deltaY, startTop + minHeightPct, 100 - PLAN_INSET);

    const isRound = isTable && (origin.shape || "round") === "round";

    if (isRound) {
      const anchorX = movingLeft ? startRight : startLeft;
      const anchorY = movingTop ? startBottom : startTop;
      const requestedWidthCm = (right - left) * room.width;
      const requestedHeightCm = (bottom - top) * room.height;
      const availableWidthCm =
        (movingLeft ? anchorX - PLAN_INSET : 100 - PLAN_INSET - anchorX) * room.width;
      const availableHeightCm =
        (movingTop ? anchorY - PLAN_INSET : 100 - PLAN_INSET - anchorY) * room.height;
      const sizeCm = clamp(
        Math.max(requestedWidthCm, requestedHeightCm),
        MIN_OBJECT_SIZE_CM,
        Math.min(availableWidthCm, availableHeightCm)
      );

      const widthPct = sizeCm / room.width;
      const heightPct = sizeCm / room.height;
      left = movingLeft ? anchorX - widthPct : anchorX;
      right = movingLeft ? anchorX : anchorX + widthPct;
      top = movingTop ? anchorY - heightPct : anchorY;
      bottom = movingTop ? anchorY : anchorY + heightPct;
    }

    const patch = {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      width: Math.max(MIN_OBJECT_SIZE_CM, (right - left) * room.width),
      height: Math.max(MIN_OBJECT_SIZE_CM, (bottom - top) * room.height),
    };

    if (isTable) updateTableLayout(id, patch);
    else updateFixture(id, patch);
  };

  const finishInteraction = (event) => {
    const interaction = interactionRef.current;
    if (!interaction) return;
    if (event?.pointerId != null && interaction.pointerId !== event.pointerId) return;
    interactionRef.current = null;
  };

  const handleAddTable = async () => {
    const title = newTitle.trim();
    const capacity = Number(newCapacity);

    if (!title) {
      toast.error("Pon un nombre a la mesa.");
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
      toast.error("La capacidad debe estar entre 1 y 50 personas.");
      return;
    }

    setSaving(true);
    try {
      const response = await addNewStoreTable(
        title,
        zone === "terraza" ? "Terraza" : "Interior",
        capacity
      );

      if (response?.status === 200) {
        await mutate(APIURL);
        setNewTitle("");
        setNewCapacity(4);
        setShowAdd(false);
        toast.success("Mesa creada.");
      } else {
        toast.error(response?.data?.message || "No se ha podido crear la mesa.");
      }
    } catch (addError) {
      toast.error(
        addError?.response?.data?.message || "No se ha podido crear la mesa."
      );
    } finally {
      setSaving(false);
    }
  };

  const openReservationForm = () => {
    setReservationName("");
    setReservationPeople(
      Math.min(2, Number(selectedTable?.seating_capacity || 2)) || 1
    );
    setReservationNotes("");
    setReservationDate(getLocalDateTimeValue());
    setShowReservation(true);
  };

  const handleCreateReservation = async () => {
    if (!selectedTable) return;
    const customerName = reservationName.trim();
    const people = Number(reservationPeople);

    if (!customerName) {
      toast.error("Introduce el nombre de la reserva.");
      return;
    }
    if (!reservationDate) {
      toast.error("Selecciona la fecha y hora de la reserva.");
      return;
    }
    if (new Date(reservationDate).getTime() < Date.now()) {
      toast.error("La reserva debe tener una fecha futura.");
      return;
    }
    if (
      !Number.isInteger(people) ||
      people < 1 ||
      people > Number(selectedTable.seating_capacity || 50)
    ) {
      toast.error(
        `Indica entre 1 y ${selectedTable.seating_capacity || 50} personas.`
      );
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
        people,
        customerName
      );

      if (response?.status === 200) {
        await mutate(
          (key) => typeof key === "string" && key.startsWith("/reservations"),
          undefined,
          { revalidate: true }
        );
        toast.success(
          response.data?.message || `Reserva creada para ${selectedTable.table_title}.`
        );
        setShowReservation(false);
      } else {
        toast.error(response?.data?.message || "No se ha podido crear la reserva.");
      }
    } catch (reservationError) {
      toast.error(
        reservationError?.response?.data?.message ||
          "No se ha podido crear la reserva."
      );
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
        toast.error(
          "No se ha podido generar el QR de esta mesa. Comprueba la configuración del menú QR."
        );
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
    } catch (qrError) {
      console.error("Error al generar el QR de la mesa:", qrError);
      toast.error("No se ha podido descargar el QR de la mesa.");
    }
  };

  const handleDeleteTable = async (table) => {
    if (!window.confirm(`¿Eliminar ${table.table_title}? Esta acción no se puede deshacer.`)) {
      return;
    }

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
    } catch (deleteError) {
      toast.error(
        deleteError?.response?.data?.message || "No se ha podido eliminar la mesa."
      );
    }
  };

  const saveCapacity = async () => {
    if (!selectedTable) return;
    const capacity = Number(capacityDraft);

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
      toast.error("Introduce un número entre 1 y 50.");
      return;
    }
    if (capacity === Number(selectedTable.seating_capacity)) return;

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
      } else {
        toast.error(response?.data?.message || "No se ha podido actualizar la capacidad.");
      }
    } catch (capacityError) {
      toast.error(
        capacityError?.response?.data?.message ||
          "No se ha podido actualizar la capacidad."
      );
    } finally {
      setSavingCapacity(false);
    }
  };

  const changeCapacity = (amount) => {
    setCapacityDraft((value) => clamp(Number(value || 1) + amount, 1, 50));
  };

  const changeStatus = (status) => {
    if (!selectedTable) return;
    if (activeOrdersByTable[String(selectedTable.id)]) {
      toast.error("Termina o cobra el pedido antes de cambiar el estado.");
      return;
    }
    updateTableLayout(selectedTable.id, { manualStatus: status });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadOrders(), mutate(APIURL)]);
      await mutate(
        (key) => typeof key === "string" && key.startsWith("/reservations"),
        undefined,
        { revalidate: true }
      );
    } finally {
      setRefreshing(false);
    }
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

    const handles = [
      ["top-left", "left-1 top-1 cursor-nwse-resize"],
      ["top-right", "right-1 top-1 cursor-nesw-resize"],
      ["bottom-left", "left-1 bottom-1 cursor-nesw-resize"],
      ["bottom-right", "right-1 bottom-1 cursor-nwse-resize"],
    ];

    return handles.map(([direction, positionClass]) => (
      <button
        key={direction}
        type="button"
        aria-label={`Cambiar tamaño ${direction}`}
        onPointerDown={(event) =>
          startInteraction(event, target, "resize", direction)
        }
        className={`absolute z-30 h-5 w-5 touch-none rounded-full border-2 sm:h-4 sm:w-4 border-white bg-restro-green shadow-lg sm:h-4 sm:w-4 ${positionClass}`}
      />
    ));
  };

  const closeAllOverlays = () => {
    if (saving || savingReservation) return;
    setShowAdd(false);
    setShowRoomSettings(false);
    setShowReservation(false);
  };

  useEffect(() => {
    const hasModal = showAdd || showRoomSettings || showReservation;
    if (!hasModal) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeAllOverlays();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAdd, showRoomSettings, showReservation, saving, savingReservation]);

  if (isLoading) {
    return (
      <Page className="flex h-[calc(100dvh-161px)] min-h-0 items-center justify-center overflow-hidden px-3 md:h-[calc(100dvh-65px)]">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-restro-green" />
          <p className="text-sm text-white/55">Preparando el plano del local…</p>
        </div>
      </Page>
    );
  }

  if (error) {
    return (
      <Page className="flex h-[calc(100dvh-161px)] min-h-0 items-center justify-center overflow-hidden px-3 md:h-[calc(100dvh-65px)]">
        <div className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-6 text-center">
          <IconLayoutGrid size={30} className="text-white/35" />
          <p className="text-sm font-semibold text-white">No se ha podido cargar el plano</p>
          <p className="text-xs text-white/45">Comprueba la conexión e inténtalo de nuevo.</p>
          <button type="button" onClick={handleRefresh} className={primaryButtonClass}>
            <IconRefresh size={16} /> Reintentar
          </button>
        </div>
      </Page>
    );
  }

  return (
    <Page className="flex min-h-[calc(100dvh-120px)] h-[calc(100dvh-120px)] w-full min-w-0 flex-col gap-2 overflow-hidden px-2 py-2 pb-[max(8px,env(safe-area-inset-bottom))] sm:px-3 md:h-[calc(100dvh-65px)] md:min-h-0 md:gap-3 md:px-5 md:py-3">
      {/* TOP BAR */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border border-white/[0.06] bg-white/[0.018] px-3 py-2.5 sm:px-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.18em] text-white/35 sm:text-[10px] md:text-xs">
            <IconMap2 size={14} />
            Operaciones <span className="text-white/15">/</span> Sala
          </div>
          <h1 className="truncate text-lg font-semibold leading-tight tracking-tight text-white sm:text-xl md:text-2xl">
            Plano del local
          </h1>
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            title="Actualizar mesas, pedidos y reservas"
            aria-label="Actualizar"
            disabled={refreshing}
            className={`${secondaryButtonClass} h-9 min-h-9 w-9 px-0 sm:w-auto sm:px-3`}
          >
            <IconRefresh size={16} className={refreshing ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>

          {isEditing && (
            <>
              <button
                type="button"
                onClick={() => setShowRoomSettings(true)}
                className={`${secondaryButtonClass} h-9 min-h-9 px-2.5 sm:px-3`}
              >
                Ajustar local
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                className={`${primaryButtonClass} h-9 min-h-9 gap-1 px-2.5 text-xs sm:px-3 sm:text-sm`}
              >
                <IconPlus size={16} />
                <span className="hidden sm:inline">Añadir mesa</span>
                <span className="sm:hidden">Añadir</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              if (isEditing) {
                setSelected(null);
                setShowRoomSettings(false);
                setShowAdd(false);
              }
              interactionRef.current = null;
              setIsEditing((value) => !value);
            }}
            className={`inline-flex h-9 min-h-9 items-center justify-center rounded-xl px-3 text-xs font-semibold transition active:scale-[0.99] sm:px-4 sm:text-sm ${
              isEditing
                ? "border border-white bg-white text-black"
                : "border border-white/[0.12] bg-white/[0.045] text-white/85 hover:bg-white/[0.08]"
            }`}
          >
            {isEditing ? "Terminar" : "Editar plano"}
          </button>
        </div>
      </header>

      {/* STATUS + ZONES */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.018] px-2.5 py-2 sm:px-3">
        <div className="flex max-w-full min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 sm:gap-2">
          {[
            ["Libres", freeCount, "bg-emerald-400"],
            ["Ocupadas", occupiedCount, "bg-rose-400"],
            ["Limpieza", cleaningCount, "bg-amber-400"],
          ].map(([label, count, dot]) => (
            <div
              key={label}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.035] px-2 sm:px-2.5"
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
              <span className="text-[10px] text-white/45 sm:text-xs">{label}</span>
              <span className="text-xs font-bold tabular-nums text-white/90 sm:text-sm">{count}</span>
            </div>
          ))}
        </div>

        <div className="flex shrink-0 rounded-xl border border-white/[0.10] bg-white/[0.035] p-0.5">
          {ZONES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setZone(item.id);
                setSelected(null);
                setShowRoomSettings(false);
              }}
              aria-pressed={zone === item.id}
              className={`min-h-8 rounded-lg px-3 text-[11px] font-semibold transition sm:px-4 sm:text-xs ${
                zone === item.id
                  ? "bg-white text-black shadow-sm"
                  : "text-white/45 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* WORKSPACE */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-hidden lg:flex-row lg:gap-3">
        {/* FLOOR CANVAS */}
        <div
          ref={canvasAreaRef}
          className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.10] bg-[#090909] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,.025),0_12px_40px_rgba(0,0,0,.18)] sm:rounded-3xl sm:p-3"
        >
          <div
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerUp={finishInteraction}
            onPointerCancel={finishInteraction}
            onLostPointerCapture={finishInteraction}
            className="relative max-h-full max-w-full shrink-0 overflow-hidden rounded-xl border border-white/[0.12] bg-[#050505] select-none touch-none"
            style={{
              width: canvasSize.width || "100%",
              height: canvasSize.height || "100%",
              aspectRatio: `${room.width} / ${room.height}`,
              backgroundImage: isEditing
                ? "linear-gradient(rgba(255,255,255,.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.055) 1px, transparent 1px)"
                : "none",
              backgroundSize: "24px 24px",
            }}
          >
            <div
              className={`pointer-events-none absolute rounded-lg border ${
                isEditing ? "border-dashed border-white/25" : "border-white/[0.10]"
              }`}
              style={{ inset: `${PLAN_INSET}%` }}
            />

            {/* BAR + KITCHEN */}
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
                    width: `${(fixture.width / room.width)}%`,
                    height: `${(fixture.height / room.height)}%`,
                    touchAction: "none",
                  }}
                  className={`absolute z-10 flex min-h-0 min-w-0 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border sm:gap-1 sm:rounded-xl sm:border-2 ${
                    isBar
                      ? "border-amber-400/45 bg-amber-400/[0.09] text-amber-200"
                      : "border-sky-400/45 bg-sky-400/[0.09] text-sky-200"
                  } ${isSelected ? "ring-2 ring-white/35" : ""} ${
                    isEditing ? "cursor-move" : "cursor-default"
                  }`}
                >
                  {isBar ? (
                    <IconToolsKitchen2 className="h-[clamp(12px,2vw,22px)] w-[clamp(12px,2vw,22px)] shrink-0" />
                  ) : (
                    <IconChefHat className="h-[clamp(12px,2vw,22px)] w-[clamp(12px,2vw,22px)] shrink-0" />
                  )}
                  <span className="max-w-full truncate px-1 text-[clamp(7px,0.8vw,11px)] font-bold tracking-[0.12em]">
                    {isBar ? "BARRA" : "COCINA"}
                  </span>
                  {isEditing && renderResizeHandles(target)}
                </div>
              );
            })}

            {/* TABLES */}
            {visibleTables.map((table) => {
              const position = keepObjectInside(
                layout[table.id] || getDefaultPosition(0),
                room
              );
              const status = getTableStatus(table);
              const style = STATUS_STYLES[status];
              const target = { type: "table", id: table.id };
              const isSelected =
                selected?.type === "table" &&
                String(selected.id) === String(table.id);
              const reservations = getUpcomingReservations(table);
              const nextReservation = reservations[0];
              const reservationUrgent =
                nextReservation && nextReservation._date.getTime() - Date.now() <= 60 * 60 * 1000;
              const shapeClass =
                position.shape === "square"
                  ? "rounded-lg sm:rounded-xl"
                  : position.shape === "rectangle"
                    ? "rounded-md sm:rounded-lg"
                    : "rounded-full";

              return (
                <div
                  key={table.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(event) => {
                    if (isEditing) startInteraction(event, target);
                  }}
                  onClick={() => setSelected(target)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelected(target);
                    }
                  }}
                  aria-label={`${table.table_title}, ${style.label}, ${table.seating_capacity} personas${nextReservation ? `, próxima reserva a las ${formatReservationTime(nextReservation._date)}` : ""}`}
                  aria-pressed={isSelected}
                  style={{
                    left: `${position.x}%`,
                    top: `${position.y}%`,
                    width: `${position.width / room.width}%`,
                    height: `${position.height / room.height}%`,
                    touchAction: isEditing ? "none" : "manipulation",
                  }}
                  className={`absolute z-20 flex min-h-0 min-w-0 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0 overflow-hidden border ${shapeClass} ${style.shell} ${
                    isSelected
                      ? "z-[25] border-white/80 ring-2 ring-white/30 sm:ring-4"
                      : "shadow-[0_5px_18px_rgba(0,0,0,.28)] hover:brightness-125"
                  } ${isEditing ? "cursor-move" : "cursor-pointer active:scale-[.97]"} transition-[filter,box-shadow]`}
                >
                  <span className="max-w-[88%] truncate px-0.5 text-[clamp(7px,0.85vw,12px)] font-bold leading-tight">
                    {table.table_title}
                  </span>
                  <IconArmchair2 className="h-[clamp(10px,1.7vw,20px)] w-[clamp(10px,1.7vw,20px)] shrink-0" />
                  <span className="max-w-[90%] truncate text-[clamp(6px,0.7vw,10px)] leading-tight opacity-75">
                    {table.seating_capacity} pers.
                  </span>
                  <span className={`absolute right-[5%] top-[5%] h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${style.dot}`} />

                  {nextReservation && (
                    <span
                      title={`${nextReservation.customer_name || "Reserva"} · ${formatReservationDay(nextReservation._date)} ${formatReservationTime(nextReservation._date)} · ${nextReservation.people_count || "?"} personas`}
                      className={`absolute bottom-[5%] left-1/2 max-w-[88%] -translate-x-1/2 truncate rounded-full border px-1 py-[1px] text-[clamp(6px,0.65vw,9px)] font-bold leading-tight ${
                        reservationUrgent
                          ? "border-rose-300/40 bg-rose-500 text-white"
                          : "border-amber-200/40 bg-amber-300 text-black"
                      }`}
                    >
                      {formatReservationTime(nextReservation._date)}
                    </span>
                  )}

                  {isEditing && renderResizeHandles(target)}
                </div>
              );
            })}

            {visibleTables.length === 0 && (
              <div className="absolute inset-0 z-10 flex items-center justify-center p-5 text-center">
                <div className="max-w-xs">
                  <IconLayoutGrid size={34} className="mx-auto text-white/25" />
                  <p className="mt-3 text-sm font-semibold text-white/80">
                    No hay mesas en esta zona
                  </p>
                  {isEditing ? (
                    <button
                      type="button"
                      onClick={() => setShowAdd(true)}
                      className={`${primaryButtonClass} mt-4`}
                    >
                      <IconPlus size={16} /> Añadir primera mesa
                    </button>
                  ) : (
                    <p className="mt-1 text-xs text-white/40">
                      Activa Editar plano para añadir mesas.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-2 left-2 z-[5] max-w-[75%] truncate rounded-md bg-black/55 px-2 py-1 text-[8px] uppercase tracking-[0.12em] text-white/40 backdrop-blur sm:bottom-3 sm:left-3 sm:text-[9px]">
              {room.width} × {room.height} m <span className="text-white/20">·</span> {visibleTables.length} mesas
            </div>
          </div>
        </div>

        {/* TABLE DETAILS: DIMMED CANVAS + MOBILE BOTTOM SHEET / DESKTOP SIDEBAR */}
        <aside
          aria-label="Detalles de la selección"
          className={`${selected ? "flex" : "hidden lg:flex"} absolute inset-x-0 bottom-0 top-auto z-40 h-[min(66dvh,590px)] max-h-[calc(100%-10px)] min-w-0 flex-col overflow-hidden rounded-t-[26px] rounded-b-none border border-b-0 border-white/[0.12] bg-[#111111]/96 shadow-[0_-18px_60px_rgba(0,0,0,.52)] backdrop-blur-2xl lg:relative lg:inset-auto lg:h-full lg:max-h-full lg:w-[340px] lg:shrink-0 lg:rounded-3xl lg:border-b lg:bg-[#111111]/95 lg:shadow-[0_18px_60px_rgba(0,0,0,.25)] xl:w-[360px] 2xl:w-[380px]`}
        >
          <div className="mx-auto mb-2 mt-2.5 h-1 w-11 shrink-0 rounded-full bg-white/25 lg:hidden" />
          {selectedTable ? (
            <>
              <div className="flex shrink-0 items-start justify-between gap-2 border-b border-white/[0.07] bg-[#111111] px-4 pb-3 pt-1 sm:gap-3 sm:px-5 sm:pb-3 lg:px-0 lg:pt-1">
                <div className="min-w-0">
                  <p className="text-[8px] font-semibold uppercase tracking-[0.16em] text-white/35 sm:text-[9px] sm:tracking-[0.18em]">
                    {isEditing ? "Editar mesa" : "Mesa seleccionada"}
                  </p>
                  <h2 className="mt-0.5 truncate text-base font-semibold text-white sm:mt-1 sm:text-lg">
                    {selectedTable.table_title}
                  </h2>
                  <p className="mt-0.5 text-[10px] text-white/40 sm:text-xs">
                    {selectedTable.floor} · {selectedTable.seating_capacity} personas
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] text-white/60 transition hover:bg-white/[0.08] hover:text-white sm:h-9 sm:w-9 sm:rounded-xl"
                  aria-label="Cerrar panel"
                >
                  <IconX size={18} />
                </button>
              </div>

              {!isEditing ? (
                <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-3 sm:space-y-3 sm:px-5 sm:pb-[calc(env(safe-area-inset-bottom)+18px)] sm:pt-3 lg:px-0 lg:pb-2">
                  <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.09] bg-white/[0.035] p-2.5 sm:gap-3 sm:rounded-2xl sm:p-3">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLES[getTableStatus(selectedTable)].dot}`} />
                    <div className="min-w-0">
                      <p className="text-[10px] text-white/40">Estado actual</p>
                      <p className="text-sm font-semibold text-white">
                        {STATUS_STYLES[getTableStatus(selectedTable)].label}
                      </p>
                    </div>
                    {activeOrdersByTable[String(selectedTable.id)] && (
                      <span className="ml-auto shrink-0 rounded-full bg-rose-500/10 px-2 py-1 text-[9px] font-bold text-rose-300">
                        CON PEDIDO
                      </span>
                    )}
                  </div>

                  <section className="shrink-0 rounded-xl border border-amber-400/20 bg-amber-400/[0.045] p-2.5 sm:rounded-2xl sm:p-3">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <IconCalendarPlus size={16} className="shrink-0 text-amber-300" />
                        <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200">
                          Próximas reservas
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-amber-300/15 bg-amber-300/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-amber-100">
                        {getUpcomingReservations(selectedTable).length}
                      </span>
                    </div>

                    {getUpcomingReservations(selectedTable).length > 0 ? (
                      <div className="max-h-28 space-y-2 overflow-y-auto pr-1 sm:max-h-36 lg:max-h-40">
                        {getUpcomingReservations(selectedTable).map((reservation, index) => {
                          const minutesUntil = Math.max(
                            0,
                            Math.round((reservation._date.getTime() - Date.now()) / 60000)
                          );
                          const urgent = minutesUntil <= 60;
                          const dayLabel = formatReservationDay(reservation._date);

                          return (
                            <article
                              key={reservation.id || reservation.unique_code || `${reservation.table_id}-${reservation.date}-${index}`}
                              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-white/[0.06] bg-black/25 px-2.5 py-2"
                            >
                              <span className={`h-8 w-1 shrink-0 rounded-full ${urgent ? "bg-rose-400" : "bg-amber-300/70"}`} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[11px] font-semibold text-white/90">
                                  {reservation.customer_name || reservation.name || "Sin nombre"}
                                </p>
                                <p className="mt-0.5 truncate text-[9px] text-white/40">
                                  {dayLabel} · {reservation.people_count || reservation.peopleCount || "?"} personas
                                </p>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className={`text-xs font-bold tabular-nums ${urgent ? "text-rose-300" : "text-amber-200"}`}>
                                  {formatReservationTime(reservation._date)}
                                </p>
                                <p className="mt-0.5 text-[8px] uppercase tracking-wide text-white/30">
                                  {minutesUntil < 60
                                    ? `En ${minutesUntil} min`
                                    : minutesUntil < 1440
                                      ? `En ${Math.floor(minutesUntil / 60)} h`
                                      : dayLabel}
                                </p>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-center">
                        <p className="text-[10px] font-medium text-white/55">
                          No hay reservas próximas
                        </p>
                        <p className="mt-0.5 text-[9px] text-white/30">
                          No hay reservas futuras para esta mesa
                        </p>
                      </div>
                    )}
                  </section>

                  <button
                    type="button"
                    onClick={() =>
                      navigate("/dashboard/pos", {
                        state: {
                          selectedTableId: String(selectedTable.id),
                          selectedDiningOption: "dinein",
                        },
                      })
                    }
                    className={`${primaryButtonClass} min-h-10 w-full rounded-xl px-3 py-2 text-xs shadow-[0_6px_18px_rgba(165,31,43,.18)] sm:min-h-12 sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm sm:shadow-[0_8px_28px_rgba(165,31,43,.22)]`}
                  >
                    {activeOrdersByTable[String(selectedTable.id)]
                      ? "Continuar pedido"
                      : "Abrir mesa / Nuevo pedido"}
                  </button>

                  <button
                    type="button"
                    onClick={openReservationForm}
                    className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-400/[0.08] px-3 py-2 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-400/[0.13] sm:min-h-10 sm:gap-2 sm:rounded-xl sm:py-2.5 sm:text-xs"
                  >
                    <IconCalendarPlus size={16} /> Reservar esta mesa
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadTableQR(selectedTable)}
                    className={`${secondaryButtonClass} min-h-9 w-full gap-1.5 rounded-lg px-3 py-2 text-[11px] sm:min-h-10 sm:gap-2 sm:rounded-xl sm:py-2 sm:text-xs`}
                  >
                    <IconQrcode size={16} /> Descargar QR de la mesa
                  </button>

                  <div className="border-t border-white/[0.08] pt-2.5 sm:pt-3">
                    <p className="mb-1.5 text-[8px] font-bold uppercase tracking-[0.16em] text-white/35 sm:mb-2 sm:text-[9px]">
                      Acciones rápidas
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                      {getTableStatus(selectedTable) !== "free" ? (
                        <button
                          type="button"
                          onClick={() => changeStatus("")}
                          disabled={!!activeOrdersByTable[String(selectedTable.id)]}
                          className="min-h-9 rounded-lg border border-emerald-400/25 px-2 py-1.5 text-[10px] font-medium text-emerald-300 transition hover:bg-emerald-400/[0.08] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-10 sm:rounded-xl sm:py-2 sm:text-[11px]"
                        >
                          Marcar libre
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => changeStatus("occupied")}
                          className="min-h-9 rounded-lg border border-rose-400/25 px-2 py-1.5 text-[10px] font-medium text-rose-300 transition hover:bg-rose-400/[0.08] sm:min-h-10 sm:rounded-xl sm:py-2 sm:text-[11px]"
                        >
                          Marcar ocupada
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          changeStatus(
                            getTableStatus(selectedTable) === "cleaning" ? "" : "cleaning"
                          )
                        }
                        disabled={!!activeOrdersByTable[String(selectedTable.id)]}
                        className="min-h-9 rounded-lg border border-amber-400/25 px-2 py-1.5 text-[10px] font-medium text-amber-200 transition hover:bg-amber-400/[0.08] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-10 sm:rounded-xl sm:py-2 sm:text-[11px]"
                      >
                        {getTableStatus(selectedTable) === "cleaning"
                          ? "Quitar limpieza"
                          : "En limpieza"}
                      </button>
                    </div>
                    {!!activeOrdersByTable[String(selectedTable.id)] && (
                      <p className="mt-2 text-[10px] leading-relaxed text-white/35">
                        Para liberar esta mesa, primero termina o cobra el pedido desde el TPV.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-3 sm:px-5 lg:px-0 lg:pb-2">
                  <section className="rounded-2xl border border-white/[0.09] bg-white/[0.025] p-3">
                    <p className="text-xs font-semibold text-white">Capacidad</p>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => changeCapacity(-1)}
                        aria-label="Restar capacidad"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-white/70 hover:bg-white/[0.07]"
                      >
                        <IconMinus size={16} />
                      </button>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={capacityDraft}
                        onChange={(event) => setCapacityDraft(event.target.value)}
                        className="h-10 w-20 rounded-xl border border-white/10 bg-black/30 text-center text-sm font-semibold text-white outline-none focus:border-white/30"
                      />
                      <button
                        type="button"
                        onClick={() => changeCapacity(1)}
                        aria-label="Sumar capacidad"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-white/70 hover:bg-white/[0.07]"
                      >
                        <IconPlus size={16} />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={savingCapacity || Number(capacityDraft) === Number(selectedTable.seating_capacity)}
                      onClick={saveCapacity}
                      className={`${primaryButtonClass} mt-3 w-full min-h-10 text-xs`}
                    >
                      {savingCapacity ? "Guardando…" : "Guardar capacidad"}
                    </button>
                  </section>

                  <section>
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Forma de mesa
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {["round", "square", "rectangle"].map((shape) => {
                        const isActive = (layout[selectedTable.id]?.shape || "round") === shape;
                        return (
                          <button
                            key={shape}
                            type="button"
                            onClick={() =>
                              updateTableLayout(selectedTable.id, {
                                shape,
                                width: shape === "rectangle" ? 140 : 100,
                                height: 100,
                              })
                            }
                            className={`min-h-16 rounded-xl border px-1.5 py-2 text-[10px] transition ${
                              isActive
                                ? "border-restro-green/70 bg-restro-green/10 text-restro-green"
                                : "border-white/10 text-white/55 hover:bg-white/[0.04]"
                            }`}
                          >
                            <span
                              className={`mx-auto mb-1.5 block h-5 border-2 border-current ${
                                shape === "round"
                                  ? "w-5 rounded-full"
                                  : shape === "square"
                                    ? "w-5 rounded-md"
                                    : "w-8 rounded-md"
                              }`}
                            />
                            {shape === "round"
                              ? "Redonda"
                              : shape === "square"
                                ? "Cuadrada"
                                : "Rectangular"}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section>
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Dimensiones · metros
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="min-w-0 text-[10px] text-white/45">
                        Ancho
                        <input
                          type="number"
                          min="0.3"
                          max={room.width}
                          step="0.1"
                          value={((layout[selectedTable.id]?.width || 100) / 100).toFixed(2)}
                          onChange={(event) => {
                            const width = clamp(
                              Number(event.target.value || 0.3) * 100,
                              MIN_OBJECT_SIZE_CM,
                              room.width * (100 - PLAN_INSET * 2)
                            );
                            const currentShape = layout[selectedTable.id]?.shape || "round";
                            updateTableLayout(selectedTable.id, {
                              width,
                              ...(currentShape === "round" ? { height: width } : {}),
                            });
                          }}
                          className={inputClass}
                        />
                      </label>
                      <label className="min-w-0 text-[10px] text-white/45">
                        Alto
                        <input
                          type="number"
                          min="0.3"
                          max={room.height}
                          step="0.1"
                          value={((layout[selectedTable.id]?.height || 100) / 100).toFixed(2)}
                          disabled={(layout[selectedTable.id]?.shape || "round") === "round"}
                          onChange={(event) =>
                            updateTableLayout(selectedTable.id, {
                              height: clamp(
                                Number(event.target.value || 0.3) * 100,
                                MIN_OBJECT_SIZE_CM,
                                room.height * (100 - PLAN_INSET * 2)
                              ),
                            })
                          }
                          className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-35`}
                        />
                      </label>
                    </div>
                  </section>

                  <button
                    type="button"
                    onClick={() => handleDeleteTable(selectedTable)}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-400/25 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-400/[0.08]"
                  >
                    <IconTrash size={15} /> Eliminar mesa
                  </button>
                </div>
              )}
            </>
          ) : selectedFixture && isEditing && zone === "interior" ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] px-4 pb-3 sm:px-5 lg:px-0">
                <div className="min-w-0">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/35">
                    Elemento seleccionado
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-white">
                    {selectedFixture === "bar" ? "Barra" : "Cocina"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-white/60 hover:bg-white/[0.07]"
                  aria-label="Cerrar panel"
                >
                  <IconX size={18} />
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-white/45">
                Arrastra el elemento para moverlo. Utiliza las esquinas para cambiar sus dimensiones.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="min-w-0 text-[10px] text-white/45">
                  Ancho · m
                  <input
                    type="number"
                    min="0.3"
                    max={room.width}
                    step="0.1"
                    value={(fixtures[selectedFixture].width / 100).toFixed(2)}
                    onChange={(event) =>
                      updateFixture(selectedFixture, {
                        width: clamp(
                          Number(event.target.value || 0.3) * 100,
                          MIN_OBJECT_SIZE_CM,
                          room.width * (100 - PLAN_INSET * 2)
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="min-w-0 text-[10px] text-white/45">
                  Alto · m
                  <input
                    type="number"
                    min="0.3"
                    max={room.height}
                    step="0.1"
                    value={(fixtures[selectedFixture].height / 100).toFixed(2)}
                    onChange={(event) =>
                      updateFixture(selectedFixture, {
                        height: clamp(
                          Number(event.target.value || 0.3) * 100,
                          MIN_OBJECT_SIZE_CM,
                          room.height * (100 - PLAN_INSET * 2)
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
              </div>
            </>
          ) : (
            <div className="flex min-h-24 flex-col items-center justify-center text-center lg:min-h-0 lg:flex-1">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.035] text-white/35">
                <IconArmchair2 size={22} />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-white/85">
                {isEditing ? "Selecciona un elemento" : "Selecciona una mesa"}
              </h3>
              <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-white/40">
                {isEditing
                  ? zone === "terraza"
                    ? "Selecciona una mesa y arrástrala para ajustar su distribución."
                    : "Selecciona una mesa, la barra o la cocina para ajustar su distribución."
                  : "Toca una mesa para abrir su pedido, consultar reservas y gestionar su estado."}
              </p>
              {isEditing && (
                <p className="mt-2 text-[10px] text-restro-green">
                  Arrastrar para mover · Esquinas para redimensionar
                </p>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="mt-3 rounded-lg border border-white/10 px-3 py-1.5 text-[11px] text-white/55 hover:bg-white/[0.06] lg:hidden"
              >
                Cerrar
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* ROOM SETTINGS MODAL */}
      {showRoomSettings && (
        <Modal onClose={() => setShowRoomSettings(false)} labelledBy="room-modal-title" wide>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">
                Configuración del plano
              </p>
              <h2 id="room-modal-title" className="mt-1 text-xl font-semibold text-white sm:text-2xl">
                Dimensiones del {zone === "terraza" ? "exterior" : "local"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowRoomSettings(false)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-white/60 hover:bg-white/[0.07]"
              aria-label="Cerrar"
            >
              <IconX size={18} />
            </button>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-white/45">
            Introduce las medidas reales. El plano mantendrá la proporción y ajustará los elementos para que no salgan del perímetro.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="min-w-0 text-xs text-white/55">
              Ancho · metros
              <input
                type="number"
                min="0.5"
                max="100"
                step="0.1"
                value={room.width}
                onChange={(event) => updateRoom({ width: clamp(Number(event.target.value) || 0.5, 0.5, 100) })}
                className={inputClass}
              />
            </label>
            <label className="min-w-0 text-xs text-white/55">
              Largo · metros
              <input
                type="number"
                min="0.5"
                max="100"
                step="0.1"
                value={room.height}
                onChange={(event) => updateRoom({ height: clamp(Number(event.target.value) || 0.5, 0.5, 100) })}
                className={inputClass}
              />
            </label>
          </div>

          {zone === "interior" && (
            <div className="mt-5 border-t border-white/[0.08] pt-4">
              <p className="mb-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white/35">
                Restablecer elementos
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => updateFixture("bar", DEFAULT_FIXTURES.bar)}
                  className={secondaryButtonClass}
                >
                  Restablecer barra
                </button>
                <button
                  type="button"
                  onClick={() => updateFixture("kitchen", DEFAULT_FIXTURES.kitchen)}
                  className={secondaryButtonClass}
                >
                  Restablecer cocina
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowRoomSettings(false)}
            className={`${primaryButtonClass} mt-6 w-full`}
          >
            Guardar y cerrar
          </button>
        </Modal>
      )}

      {/* RESERVATION MODAL */}
      {showReservation && selectedTable && (
        <Modal
          onClose={() => {
            if (!savingReservation) setShowReservation(false);
          }}
          labelledBy="reservation-modal-title"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">
                Nueva reserva
              </p>
              <h2 id="reservation-modal-title" className="mt-1 truncate text-xl font-semibold text-white">
                {selectedTable.table_title}
              </h2>
              <p className="mt-1 text-xs text-white/40">
                {selectedTable.floor} · Capacidad: {selectedTable.seating_capacity} personas
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReservation(false)}
              disabled={savingReservation}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-white/60 hover:bg-white/[0.07] disabled:opacity-40"
              aria-label="Cerrar"
            >
              <IconX size={18} />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <label className="block min-w-0 text-xs font-medium text-white/55">
              Nombre de la reserva
              <input
                autoFocus
                value={reservationName}
                onChange={(event) => setReservationName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleCreateReservation();
                }}
                placeholder="Ej. Marta García"
                maxLength={100}
                className={inputClass}
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="min-w-0 text-xs text-white/55">
                Fecha y hora
                <input
                  type="datetime-local"
                  min={getLocalDateTimeValue()}
                  value={reservationDate}
                  onChange={(event) => setReservationDate(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="min-w-0 text-xs text-white/55">
                Personas
                <input
                  type="number"
                  min="1"
                  max={selectedTable.seating_capacity || 50}
                  value={reservationPeople}
                  onChange={(event) => setReservationPeople(event.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <label className="block min-w-0 text-xs text-white/55">
              Notas (opcional)
              <textarea
                value={reservationNotes}
                onChange={(event) => setReservationNotes(event.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Alergias, trona, ocasión especial…"
                className={`${inputClass} resize-y`}
              />
            </label>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setShowReservation(false)}
              disabled={savingReservation}
              className={secondaryButtonClass}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleCreateReservation}
              disabled={savingReservation || !reservationName.trim()}
              className={primaryButtonClass}
            >
              {savingReservation ? "Guardando…" : "Confirmar reserva"}
            </button>
          </div>
        </Modal>
      )}

      {/* ADD TABLE MODAL */}
      {showAdd && (
        <Modal onClose={() => setShowAdd(false)} labelledBy="add-table-modal-title">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">
                Nueva mesa · {zone === "terraza" ? "Terraza" : "Interior"}
              </p>
              <h2 id="add-table-modal-title" className="mt-1 text-xl font-semibold text-white sm:text-2xl">
                Añadir al plano
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-white/60 hover:bg-white/[0.07]"
              aria-label="Cerrar"
            >
              <IconX size={18} />
            </button>
          </div>

          <label className="mt-5 block min-w-0 text-xs font-medium text-white/55">
            Nombre o número
            <input
              autoFocus
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleAddTable();
              }}
              placeholder="Ej. Mesa 01"
              maxLength={60}
              className={inputClass}
            />
          </label>

          <div className="mt-5">
            <p className="text-xs font-medium text-white/55">Capacidad</p>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setNewCapacity((value) => Math.max(1, Number(value) - 1))}
                aria-label="Restar capacidad"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-white/70 hover:bg-white/[0.07]"
              >
                <IconMinus size={16} />
              </button>
              <span className="min-w-10 text-center text-lg font-semibold tabular-nums text-white">
                {newCapacity}
              </span>
              <button
                type="button"
                onClick={() => setNewCapacity((value) => Math.min(50, Number(value) + 1))}
                aria-label="Sumar capacidad"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-white/70 hover:bg-white/[0.07]"
              >
                <IconPlus size={16} />
              </button>
              <span className="text-xs text-white/35">personas</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              disabled={saving}
              className={secondaryButtonClass}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving || !newTitle.trim()}
              onClick={handleAddTable}
              className={primaryButtonClass}
            >
              {saving ? "Creando…" : "Crear mesa"}
            </button>
          </div>
        </Modal>
      )}

      <style>{`
        .touch-none { -webkit-user-select: none; user-select: none; }
        button, [role="button"] { -webkit-tap-highlight-color: transparent; }
        @media (max-width: 1023px) {
          [aria-label="Detalles de la selección"] {
            padding-top: 0;
            padding-bottom: env(safe-area-inset-bottom);
            -webkit-backdrop-filter: blur(24px);
            overscroll-behavior: contain;
          }
          [aria-label="Detalles de la selección"] button {
            min-height: 40px;
            touch-action: manipulation;
          }
        }
        @media (max-width: 640px) {
          input, textarea, select { font-size: 16px; }
        }
        @media (max-height: 620px) and (max-width: 1023px) {
          [aria-label="Detalles de la selección"] { height: 76dvh; }
        }
        @media (prefers-reduced-motion: reduce) {
          .touch-none *, .touch-none { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
        }
      `}</style>
    </Page>
  );
}
