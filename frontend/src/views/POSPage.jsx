import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import AsyncCreatableSelect from 'react-select/async-creatable';
import {
  IconPlus, IconMinus, IconNotes, IconArmchair, IconSearch, IconDeviceFloppy, IconChefHat, IconCash,
  IconNote, IconTrash, IconClipboardList, IconX, IconClearAll, IconPencil, IconCheck, IconQrcode,
  IconUser, IconRotate, IconArmchair2, IconAlertTriangleFilled, IconShoppingCart, IconPhoto, IconAdjustments,
} from '@tabler/icons-react';
import Page from '../components/Page';
import DialogAddCustomer from '../components/DialogAddCustomer';
import { iconStroke } from '../config/config';
import { CURRENCIES } from '../config/currencies.config';
import { PAYMENT_ICONS } from '../config/payment_icons';
import {
  cancelAllQROrders, cancelQROrder, createOrder, createOrderAndInvoice,
  getDrafts, getQROrders, getQROrdersCount, initPOS, setDrafts,
} from '../controllers/pos.controller';
import { searchCustomer } from '../controllers/customers.controller';
import { setDetailsForReceiptPrint } from '../helpers/ReceiptHelper';
import { getImageURL } from '../helpers/ImageHelper';
import { getUserDetailsInLocalStorage } from '../helpers/UserDetails';
import { SocketContext } from '../contexts/SocketContext';
import { initSocket } from '../utils/socket';
import { useTheme } from '../contexts/ThemeContext';

/* ───────────── helpers ───────────── */
const openModal = (id) => document.getElementById(id)?.showModal();
const closeModal = (id) => document.getElementById(id)?.close();
const cx = (...c) => c.filter(Boolean).join(' ');
const sameSet = (a = [], b = []) => {
  const x = a.map(String).sort(), y = b.map(String).sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

// ¿Hay stock para preparar N unidades (según receta, variante, extras y ingredientes quitados)?
function canPrepare(item, qty = 1, variantId = null, addonIds = [], removedIds = []) {
  const removed = new Set(removedIds.map(String));
  const addons = addonIds.map(String);
  const usage = {};
  (item?.recipeItems || []).forEach((r) => {
    if (removed.has(String(r.inventory_item_id))) return;
    const applies =
      (r.variant_id === 0 && r.addon_id === 0) ||
      (r.variant_id > 0 && r.variant_id == variantId) ||
      (r.addon_id > 0 && addons.includes(String(r.addon_id)));
    if (!applies) return;
    const u = (usage[r.inventory_item_id] ||= { need: 0, have: parseFloat(r.current_quantity || 0) });
    u.need += parseFloat(r.recipe_quantity) * qty;
  });
  return Object.values(usage).every((u) => u.have >= u.need);
}

function calcSummary(cart, serviceCharge) {
  let itemsTotal = 0, taxTotal = 0, payableTotal = 0;
  cart.forEach((it) => {
    const line = Number(it.price) * Number(it.quantity);
    const rate = Number(it.tax_rate);
    if (it.tax_type === 'exclusive') {
      const tax = (line * rate) / 100;
      taxTotal += tax; itemsTotal += line; payableTotal += line + tax;
    } else if (it.tax_type === 'inclusive') {
      const tax = line - line * (100 / (100 + rate));
      taxTotal += tax; itemsTotal += line - tax; payableTotal += line;
    } else {
      itemsTotal += line; payableTotal += line;
    }
  });
  const serviceChargeTotal = serviceCharge ? (itemsTotal * Number(serviceCharge)) / 100 : 0;
  return { itemsTotal, taxTotal, serviceChargeTotal, payableTotal: payableTotal + serviceChargeTotal };
}

// Stock bajo / unidades posibles para una variante o extra
function stockInfo(recipeItems = [], match) {
  const rows = recipeItems.filter(match);
  if (!rows.length) return { low: false, left: null };
  const left = Math.min(...rows.map((r) => Math.floor(parseFloat(r.current_quantity || 0) / parseFloat(r.recipe_quantity || 1))));
  const low = rows.some((r) => parseFloat(r.current_quantity) <= parseFloat(r.min_quantity_threshold));
  return { low, left };
}

/* ───────────── UI pequeños ───────────── */
function Modal({ id, title, children, footer, headerExtra }) {
  return (
    <dialog id={id} className="modal modal-bottom sm:modal-middle">
      <div className="modal-box flex max-h-[92dvh] flex-col border border-restro-border-green p-0 dark:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-restro-border-green px-5 py-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <div className="flex items-center gap-1">
            {headerExtra}
            <button type="button" aria-label="Cerrar" onClick={() => closeModal(id)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-restro-gray hover:bg-restro-button-hover">
              <IconX size={18} stroke={iconStroke} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-restro-border-green px-5 py-4">{footer}</div>}
      </div>
      <form method="dialog" className="modal-backdrop"><button aria-label="Cerrar">close</button></form>
    </dialog>
  );
}

const Btn = ({ primary, className, ...p }) => (
  <button type="button" {...p}
    className={cx('flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40',
      primary ? 'bg-restro-green text-white hover:bg-restro-green-button-hover' : 'border border-restro-border-green bg-restro-gray hover:bg-restro-button-hover', className)} />
);

const IconBtn = ({ className, children, badge, ...p }) => (
  <button type="button" {...p}
    className={cx('relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-restro-border-green bg-restro-gray transition hover:bg-restro-button-hover', className)}>
    {children}
    {badge > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{badge}</span>}
  </button>
);

function Stepper({ value, onMinus, onPlus, size = 'h-9 w-9' }) {
  return (
    <div className="flex items-center rounded-xl border border-restro-border-green bg-background p-0.5">
      <button type="button" onClick={onMinus} aria-label="Menos" className={cx(size, 'flex items-center justify-center rounded-lg hover:bg-restro-gray')}><IconMinus size={16} stroke={iconStroke} /></button>
      <span className="min-w-7 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button type="button" onClick={onPlus} aria-label="Más" className={cx(size, 'flex items-center justify-center rounded-lg hover:bg-restro-gray')}><IconPlus size={16} stroke={iconStroke} /></button>
    </div>
  );
}

function SummaryRows({ summary, currency }) {
  const rows = [['pos.items_net_total', summary.itemsTotal, ''], ['pos.tax_total', summary.taxTotal, '+'], ['pos.service_charge_total', summary.serviceChargeTotal, '+']];
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {rows.map(([k, v, p]) => (
        <div key={k} className="flex items-center justify-between text-sm text-gray-500">
          <span>{t(k)}</span><span className="tabular-nums">{p}{currency}{v.toFixed(2)}</span>
        </div>
      ))}
      <div className="flex items-center justify-between border-t border-restro-border-green pt-3">
        <span className="text-lg font-semibold">{t('pos.payable_total')}</span>
        <span className="text-2xl font-bold text-restro-green tabular-nums">{currency}{summary.payableTotal.toFixed(2)}</span>
      </div>
    </div>
  );
}

// Tarjeta de producto con foto (carga diferida y respaldo si falla)
const ProductCard = React.memo(function ProductCard({ item, currency, onTap, onCustomize }) {
  const [broken, setBroken] = useState(false);
  const variants = item.variants || [];
  const price = variants.length ? Math.min(...variants.map((v) => Number(v.price))) : Number(item.price);
  const hasOptions = variants.length > 0 || (item.addons || []).length > 0;
  const hasIngredients = (item.recipeItems || []).some((r) => Number(r.variant_id) === 0 && Number(r.addon_id) === 0);
  const src = item.image && !broken ? getImageURL(item.image) : null;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-restro-border-green bg-background text-left transition active:scale-[0.98]">
      <button type="button" onClick={() => onTap(item)} className="flex flex-1 flex-col text-left">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-restro-gray">
          {src ? (
            <img src={src} alt={item.title} loading="lazy" decoding="async" onError={() => setBroken(true)} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-gray-400"><IconPhoto size={30} stroke={1.3} /></div>
          )}
          {hasOptions && <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">Opciones</span>}
        </div>
        <div className="flex flex-1 flex-col justify-between gap-1 p-2.5">
          <p className="line-clamp-2 text-sm font-semibold leading-tight">{item.title}</p>
          <p className="text-sm font-bold text-restro-green tabular-nums">{variants.length > 1 ? 'Desde ' : ''}{currency}{price.toFixed(2)}</p>
        </div>
      </button>
      {hasIngredients && !hasOptions && (
        <button type="button" aria-label="Personalizar" onClick={() => onCustomize(item)}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
          <IconAdjustments size={16} stroke={iconStroke} />
        </button>
      )}
    </div>
  );
});

/* ───────────── Calculadora de cuenta (solo visual) ───────────── */
function SplitCalculator({ cart, currency, summary }) {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState(2);
  const [mode, setMode] = useState('equal');
  const [assign, setAssign] = useState({});

  const equal = useMemo(() => {
    const total = Math.max(0, Math.round(summary.payableTotal * 100));
    const base = Math.floor(total / people), rest = total % people;
    return Array.from({ length: people }, (_, i) => (base + (i < rest ? 1 : 0)) / 100);
  }, [summary.payableTotal, people]);

  const alloc = (idx) => {
    const qty = Math.max(0, Math.floor(Number(cart[idx]?.quantity || 0)));
    const saved = assign[idx] || [];
    const a = Array.from({ length: people }, (_, p) => Math.max(0, Math.floor(saved[p] || 0)));
    let sum = a.reduce((s, v) => s + v, 0);
    for (let i = a.length - 1; sum > qty && i >= 0; i--) { const r = Math.min(a[i], sum - qty); a[i] -= r; sum -= r; }
    return { a, left: Math.max(0, qty - sum), done: sum, qty };
  };
  const change = (idx, p, d) => {
    const { a, left } = alloc(idx);
    if ((d > 0 && left < 1) || a[p] + d < 0) return;
    const n = [...a]; n[p] += d;
    setAssign((s) => ({ ...s, [idx]: n }));
  };

  const complete = cart.length > 0 && cart.every((_, i) => alloc(i).left === 0);
  const byProduct = useMemo(() => {
    const tot = Array(people).fill(0), net = Array(people).fill(0);
    cart.forEach((it, i) => {
      const price = Number(it.price || 0), rate = Number(it.tax_rate || 0);
      alloc(i).a.forEach((q, p) => {
        if (!q) return;
        const line = price * q;
        tot[p] += it.tax_type === 'exclusive' ? line * (1 + rate / 100) : line;
        net[p] += it.tax_type === 'inclusive' ? line / (1 + rate / 100) : line;
      });
    });
    if (summary.itemsTotal > 0 && summary.serviceChargeTotal > 0) net.forEach((n, p) => { tot[p] += (n / summary.itemsTotal) * summary.serviceChargeTotal; });
    const cents = tot.map((v) => Math.round(v * 100));
    if (complete) cents[cents.length - 1] += Math.round(summary.payableTotal * 100) - cents.reduce((s, v) => s + v, 0);
    return cents.map((c) => c / 100);
    // eslint-disable-next-line
  }, [cart, assign, people, summary]);

  const rows = mode === 'equal' ? equal : byProduct;
  return (
    <div className="mt-5">
      <Btn onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full justify-between">
        <span className="flex items-center gap-2"><IconUser size={18} stroke={iconStroke} />Dividir cuenta</span>
        <span className="text-restro-green">{open ? 'Ocultar' : 'Calcular'}</span>
      </Btn>
      {open && (
        <div className="mt-3 space-y-4 rounded-2xl border border-restro-border-green bg-restro-gray/60 p-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-background p-1">
            {[['equal', 'A partes iguales'], ['products', 'Por productos']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setMode(k)}
                className={cx('rounded-lg px-3 py-2 text-sm font-semibold transition', mode === k ? 'bg-restro-green text-white' : '')}>{l}</button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Personas</span>
            <Stepper value={people} onMinus={() => setPeople((n) => Math.max(2, n - 1))} onPlus={() => setPeople((n) => Math.min(20, n + 1))} />
          </div>

          {mode === 'products' && cart.map((it, i) => {
            const { a, left } = alloc(i);
            return (
              <div key={i} className={cx('rounded-xl border p-3', left === 0 ? 'border-restro-green/50 bg-restro-green/5' : 'border-restro-border-green bg-background')}>
                <div className="flex items-center justify-between gap-2">
                  <p className={cx('text-sm font-semibold', left === 0 && 'text-gray-500 line-through')}>{it.title} × {it.quantity}</p>
                  <span className={cx('text-xs font-semibold', left === 0 ? 'text-restro-green' : 'text-amber-600')}>{left === 0 ? 'Asignado ✓' : `Quedan ${left}`}</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {a.map((q, p) => (
                    <div key={p} className="flex items-center justify-between rounded-lg bg-restro-gray/70 px-2 py-1.5">
                      <span className="text-xs font-medium">P{p + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <button type="button" disabled={q <= 0} onClick={() => change(i, p, -1)} aria-label={`Quitar a persona ${p + 1}`} className="h-7 w-7 rounded-md border border-restro-border-green bg-background disabled:opacity-30"><IconMinus size={13} className="mx-auto" /></button>
                        <span className="min-w-4 text-center text-xs font-bold tabular-nums">{q}</span>
                        <button type="button" disabled={left <= 0} onClick={() => change(i, p, 1)} aria-label={`Asignar a persona ${p + 1}`} className="h-7 w-7 rounded-md border border-restro-border-green bg-background disabled:opacity-30"><IconPlus size={13} className="mx-auto" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="rounded-xl bg-background p-3">
            {rows.map((v, i) => (
              <div key={i} className="flex justify-between py-1 text-sm"><span>Persona {i + 1}</span><span className="font-semibold tabular-nums">{currency}{v.toFixed(2)}</span></div>
            ))}
            <div className="mt-2 flex justify-between border-t border-restro-border-green pt-2 text-sm">
              <span className="text-gray-500">Total</span>
              <span className="font-bold tabular-nums">{currency}{rows.reduce((s, v) => s + v, 0).toFixed(2)}</span>
            </div>
          </div>
          {mode === 'products' && !complete && <p className="text-xs text-amber-600">Quedan unidades sin asignar.</p>}
          <p className="text-[11px] text-gray-500">Es solo una calculadora: el cobro y la factura siguen siendo una única operación.</p>
        </div>
      )}
    </div>
  );
}

/* ───────────── Página ───────────── */
export default function POSPage() {
  const { t } = useTranslation();
  const user = getUserDetailsInLocalStorage();
  const { socket, isSocketConnected } = useContext(SocketContext);
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const tapRef = useRef(null);

  const [data, setData] = useState(null);
  const [cart, setCart] = useState([]);
  const [cust, setCust] = useState({ type: 'WALKIN', customer: null });
  const [dining, setDining] = useState('');
  const [tableId, setTableId] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [qr, setQr] = useState({ count: 0, orders: [], selected: null });
  const [drafts, setDraftList] = useState([]);
  const [draftName, setDraftName] = useState('');
  const [noteDraft, setNoteDraft] = useState({ index: null, text: '' });
  const [payment, setPayment] = useState(null);
  const [lastOrder, setLastOrder] = useState({ tokenNo: null, orderId: null });
  const [newCustomerName, setNewCustomerName] = useState(null);
  const [config, setConfig] = useState({ itemId: null, variantId: null, addons: [], removed: [] });
  const [busy, setBusy] = useState(false);

  const tap = () => { try { (tapRef.current ||= new Audio('/tap.mp3')).play()?.catch(() => {}); } catch { /* sin audio */ } };

  /* carga inicial + sockets */
  const fetchQrCount = async () => {
    const res = await getQROrdersCount();
    return res.status === 200 ? res.data?.totalQROrders || 0 : 0;
  };
  const loadPOS = async () => {
    try {
      const res = await initPOS();
      if (res.status !== 200) return;
      const d = res.data;
      const currency = CURRENCIES.find((c) => c.cc == d?.storeSettings?.currency)?.symbol || '';
      let count = 0;
      try { count = await fetchQrCount(); } catch (e) { console.log(e); }
      setData({ ...d, currency });
      setQr((q) => ({ ...q, count }));
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    loadPOS();
    if (!isSocketConnected) initSocket();
    socket?.emit('authenticate', user.tenant_id);
    const onQr = async () => { try { const count = await fetchQrCount(); setQr((q) => ({ ...q, count })); } catch (e) { console.log(e); } };
    socket?.on('new_qrorder', onQr);
    return () => socket?.off('new_qrorder', onQr);
    // eslint-disable-next-line
  }, []);

  // Abrir una mesa desde el plano de sala
  useEffect(() => {
    const id = location.state?.selectedTableId;
    if (!id) return;
    setDining(location.state?.selectedDiningOption || 'dinein');
    setTableId(String(id));
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line
  }, [location.key]);

  const sendNewOrderEvent = (tokenNo, orderId) => {
    if (!isSocketConnected) initSocket();
    socket?.emit('new_order_backend', { tokenNo, orderId }, user.tenant_id);
  };

  /* derivados (memoizados) */
  const menuItems = data?.menuItems || [];
  const categories = useMemo(() => (data?.categories || []).filter((c) => c.is_enabled), [data]);
  const currency = data?.currency || '';
  const summary = useMemo(() => calcSummary(cart, data?.serviceCharge), [cart, data?.serviceCharge]);
  const cartCount = useMemo(() => cart.reduce((s, i) => s + Number(i.quantity || 0), 0), [cart]);
  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((i) => (category === 'all' || i.category_id == category) && (!q || String(i.title).toLowerCase().includes(q)));
  }, [menuItems, category, search]);

  if (!data) {
    return (
      <Page className="px-4 py-3">
        <div className="skeleton mt-4 flex h-[calc(100dvh-136px)] gap-4">
          <div className="h-full flex-1 rounded-2xl" /><div className="hidden h-full w-[380px] rounded-2xl md:block" />
        </div>
      </Page>
    );
  }

  /* carrito */
  const addItemToCart = (item) => {
    const addons = (item.addons_ids || []).map(String);
    const idx = cart.findIndex((c) => c.id === item.id && String(c.variant_id || '') === String(item.variant_id || '')
      && sameSet(c.addons_ids, addons) && sameSet(c.removed_ingredients_ids, item.removed_ingredients_ids) && !c.notes);
    const nextQty = idx >= 0 ? Number(cart[idx].quantity || 0) + 1 : 1;
    if (!canPrepare(item, nextQty, item.variant_id || null, addons, item.removed_ingredients_ids || [])) {
      toast.error(t('inventory.insufficient_stock_message_pos'));
      return false;
    }
    setCart((prev) => idx >= 0 ? prev.map((c, i) => (i === idx ? { ...c, quantity: nextQty } : c)) : [...prev, { ...item, quantity: 1, notes: null }]);
    tap();
    return true;
  };
  const changeQty = (index, delta) => {
    const it = cart[index];
    if (!it) return;
    const next = Number(it.quantity || 0) + delta;
    if (delta > 0 && !canPrepare(it, next, it.variant_id, it.addons_ids || [], it.removed_ingredients_ids || [])) {
      toast.error(t('inventory.insufficient_stock_message_pos'));
      return;
    }
    setCart((prev) => next <= 0 ? prev.filter((_, i) => i !== index) : prev.map((c, i) => (i === index ? { ...c, quantity: next } : c)));
    tap();
  };
  const removeItem = (index) => { setCart((prev) => prev.filter((_, i) => i !== index)); tap(); };

  const resetOrder = () => {
    setCart([]); setCust({ type: 'WALKIN', customer: null }); setDining(''); setTableId('');
    setQr((q) => ({ ...q, selected: null })); setCartOpen(false); setPayment(null);
  };

  /* tocar producto: opciones → modal; simple → directo */
  const onTapProduct = (item) => {
    if ((item.variants || []).length || (item.addons || []).length) openConfig(item);
    else addItemToCart(item);
  };
  const openConfig = (item) => {
    setConfig({ itemId: item.id, variantId: item.variants?.[0]?.id ?? null, addons: [], removed: [] });
    openModal('modal-config');
  };
  const toggle = (key, value) => setConfig((c) => ({ ...c, [key]: c[key].includes(value) ? c[key].filter((v) => v !== value) : [...c[key], value] }));

  const configItem = menuItems.find((i) => i.id == config.itemId);
  const isSingleAddon = Number(config.itemId) === 169; // "Llaunes": exactamente una bebida

  const confirmConfig = () => {
    const item = configItem;
    if (!item) return;
    if (isSingleAddon && config.addons.length !== 1) return toast.error('Selecciona una bebida para continuar.');
    const variant = config.variantId != null ? (item.variants || []).find((v) => v.id == config.variantId) : null;
    const addons = config.addons.map((id) => (item.addons || []).find((a) => a.id == id)).filter(Boolean);
    const price = parseFloat(variant?.price ?? item.price) + addons.reduce((s, a) => s + parseFloat(a.price), 0);
    const removedList = (item.recipeItems || []).filter((r) => config.removed.includes(String(r.inventory_item_id)));
    const removed = [...new Map(removedList.map((r) => [String(r.inventory_item_id), { id: String(r.inventory_item_id), title: r.ingredient_title }])).values()];

    const ok = addItemToCart({
      ...item, price, variant_id: config.variantId != null ? String(config.variantId) : null, variant,
      addons_ids: config.addons.map(String), addons,
      removed_ingredients_ids: removed.map((r) => r.id), removed_ingredients: removed,
    });
    if (ok) closeModal('modal-config');
  };

  /* notas */
  const openNote = (index, text) => { setNoteDraft({ index, text: text || '' }); openModal('modal-notes'); };
  const saveNote = () => {
    setCart((prev) => prev.map((c, i) => (i === noteDraft.index ? { ...c, notes: noteDraft.text.trim() || null } : c)));
    closeModal('modal-notes');
  };

  /* borradores */
  const openSaveDraft = () => { if (!cart.length) return toast.error(t('pos.empty_cart')); openModal('modal-save-draft'); };
  const saveDraft = () => {
    setDrafts([...getDrafts(), { nameRef: draftName, date: new Date().toLocaleString(), cart }]);
    setDraftName(''); setCart([]); closeModal('modal-save-draft');
  };
  const openDrafts = () => { setDraftList([...getDrafts()]); openModal('modal-drafts'); };
  const deleteDraft = (i) => { const n = getDrafts().filter((_, x) => x !== i); setDrafts(n); setDraftList(n); };
  const clearDrafts = () => { setDrafts([]); setDraftList([]); };
  const useDraft = (d) => { setCart([...d.cart]); closeModal('modal-drafts'); };

  /* pedidos QR */
  const openQr = async () => {
    try {
      const res = await getQROrders();
      if (res.status === 200) { setQr((q) => ({ ...q, orders: [...res.data] })); openModal('modal-qrorders'); }
    } catch (e) { console.log(e); }
  };
  const qrRequest = async (fn, onOk) => {
    if (!window.confirm(t('pos.delete_confirm'))) return;
    try {
      toast.loading(t('pos.please_wait'));
      const res = await fn();
      toast.dismiss();
      if (res.status === 200) { toast.success(res.data.message); onOk(); }
    } catch (e) {
      toast.dismiss(); toast.error(e?.response?.data?.message || t('pos.getting_issues'));
    }
  };
  const clearQr = () => qrRequest(cancelAllQROrders, () => { setQr((q) => ({ ...q, orders: [], count: 0 })); tap(); });
  const cancelQr = (id) => qrRequest(() => cancelQROrder(id), () => setQr((q) => ({ ...q, orders: q.orders.filter((o) => o.id != id), count: q.count - 1 })));
  const selectQr = (o) => {
    setCart(o.items.map((item) => ({
      ...item, id: item.item_id, title: item.item_title,
      addons_ids: item?.addons?.map((a) => a.id),
      variant: { id: item.variant_id, item_id: item.item_id, price: item.variant_price, title: item.variant_title },
      variant_id: item.variant_id || null,
    })));
    setQr((q) => ({ ...q, selected: o.id }));
    setDining(o.delivery_type || ''); setTableId(o.table_id ? String(o.table_id) : '');
    setCust({ type: o.customer_type, customer: { phone: o.customer_id, name: o.customer_name } });
    setCartOpen(true); tap(); closeModal('modal-qrorders');
  };

  /* clientes */
  const pickCustomer = (c) => {
    if (c) { setCust({ type: 'CUSTOMER', customer: { phone: c.value, name: c.label } }); closeModal('modal-search-customer'); }
    else setCust({ type: 'WALKIN', customer: null });
  };
  const searchCustomersAsync = async (input) => {
    try {
      if (!input) return [];
      const r = await searchCustomer(input);
      return r.status === 200 ? r.data.map((d) => ({ label: `${d.name} - (${d.phone})`, value: d.phone })) : [];
    } catch (e) { console.log(e); return []; }
  };

  /* envío / cobro */
  const getOrderContext = () => {
    if (!dining) return toast.error(t('pos.select_dining_option')), null;
    if (dining === 'dinein' && !tableId) return toast.error(t('pos.select_table')), null;
    return { deliveryType: dining, tableId: tableId || null };
  };
  const openSummary = (id) => {
    if (!cart.length) return toast.error(t('pos.empty_cart'));
    if (getOrderContext()) openModal(id);
  };

  const submitOrder = async (withPayment) => {
    if (busy) return;
    if (withPayment && !payment) return toast.error(t('orders.select_payment_method'));
    const ctx = getOrderContext();
    if (!ctx) return;
    const { deliveryType, tableId: tId } = ctx;
    setBusy(true);
    try {
      toast.loading(t('pos.please_wait'));
      const res = withPayment
        ? await createOrderAndInvoice(cart, deliveryType, cust.type, cust.customer, tId, summary.itemsTotal, summary.taxTotal, summary.serviceChargeTotal, summary.payableTotal, qr.selected, payment)
        : await createOrder(cart, deliveryType, cust.type, cust.customer, tId, qr.selected);
      toast.dismiss();
      if (res.status !== 200) return;
      const d = res.data;
      toast.success(d.message);
      closeModal(withPayment ? 'modal-pay' : 'modal-kitchen');

      const { printSettings, storeSettings, paymentTypes } = data;
      setDetailsForReceiptPrint({
        cartItems: cart, deliveryType, customerType: cust.type, customer: cust.customer, tableId: tId, currency, storeSettings, printSettings,
        ...summary, tokenNo: d.tokenNo, orderId: d.orderId,
        paymentMethod: withPayment ? paymentTypes.find((p) => p.id == payment)?.title : undefined,
      });
      sendNewOrderEvent(d.tokenNo, d.orderId);

      setQr((q) => q.selected ? { ...q, count: q.count - 1, orders: q.orders.filter((o) => o.id != q.selected), selected: null } : q);
      setLastOrder({ tokenNo: d.tokenNo, orderId: d.orderId });
      resetOrder();
      loadPOS();

      if (printSettings?.is_enable_print) {
        setTimeout(() => {
          const w = window.open('/print-receipt', '_blank', 'toolbar=yes,scrollbars=yes,resizable=yes,top=500,left=500,width=400,height=400');
          if (w) w.onload = () => setTimeout(() => w.print(), 800);
        }, 100);
        return;
      }
      openModal('modal-print-token');
    } catch (e) {
      toast.dismiss(); toast.error(e?.response?.data?.message || t('pos.something_went_wrong')); console.error(e);
    } finally { setBusy(false); }
  };

  const printToken = () => {
    const w = window.open('/print-token', '_blank', 'toolbar=yes,scrollbars=yes,resizable=yes,top=500,left=500,width=400,height=400');
    if (w) w.onload = () => setTimeout(() => w.print(), 400);
  };

  const dark = theme === 'black';
  const selectStyles = {
    control: (b) => ({ ...b, borderRadius: '0.75rem', minHeight: 44, boxShadow: 'none', backgroundColor: 'transparent', borderColor: dark ? '#232323' : '#e5e7eb' }),
    menuList: (b) => ({ ...b, maxHeight: 180, backgroundColor: dark ? '#232323' : '#fff' }),
    option: (b, s) => ({ ...b, color: dark ? '#f9fafb' : '#111827', backgroundColor: s.isFocused ? (dark ? '#292929' : '#e5e7eb') : dark ? '#232323' : '#fff' }),
    singleValue: (b) => ({ ...b, color: dark ? '#f9fafb' : '#111827' }),
    input: (b) => ({ ...b, color: dark ? '#f9fafb' : '#111827' }),
  };
  const fieldCls = 'min-h-11 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 text-sm outline-none focus:ring-2 focus:ring-restro-green/30';
  const diningOptions = [['dinein', t('pos.dinein')], ['takeaway', t('pos.takeaway')], ['delivery', t('pos.delivery')]];

  return (
    <Page className="flex min-h-0 min-w-0 flex-col overflow-x-hidden px-3 py-3 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:h-[calc(100dvh-136px)] md:flex-1 md:overflow-hidden md:px-4 md:pb-3">
      {/* Cabecera */}
      <header className="mb-3 flex shrink-0 items-center justify-between gap-3">
        <h3 className="truncate text-lg font-semibold tracking-tight">{t('pos.title')}</h3>
        <nav className="flex items-center gap-1.5">
          <IconBtn onClick={openQr} aria-label={t('pos.qr_menu_orders')} title={t('pos.qr_menu_orders')} badge={qr.count}><IconQrcode size={19} stroke={iconStroke} /></IconBtn>
          <IconBtn onClick={openDrafts} aria-label={t('pos.drafts_list')} title={t('pos.drafts_list')}><IconNotes size={19} stroke={iconStroke} /></IconBtn>
          <Link to="/dashboard/orders" aria-label={t('pos.table_orders')} title={t('pos.table_orders')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-restro-border-green bg-restro-gray hover:bg-restro-button-hover"><IconArmchair size={19} stroke={iconStroke} /></Link>
          <IconBtn onClick={() => { resetOrder(); tap(); }} aria-label={t('pos.new_order')} title={t('pos.new_order')} className="!border-transparent !bg-restro-green text-white hover:!bg-restro-green-button-hover"><IconPlus size={20} stroke={iconStroke} /></IconBtn>
        </nav>
      </header>

      <div className="relative flex min-w-0 flex-col gap-3 md:min-h-0 md:flex-1 md:flex-row md:gap-4">
        {/* Catálogo */}
        <section className={cx('min-w-0 flex-col rounded-2xl border border-restro-border-green bg-background md:flex md:min-h-0 md:flex-1 md:overflow-hidden', cartOpen ? 'hidden' : 'flex')}>
          <div className="sticky top-0 z-10 shrink-0 space-y-3 rounded-t-2xl border-b border-restro-border-green bg-background px-3 py-3 sm:px-4">
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-restro-border-green bg-restro-gray px-3 focus-within:ring-2 focus-within:ring-restro-green/30">
              <IconSearch size={18} stroke={iconStroke} className="shrink-0 text-gray-500" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} type="search" placeholder={t('appbar.search_placeholder')}
                className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-gray-500" />
              {search && <button type="button" aria-label="Limpiar búsqueda" onClick={() => setSearch('')} className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500"><IconX size={16} /></button>}
            </label>
            <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[{ id: 'all', title: t('pos.all') }, ...categories].map((c) => (
                <button key={c.id} type="button" onClick={() => setCategory(c.id)}
                  className={cx('min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold transition', category === c.id ? 'bg-restro-green text-white' : 'bg-restro-gray hover:bg-restro-button-hover')}>{c.title}</button>
              ))}
            </div>
          </div>

          <div className="min-w-0 p-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain">
            {visibleItems.length ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                {visibleItems.map((item) => <ProductCard key={item.id} item={item} currency={currency} onTap={onTapProduct} onCustomize={openConfig} />)}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center text-gray-500">
                <IconSearch size={28} stroke={1.5} /><p className="mt-2 text-sm">No hay productos que coincidan.</p>
              </div>
            )}
          </div>
        </section>

        {/* Pedido */}
        <section className={cx('min-w-0 flex-col rounded-2xl border border-restro-border-green bg-background md:flex md:min-h-0 md:w-[380px] md:shrink-0 md:overflow-hidden', cartOpen ? 'flex' : 'hidden')}>
          <div className="shrink-0 space-y-3 border-b border-restro-border-green p-3 sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <IconBtn className="md:hidden" onClick={() => setCartOpen(false)} aria-label="Volver al menú"><IconX size={18} stroke={iconStroke} /></IconBtn>
                <div>
                  <h3 className="text-base font-semibold">{t('pos.cart')}</h3>
                  <p className="text-xs text-gray-500">{cartCount} productos</p>
                </div>
              </div>
              {cart.length > 0 && <button type="button" onClick={() => { resetOrder(); tap(); }} className="rounded-lg px-3 py-2 text-xs font-medium text-restro-red hover:bg-restro-red/10">{t('pos.new_order')}</button>}
            </div>

            <button type="button" onClick={() => openModal('modal-search-customer')} className={cx(fieldCls, 'flex items-center gap-2 text-left hover:bg-restro-button-hover')}>
              <IconUser size={17} stroke={iconStroke} className="shrink-0 text-gray-500" />
              <span className="min-w-0 flex-1 truncate">{cust.type === 'WALKIN' ? t('pos.walkin_customer') : cust.customer?.name || t('pos.search_customer')}</span>
              <IconPencil size={15} stroke={iconStroke} className="shrink-0 text-gray-500" />
            </button>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-restro-gray p-1">
              {diningOptions.map(([v, l]) => (
                <button key={v} type="button" onClick={() => { setDining(v); if (v !== 'dinein') setTableId(''); }}
                  className={cx('min-h-9 rounded-lg px-2 text-xs font-semibold transition', dining === v ? 'bg-restro-green text-white' : 'hover:bg-restro-button-hover')}>{l}</button>
              ))}
            </div>
            {dining === 'dinein' && (
              <select value={tableId} onChange={(e) => setTableId(e.target.value)} className={fieldCls}>
                <option value="">{t('pos.select_table')}</option>
                {data.storeTables.map((tb) => <option key={tb.id} value={tb.id}>{tb.table_title} · {tb.floor}</option>)}
              </select>
            )}
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3">
            {cart.length === 0 ? (
              <div className="flex h-full min-h-48 flex-col items-center justify-center px-6 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-restro-gray text-gray-500"><IconClipboardList size={26} stroke={1.5} /></div>
                <p className="text-sm font-semibold">{t('pos.empty_cart')}</p>
                <p className="mt-1 text-xs text-gray-500">Toca un producto para añadirlo.</p>
                <Btn primary onClick={() => setCartOpen(false)} className="mt-4 md:hidden">Ver menú</Btn>
              </div>
            ) : cart.map((it, index) => (
              <article key={`${it.id}-${index}`} className="rounded-xl border border-restro-border-green bg-restro-gray/40 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug">{it.title}</p>
                    <p className="mt-0.5 text-xs text-gray-500">{it.variant?.title ? `${it.variant.title} · ` : ''}{currency}{Number(it.price || 0).toFixed(2)} / ud.</p>
                  </div>
                  <p className="shrink-0 text-sm font-bold tabular-nums">{currency}{(Number(it.price || 0) * Number(it.quantity || 0)).toFixed(2)}</p>
                </div>
                {(it.addons?.length > 0 || it.removed_ingredients?.length > 0 || it.notes) && (
                  <div className="mt-2 space-y-0.5 text-xs text-gray-500">
                    {it.addons?.length > 0 && <p>+ {it.addons.map((a) => a.title).join(', ')}</p>}
                    {it.removed_ingredients?.length > 0 && <p className="font-semibold text-red-400">Sin: {it.removed_ingredients.map((r) => r.title).join(', ')}</p>}
                    {it.notes && <p>{t('pos.notes')}: {it.notes}</p>}
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between">
                  <Stepper value={it.quantity} onMinus={() => changeQty(index, -1)} onPlus={() => changeQty(index, 1)} />
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => openNote(index, it.notes)} aria-label={t('pos.add_notes')} className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-restro-gray"><IconNote size={17} stroke={iconStroke} /></button>
                    <button type="button" onClick={() => removeItem(index)} aria-label={`${t('pos.delete')} ${it.title}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-restro-red hover:bg-restro-red/10"><IconTrash size={17} stroke={iconStroke} /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <footer className="shrink-0 border-t border-restro-border-green bg-background p-3 sm:p-4">
            <div className="mb-3 flex items-end justify-between">
              <span className="text-sm text-gray-500">{t('pos.payable_total')}</span>
              <span className="text-2xl font-bold tabular-nums">{currency}{summary.payableTotal.toFixed(2)}</span>
            </div>
            <div className="grid grid-cols-[auto_1fr_1.4fr] gap-2">
              <Btn onClick={openSaveDraft} aria-label={t('pos.draft')} title={t('pos.draft')} className="px-3"><IconDeviceFloppy size={18} stroke={iconStroke} /></Btn>
              <Btn onClick={() => openSummary('modal-kitchen')} disabled={!cart.length}><IconChefHat size={18} stroke={iconStroke} /><span className="truncate">Cocina</span></Btn>
              <Btn primary onClick={() => openSummary('modal-pay')} disabled={!cart.length}><IconCash size={18} stroke={iconStroke} /><span className="truncate">Cobrar</span></Btn>
            </div>
          </footer>
        </section>
      </div>

      {/* Barra flotante del pedido (móvil) */}
      {cart.length > 0 && !cartOpen && (
        <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 md:hidden">
          <button type="button" onClick={() => setCartOpen(true)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-restro-green px-4 py-3 text-white shadow-xl shadow-black/20 transition active:scale-[0.99]">
            <span className="flex items-center gap-3">
              <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                <IconShoppingCart size={20} />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-restro-green">{cartCount}</span>
              </span>
              <span className="text-sm font-semibold">Ver pedido</span>
            </span>
            <span className="text-base font-bold tabular-nums">{currency}{summary.payableTotal.toFixed(2)}</span>
          </button>
        </div>
      )}

      {/* Opciones del producto */}
      <Modal id="modal-config" title={configItem?.title || t('pos.select_variant_addons')}
        footer={<Btn primary onClick={confirmConfig} className="w-full">{t('pos.add')}</Btn>}>
        {configItem && (() => {
          const rec = configItem.recipeItems || [];
          const base = [...new Map(rec.filter((r) => Number(r.variant_id) === 0 && Number(r.addon_id) === 0).map((r) => [String(r.inventory_item_id), r])).values()];
          const lowBadge = (s) => s.low && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-yellow-100 px-1.5 py-0.5 text-[10px] font-medium text-yellow-800">
              <IconAlertTriangleFilled size={12} />{t('inventory.low_stock')} - {s.left} {t('inventory.qty')}
            </span>
          );
          const row = (key, checked, onChange, type, label, extra) => (
            <label key={key} className={cx('flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5', checked ? 'border-restro-green bg-restro-green/5' : 'border-restro-border-green')}>
              <input type={type} checked={checked} onChange={onChange} className={cx(type === 'radio' ? 'radio' : 'checkbox', 'mt-0.5 shrink-0')} />
              <span className="min-w-0 text-sm">{label}{extra}</span>
            </label>
          );
          return (
            <div className="space-y-5">
              {(configItem.variants || []).length > 0 && (
                <div>
                  <h4 className="mb-2 text-sm font-semibold">{t('pos.variants')}</h4>
                  <div className="space-y-2">
                    {configItem.variants.map((v) => row(v.id, config.variantId == v.id, () => setConfig((c) => ({ ...c, variantId: v.id })), 'radio',
                      <>{v.title} · {currency}{v.price}</>, lowBadge(stockInfo(rec, (r) => r.variant_id === v.id && r.addon_id === 0))))}
                  </div>
                </div>
              )}
              {(configItem.addons || []).length > 0 && (
                <div>
                  <h4 className="mb-2 text-sm font-semibold">{t('pos.addons')}</h4>
                  <div className="space-y-2">
                    {configItem.addons.map((a) => {
                      const id = String(a.id);
                      const checked = config.addons.includes(id);
                      const onChange = () => isSingleAddon ? setConfig((c) => ({ ...c, addons: [id] })) : toggle('addons', id);
                      return row(a.id, checked, onChange, isSingleAddon ? 'radio' : 'checkbox', <>{a.title} (+{currency}{a.price})</>,
                        lowBadge(stockInfo(rec, (r) => r.addon_id === a.id && r.variant_id === 0)));
                    })}
                  </div>
                </div>
              )}
              {base.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold">Quitar ingredientes</h4>
                  <p className="mb-2 text-xs text-gray-500">Marca lo que no debe llevar.</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {base.map((r) => { const id = String(r.inventory_item_id); return row(id, config.removed.includes(id), () => toggle('removed', id), 'checkbox', r.ingredient_title); })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Notas */}
      <Modal id="modal-notes" title={t('pos.add_notes')} footer={<Btn primary onClick={saveNote} className="w-full">{t('pos.save')}</Btn>}>
        <label htmlFor="note-text" className="mb-1 block text-sm text-gray-500">{t('pos.notes')} <span className="text-xs">({t('pos.100_max_characters')})</span></label>
        <input id="note-text" maxLength={100} value={noteDraft.text} onChange={(e) => setNoteDraft((n) => ({ ...n, text: e.target.value }))}
          onKeyDown={(e) => e.key === 'Enter' && saveNote()} placeholder={t('pos.notes_placeholder')} className={fieldCls} />
      </Modal>

      {/* Guardar borrador */}
      <Modal id="modal-save-draft" title={t('pos.save_cart_items_to_drafts')} footer={<Btn primary onClick={saveDraft} className="w-full">{t('pos.save')}</Btn>}>
        <label htmlFor="draft-name" className="mb-1 block text-sm text-gray-500">{t('pos.reference')}</label>
        <input id="draft-name" value={draftName} onChange={(e) => setDraftName(e.target.value)} placeholder={t('pos.enter_reference_name')} className={fieldCls} />
      </Modal>

      {/* Borradores */}
      <Modal id="modal-drafts" title={t('pos.drafts')}
        headerExtra={<button type="button" onClick={clearDrafts} aria-label="Borrar todos" className="flex h-9 w-9 items-center justify-center rounded-full text-red-500 hover:bg-restro-button-hover"><IconClearAll stroke={iconStroke} /></button>}>
        {drafts.length === 0 && <p className="py-8 text-center text-sm text-gray-500">No hay borradores guardados.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {drafts.map((d, i) => (
            <div key={i} className="flex items-center gap-2 rounded-2xl border border-restro-border-green p-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-restro-gray"><IconClipboardList stroke={iconStroke} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{t('pos.ref')}: {d.nameRef}</p>
                <p className="text-xs">{d.cart?.length} {t('pos.cart_items')}</p>
                <p className="text-xs text-gray-500">{d.date}</p>
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" aria-label="Usar" onClick={() => useDraft(d)} className="flex h-7 w-7 items-center justify-center rounded-full bg-restro-gray hover:bg-restro-button-hover"><IconPencil size={14} stroke={iconStroke} /></button>
                <button type="button" aria-label="Borrar" onClick={() => deleteDraft(i)} className="flex h-7 w-7 items-center justify-center rounded-full bg-restro-gray text-red-500 hover:bg-restro-button-hover"><IconTrash size={14} stroke={iconStroke} /></button>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <DialogAddCustomer defaultValue={newCustomerName} onSuccess={(phone, name) => { pickCustomer({ value: phone, label: `${name} - (${phone})` }); }} />

      {/* Buscar cliente */}
      <Modal id="modal-search-customer" title={t('pos.search_customer')}
        headerExtra={<button type="button" onClick={() => pickCustomer(null)} aria-label="Cliente de paso" className="flex h-9 w-9 items-center justify-center rounded-full bg-restro-gray hover:bg-restro-button-hover"><IconRotate size={18} stroke={iconStroke} /></button>}>
        <div className="min-h-56">
          <AsyncCreatableSelect menuPlacement="auto" loadOptions={searchCustomersAsync} isClearable styles={selectStyles}
            noOptionsMessage={() => t('pos.type_to_find')} onChange={pickCustomer}
            onCreateOption={(v) => { setNewCustomerName(v); openModal('modal-add-customer'); }} />
        </div>
      </Modal>

      {/* Enviar a cocina */}
      <Modal id="modal-kitchen" title={t('pos.send_order_to_kitchen')}
        footer={<Btn primary disabled={busy} onClick={() => submitOrder(false)} className="w-full">{t('pos.send_to_kitchen')}</Btn>}>
        <SummaryRows summary={summary} currency={currency} />
      </Modal>

      {/* Cobrar */}
      <Modal id="modal-pay" title={t('pos.collect_payment_send_order_to_kitchen')}
        footer={<Btn primary disabled={busy} onClick={() => submitOrder(true)} className="w-full">{t('pos.collect_payment_send_to_kitchen')}</Btn>}>
        <SummaryRows summary={summary} currency={currency} />
        <SplitCalculator cart={cart} currency={currency} summary={summary} />
        <h4 className="mb-2 mt-5 text-sm font-semibold">{t('orders.select_payment_method')}</h4>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {data.paymentTypes.map((p) => (
            <button key={p.id} type="button" onClick={() => setPayment(String(p.id))}
              className={cx('flex flex-col items-center justify-center gap-1 rounded-2xl border px-3 py-3 text-xs transition', String(payment) === String(p.id) ? 'border-restro-green font-bold text-restro-green' : 'border-restro-border-green')}>
              {p.icon && <div>{PAYMENT_ICONS[p.icon]}</div>}
              <span>{p.title}</span>
            </button>
          ))}
        </div>
      </Modal>

      {/* Ticket enviado */}
      <Modal id="modal-print-token" title={t('pos.order_sent_to_kitchen')}
        footer={<div className="grid grid-cols-2 gap-2"><Btn onClick={() => closeModal('modal-print-token')}>{t('pos.close')}</Btn><Btn primary onClick={printToken}>{t('pos.print_token')}</Btn></div>}>
        <div className="flex flex-col items-center py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-restro-green text-white"><IconCheck stroke={iconStroke} size={30} /></span>
            <p className="text-5xl font-bold">#{lastOrder.tokenNo}</p>
          </div>
          <p className="mt-4 text-sm text-gray-500">{t('pos.order_id')}: {lastOrder.orderId}</p>
        </div>
      </Modal>

      {/* Pedidos QR */}
      <Modal id="modal-qrorders" title={t('pos.qr_orders')}
        headerExtra={<button type="button" onClick={clearQr} aria-label="Cancelar todos" className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red-500 hover:bg-red-100 dark:bg-red-500 dark:text-white"><IconClearAll stroke={iconStroke} /></button>}>
        {qr.orders.length === 0 && <p className="py-8 text-center text-sm text-gray-500">No hay pedidos QR pendientes.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {qr.orders.map((o) => (
            <div key={o.id} className="flex items-center gap-2 rounded-2xl border border-restro-border-green p-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-restro-gray text-gray-500"><IconClipboardList stroke={iconStroke} /></div>
              <div className="min-w-0 flex-1 text-xs">
                <p className="flex items-center gap-1 text-gray-500"><IconArmchair2 stroke={iconStroke} size={14} />{o.table_title || 'N/A'}</p>
                <p className="flex items-center gap-1"><IconUser stroke={iconStroke} size={14} />{o.customer_type === 'WALKIN' ? 'WALKIN' : o.customer_name}</p>
                <p>{o.items?.length} {t('pos.cart_items')}</p>
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" aria-label="Abrir" onClick={() => selectQr(o)} className="flex h-7 w-7 items-center justify-center rounded-full bg-restro-gray hover:bg-restro-button-hover"><IconPencil size={14} stroke={iconStroke} /></button>
                <button type="button" aria-label="Cancelar" onClick={() => cancelQr(o.id)} className="flex h-7 w-7 items-center justify-center rounded-full bg-restro-gray text-red-500 hover:bg-restro-button-hover"><IconTrash size={14} stroke={iconStroke} /></button>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </Page>
  );
}