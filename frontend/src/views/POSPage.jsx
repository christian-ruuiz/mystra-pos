import React, { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next';
import Page from "../components/Page";
import { IconPlus, IconNotes, IconArmchair, IconScreenShare, IconSearch, IconDeviceFloppy, IconChefHat, IconCash, IconMinus, IconNote, IconTrash, IconFilter, IconPhoto, IconFilterFilled, IconClipboardList, IconX, IconClearAll, IconPencil, IconCheck, IconCarrot, IconRotate, IconQrcode, IconArmchair2, IconUser, IconCategory, IconGridDots, IconLayoutGrid, IconListDetails, IconListTree, IconMenu4, IconLayoutGridFilled, IconMenu2, IconLayoutList, IconLayout2, IconLayout2Filled, IconAlertTriangleFilled } from "@tabler/icons-react";
import { VITE_BACKEND_SOCKET_IO, iconStroke } from "../config/config";
import { cancelAllQROrders, cancelQROrder, createOrder, createOrderAndInvoice, getDrafts, getQROrders, getQROrdersCount, initPOS, setDrafts } from "../controllers/pos.controller";
import { CURRENCIES } from '../config/currencies.config';
import { PAYMENT_ICONS } from "../config/payment_icons";
import { toast } from "react-hot-toast";
import { searchCustomer } from '../controllers/customers.controller';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { setDetailsForReceiptPrint } from '../helpers/ReceiptHelper';
import { SocketContext } from "../contexts/SocketContext";
import { initSocket } from '../utils/socket';
import { getImageURL } from '../helpers/ImageHelper';
import { getUserDetailsInLocalStorage } from '../helpers/UserDetails';
import AsyncCreatableSelect from 'react-select/async-creatable';
import DialogAddCustomer from '../components/DialogAddCustomer';
import POSMenuItemDetailedView from '../components/POSMenuItemDetailedView';
import POSMenuItemCompactView from '../components/POSMenuItemCompactView';
import { clsx } from "clsx";
import { useTheme } from '../contexts/ThemeContext';

export default function POSPage() {
  const { t } = useTranslation();
  const user = getUserDetailsInLocalStorage();
  const { socket, isSocketConnected } = useContext(SocketContext);
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const diningOptionRef = useRef();
  const tableRef = useRef();

  // Calculadora local de división de cuenta (no modifica el flujo de cobro del backend).
  const [showSplitCalculator, setShowSplitCalculator] = useState(false);
  const [splitPeople, setSplitPeople] = useState(2);
  const [splitMode, setSplitMode] = useState('equal');
  const [splitProductAssignments, setSplitProductAssignments] = useState({});

  // dialog: notes ref
  const dialogNotesIndexRef = useRef();
  const dialogNotesTextRef = useRef();
  // dialog: notes ref

  // dialog: category filter
  const categoryFilterDropdownRef = useRef(null);
  // dialog: category filter

  // dialog: category filter
  const draftTitleRef = useRef(null);
  // dialog: category filter

  // dialog: search customer
  const searchCustomerRef = useRef(null);
  // dialog: search customer

  const tapSound = new Audio("/tap.mp3");

  const [state, setState] = useState({
    view:"detailed",
    categories: [],
    menuItems: [],
    paymentTypes: [],
    printSettings: null,
    storeSettings: null,
    storeTables: [],
    serviceCharge:null,
    currency: "",
    isLoading: true,

    cartItems: [],
    customerType: "WALKIN",
    customer: null,
    addCustomerDefaultValue: null,

    searchQuery: "",
    selectedCategory: "all",
    selectedDiningOption: "",
    selectedTableId: "",
    mobileCartOpen: false,

    selectedItemId: null,

    drafts: [],

    itemsTotal: 0,
    taxTotal: 0,
    serviceChargeTotal:0,
    payableTotal: 0,

    orderId: null,
    tokenNo: null,

    qrOrdersCount: 0,
    qrOrders: [],
    selectedQrOrderItem: null,

    selectedPaymentType: null,
  });

  useEffect(()=>{
    _initPOS();
    _initSocket();
  },[]);

  // Permite abrir una mesa directamente desde el plano sin cambiar el flujo normal del POS.
  useEffect(() => {
    const tableIdFromFloorPlan = location.state?.selectedTableId;
    if (!tableIdFromFloorPlan) return;
    setState((prev) => ({
      ...prev,
      selectedDiningOption: location.state?.selectedDiningOption || 'dinein',
      selectedTableId: String(tableIdFromFloorPlan),
    }));
    navigate(location.pathname, { replace: true, state: null });
  }, [location.key]);

  const { categories, menuItems, paymentTypes, printSettings, storeSettings, storeTables, currency, cartItems, searchQuery, selectedCategory, selectedItemId, drafts, customer, customerType, isLoading, mobileCartOpen, selectedDiningOption, selectedTableId } = state;



  const sendNewOrderEvent = (tokenNo, orderId) => {
    if (isSocketConnected) {
      socket.emit('new_order_backend', {tokenNo, orderId}, user.tenant_id);
    } else {
      // Handle disconnected state (optional)
      initSocket();
      socket.emit('new_order_backend', {tokenNo, orderId}, user.tenant_id);
    }
  }

  const playTapSound = () => {
    tapSound.play();
  }

  async function _initPOS() {
    try {
      const res = await initPOS();
      let totalQROrders = 0;

      if(res.status == 200) {
        const data = res.data;

        const currency = CURRENCIES.find((c)=>c.cc==data?.storeSettings?.currency);

        try {
          totalQROrders = await _getQROrdersCount();
        } catch (error) {
          console.log(error);
        }

        const savedView = sessionStorage.getItem('view') || 'detailed';

        setState((prev) => ({
          ...prev,
          view:savedView,
          categories: data.categories,
          menuItems: data.menuItems,
          paymentTypes: data.paymentTypes,
          printSettings: data.printSettings,
          storeSettings: data.storeSettings,
          storeTables: data.storeTables,
          serviceCharge:data.serviceCharge,
          currency: currency?.symbol || "",
          qrOrdersCount: totalQROrders || 0,
          isLoading: false,
        }));
      }
    } catch (error) {
      console.error(error);
    }
  }

  const _getQROrdersCount = async () => {
    try {
      const res = await getQROrdersCount();
      if(res.status == 200) {
        const data = res.data;

        return data?.totalQROrders || 0;
      }
    } catch (error) {
      console.error(error);
      throw error;
    }
  }
  const _initSocket = () => {
    if(isSocketConnected) {
      socket.emit("authenticate", user.tenant_id);
      socket.on('new_qrorder', async (payload)=>{
        try {
          const totalQROrders = await _getQROrdersCount();

          setState((prevState)=>({
            ...prevState,
            qrOrdersCount: totalQROrders || 0
          }))
        } catch (error) {
          console.log(error);
        }
      })
    } else {
      initSocket();
      socket.emit("authenticate", user.tenant_id);
      socket.on('new_qrorder', async (payload)=>{
        try {
          const totalQROrders = await _getQROrdersCount();

          setState((prevState)=>({
            ...prevState,
            qrOrdersCount: totalQROrders || 0
          }))
        } catch (error) {
          console.log(error);
        }
      })
    }
  }

  if(isLoading) {
    return <Page className='px-4 py-3 flex flex-col min-h-0'>
      <div className='mt-4 h-[calc(100vh-136px)] flex gap-4 skeleton'>
        <div className='border border-restro-border-green-light rounded-2xl h-full w-[70%] overflow-y-auto'></div>
        <div className='border border-restro-border-green-light rounded-2xl h-full w-[30%] relative flex flex-col'></div>
      </div>
    </Page>
  }


  // cart
  function canPrepareMenuItem(menuItem, quantity = 1, selectedVariantId = null, selectedAddonIds = [], removedIngredientIds = []) {
    const usageMap = {};
    const removedIds = new Set((removedIngredientIds || []).map(String));

    (Array.isArray(menuItem?.recipeItems) ? menuItem.recipeItems : []).forEach((recipe) => {
      if (removedIds.has(String(recipe.inventory_item_id))) return;
      const appliesToBase = recipe.variant_id === 0 && recipe.addon_id === 0;
      const appliesToVariant = recipe.variant_id > 0 && recipe.variant_id == selectedVariantId;
      const appliesToAddon = recipe.addon_id > 0 && selectedAddonIds.includes(recipe.addon_id.toString());

      if (appliesToBase || appliesToVariant || appliesToAddon) {
        const invId = recipe.inventory_item_id;
        const requiredQty = parseFloat(recipe.recipe_quantity) * quantity;

        if (!usageMap[invId]) {
          usageMap[invId] = {
            ingredient_title: recipe.ingredient_title,
            total_required: 0,
            current_quantity: parseFloat(recipe.current_quantity || 0),
          };
        }

        usageMap[invId].total_required += requiredQty;
      }
    });

    for (const invId in usageMap) {
      const { ingredient_title, total_required, current_quantity } = usageMap[invId];
      if (current_quantity < total_required) {
        console.warn(
          `Cannot prepare '${menuItem.title}' - Ingredient '${ingredient_title}' is insufficient`
        );
        return false;
      }
    }

    return true;
  }

  function addItemToCart(item) {
    const modifiedItem = {
      ...item,
      quantity: 1,
      notes: null
    };

    const itemAddonIds = (item.addons_ids || []).map(String).sort();
    const existingIndex = cartItems.findIndex((cartItem) => {
      const cartAddonIds = (cartItem.addons_ids || []).map(String).sort();
      const sameAddons = cartAddonIds.length === itemAddonIds.length && cartAddonIds.every((id, index) => id === itemAddonIds[index]);
      const sameVariant = String(cartItem.variant_id || '') === String(item.variant_id || '');
      const cartRemoved = (cartItem.removed_ingredients_ids || []).map(String).sort();
      const itemRemoved = (item.removed_ingredients_ids || []).map(String).sort();
      const sameRemoved = cartRemoved.length === itemRemoved.length && cartRemoved.every((id, index) => id === itemRemoved[index]);
      return cartItem.id === item.id && sameVariant && sameAddons && sameRemoved && !cartItem.notes;
    });

    const nextQuantity = existingIndex >= 0 ? Number(cartItems[existingIndex].quantity || 0) + 1 : 1;
    if (!canPrepareMenuItem(item, nextQuantity, item.variant_id || null, itemAddonIds, item.removed_ingredients_ids || [])) {
      toast.error(t('inventory.insufficient_stock_message_pos'));
      return;
    }

    if (existingIndex >= 0) {
      const updatedCart = [...cartItems];
      updatedCart[existingIndex] = { ...updatedCart[existingIndex], quantity: nextQuantity };
      setState((prev) => ({ ...prev, cartItems: updatedCart }));
    } else {
      setState((prev) => ({ ...prev, cartItems: [...prev.cartItems, modifiedItem] }));
    }
    playTapSound();
  }

  function removeItemFromCart(index) {
    setState((prev) => ({
      ...prev,
      cartItems: prev.cartItems.filter((_, itemIndex) => itemIndex !== index),
    }));
    playTapSound();
  }

  function addCartItemQuantity(index, currentQuantity) {
    const currentItem = cartItems[index];
    if (!currentItem) return;
    const newQuantity = Number(currentQuantity || 0) + 1;

    if (!canPrepareMenuItem(currentItem, newQuantity, currentItem.variant_id, currentItem.addons_ids, currentItem.removed_ingredients_ids || [])) {
      toast.error(t('inventory.insufficient_stock_message_pos'));
      return;
    }

    setState((prev) => ({
      ...prev,
      cartItems: prev.cartItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, quantity: newQuantity } : item
      ),
    }));
    playTapSound();
  }

  function minusCartItemQuantity(index, currentQuantity) {
    const newQuantity = Number(currentQuantity || 0) - 1;
    setState((prev) => ({
      ...prev,
      cartItems: newQuantity <= 0
        ? prev.cartItems.filter((_, itemIndex) => itemIndex !== index)
        : prev.cartItems.map((item, itemIndex) =>
            itemIndex === index ? { ...item, quantity: newQuantity } : item
          ),
    }));
    playTapSound();
  }
  // cart

  // order notes
  const btnOpenNotesModal = (index, notes) => {
    dialogNotesIndexRef.current.value = index;
    dialogNotesTextRef.current.value = notes;
    document.getElementById('modal-notes').showModal()
  }
  const btnAddNotes = () => {
    const index = Number(dialogNotesIndexRef.current.value);
    const notes = dialogNotesTextRef.current.value || null;

    setState((prev) => ({
      ...prev,
      cartItems: prev.cartItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, notes } : item
      ),
    }));
  };
  // order notes

  // category filter modal
  const btnOpenCategoryFilterModal = () => {
    categoryFilterDropdownRef.current.value = selectedCategory;
    document.getElementById('modal-categories').showModal()
  }
  const btnApplyCategoryFilter = () => {
    const selectedCategoryFromDropdown = categoryFilterDropdownRef.current.value || "";
    setState({
      ...state,
      selectedCategory: selectedCategoryFromDropdown
    })
  }
  const btnClearSelectedCategory = () => {
    setState({
      ...state,
      selectedCategory: "all"
    })
  };
  // category filter modal

  // variant, addon modal

  const resetVariantsAndAddons = () => {
    const itemVariants = document.getElementsByName("variants");
    itemVariants.forEach((item, index) => {
      item.checked = index === 0;
    });

    const itemAddons = document.getElementsByName("addons");
    itemAddons.forEach((item) => {
      item.checked = false;
    });
    document.getElementsByName("removed-ingredients").forEach((item) => {
      item.checked = false;
    });
  };

  const btnOpenVariantAndAddonModal = (menuItemId) => {

    resetVariantsAndAddons();

    setState({
      ...state,
      selectedItemId: menuItemId
    })
    document.getElementById('modal-variants-addons').showModal()
  }
  const btnAddMenuItemToCartWithVariantsAndAddon = () => {
    let price = 0;
    let selectedVariantId = null;
    const selectedAddonsId = [];

    const itemVariants = document.getElementsByName("variants");
    itemVariants.forEach((item)=>{
      if(item.checked) {
        selectedVariantId = item.value;
        return;
      }
    })

    const itemAddons = document.getElementsByName("addons");
    itemAddons.forEach((item)=>{
      if(item.checked) {
        selectedAddonsId.push(item.value);
      }
    });

    const removedIngredients = [];
    document.getElementsByName("removed-ingredients").forEach((input) => {
      if (input.checked) {
        removedIngredients.push({
          id: String(input.value),
          title: input.dataset.title || input.value
        });
      }
    });
    const removedIngredientIds = removedIngredients.map((ingredient) => ingredient.id);

    // get selected menu item
    const selectedItem = menuItems.find((item)=>item.id == selectedItemId);

    // Llaunes requiere exactamente una bebida seleccionada.
    if (Number(selectedItemId) === 169 && selectedAddonsId.length !== 1) {
      toast.error("Selecciona una bebida para continuar.");
      return;
    }

    const addons = selectedItem?.addons || [];
    const variants = selectedItem?.variants || [];

    let selectedVariant = null;
    if(selectedVariantId) {
      selectedVariant = variants.find((v)=>v.id == selectedVariantId);
      price = parseFloat(selectedVariant.price);
    } else {
      price = parseFloat(selectedVariant?.price ?? selectedItem.price)
    }

    let selectedAddons = [];
    if(selectedAddonsId.length > 0) {
      selectedAddons = selectedAddonsId.map((addonId)=>addons.find((addon)=>addon.id == addonId))
      selectedAddons.forEach((addon)=>{
        const addonPrice = parseFloat(addon.price);
        price = price + addonPrice
      });
    }

    const canPrepare = canPrepareMenuItem(selectedItem, 1/**quantity */, selectedVariantId, selectedAddonsId, removedIngredientIds);

    if (!canPrepare) {
      toast.error(t('inventory.insufficient_stock_message_pos'));
      return;
    }

    const itemCart = {
      ...selectedItem,
      price,
      variant_id: selectedVariantId,
      variant: selectedVariant,
      addons_ids: selectedAddonsId,
      addons: selectedAddons,
      removed_ingredients_ids: removedIngredientIds,
      removed_ingredients: removedIngredients
    };
    addItemToCart(itemCart)
  };
  // variant, addon modal

  // drafts
  const btnOpenSaveDraftModal = () => {
    if(cartItems.length == 0) {
      toast.error(t('pos.empty_cart'));
      return;
    }
    document.getElementById('modal-save-draft').showModal()
  }
  const btnAddtoDrafts = () => {
    const drafts = getDrafts();

    const nameRef = draftTitleRef.current.value || "";
    const date = new Date().toLocaleString();

    const draftItem = {
      nameRef: nameRef,
      date,
      cart: cartItems
    };

    drafts.push(draftItem);

    setDrafts(drafts);
    setState({
      ...state,
      cartItems: []
    })
  };

  const btnInitNewOrder = () => {
    if (diningOptionRef.current) diningOptionRef.current.value = "";
    if (tableRef.current) tableRef.current.value = "";
    setState({
      ...state,
      cartItems: [],
      customer: null,
      customerType: "WALKIN",
      selectedQrOrderItem: null,
      selectedDiningOption: "",
      selectedTableId: "",
      mobileCartOpen: false,
    })
    playTapSound();
  }

  const btnOpenDraftsModal = () => {
    const drafts = getDrafts();
    setState({
      ...state,
      drafts: [...drafts]
    });
    document.getElementById("modal-drafts").showModal();
  }

  const btnDeleteDraftItem = index => {
    const drafts = getDrafts();
    const newDrafts = drafts.filter((v,i)=>i!=index);

    setDrafts(newDrafts);

    setState({
      ...state,
      drafts: [...newDrafts]
    });
  };

  const btnClearDrafts = () => {
    setDrafts([]);
    setState({
      ...state,
      drafts: []
    });
  };
  const btnSelectDraftItemToCart = draftItem => {
    const {nameRef, date, cart} = draftItem;

    setState({
      ...state,
      cartItems: [...cart]
    });

    document.getElementById("modal-drafts").close();
  };
  // drafts

  // QR Menu Orders
  const btnShowQROrdersModal = async () => {
    try {
      const res = await getQROrders();
      if(res.status == 200) {
        const data = res.data;
        setState({
          ...state,
          qrOrders: [...data]
        })
        document.getElementById("modal-qrorders").showModal();
      }
    } catch (error) {
      console.log(error);
    }
  };

  const btnClearQROrders = async () => {
    const isConfirm = window.confirm(t('pos.delete_confirm'));
    if(!isConfirm) {
      return;
    }
    try {
      toast.loading(t('pos.please_wait'));
      const res = await cancelAllQROrders();
      if(res.status == 200) {
        toast.dismiss();
        toast.success(res.data.message);
        setState((prevState)=>({
          ...prevState, qrOrders: [], qrOrdersCount: 0,
        }))
        playTapSound();
      }
    } catch (error) {
      const message = error?.response?.data?.message || t('pos.getting_issues');
      console.log(error);
      toast.dismiss();
      toast.error(message);
    }
  }
  const btnCancelQROrder = async (orderId) => {
    const isConfirm = window.confirm(t('pos.delete_confirm'));
    if(!isConfirm) {
      return;
    }
    try {
      toast.loading(t('pos.please_wait'));
      const res = await cancelQROrder(orderId);
      if(res.status == 200) {
        toast.dismiss();
        toast.success(res.data.message);

        const newQROrders = state.qrOrders.filter((item)=>item.id != orderId);
        const newQROrderItem = state.qrOrdersCount - 1;

        setState((prevState)=>({
          ...prevState, qrOrders: [...newQROrders], qrOrdersCount: newQROrderItem,
        }))
      }
    } catch (error) {
      const message = error?.response?.data?.message || t('pos.getting_issues');
      console.log(error);
      toast.dismiss();
      toast.error(message);
    }
  }
  const btnSelectQROrder = (qrOrder) => {
    console.log(qrOrder);


    // const itemCart = {...selectedItem, price: price, variant_id: selectedVariantId, variant: selectedVariant, addons_ids: selectedAddonsId, addons: selectedAddons}

    const modifiedCart = qrOrder.items.map((item)=>{
      const id = item.item_id;

      let selectedVariant = {
        id: item.variant_id,
        item_id: id,
        price: item.variant_price,
        title: item.variant_title,
      }

      return {
        ...item,
        id: id,
        title: item.item_title,
        addons_ids: item?.addons?.map((i)=>i.id),
        variant: selectedVariant || null,
        variant_id: item.variant_id || null,
      }
    })

    setState({
      ...state,
      cartItems: modifiedCart,
      selectedQrOrderItem: qrOrder.id,
      selectedDiningOption: qrOrder.delivery_type || "",
      selectedTableId: qrOrder.table_id ? String(qrOrder.table_id) : "",
      customerType: qrOrder.customer_type,
      customer: {phone: qrOrder.customer_id, name: qrOrder.customer_name},
      mobileCartOpen: true,
    })
    playTapSound();

    document.getElementById('modal-qrorders').close();
  };
  // QR MEnu Orders

  // search customer modal
  const btnOpenSearchCustomerModal = () => {
    document.getElementById("modal-search-customer").showModal();
  };
  const btnClearSearchCustomer = () => {
    setState({
      ...state,
      customerType: "WALKIN",
      customer: null
    })
  }
  const btnSearchCustomer = async () => {
    const phone = searchCustomerRef.current.value;

    if(!phone) {
      toast.error(t('pos.please_provide_phone'));
      return;
    }

    try {
      toast.loading(t('pos.please_wait'));
      const resp = await searchCustomer(phone);
      toast.dismiss();
      if(resp.status == 200) {
        setState({
          ...state,
          customer: resp.data,
          customerType: "CUSTOMER"
        })
        document.getElementById("modal-search-customer").close()
      }

    } catch (error) {
      console.log(error);
      const message = error.response.data.message || t('pos.error_getting_details');
      toast.dismiss();
      toast.error(message);
    }
  }
  // search customer modal


  // send to kitchen modal
  const calculateOrderSummary = () => {
    let itemsTotal = 0; // without tax - net amount
    let taxTotal = 0;
    let serviceChargeTotal = 0;
    let payableTotal = 0;

    cartItems.forEach((item)=>{
      const taxId = item.tax_id;
      const taxTitle = item.tax_title;
      const taxRate = Number(item.tax_rate);
      const taxType = item.tax_type; // inclusive or exclusive or NULL

      const itemPrice = Number(item.price) * Number(item.quantity);

      if (taxType == "exclusive") {
        const tax = (itemPrice * taxRate) / 100;
        const priceWithTax = itemPrice + tax;

        taxTotal += tax;
        itemsTotal += itemPrice;
        payableTotal += priceWithTax;
      } else if (taxType == "inclusive") {
        const tax = itemPrice - (itemPrice * (100 / (100 + taxRate)));
        const priceWithoutTax = itemPrice - tax;

        taxTotal += tax;
        itemsTotal += priceWithoutTax;
        payableTotal += itemPrice;
      } else {
        itemsTotal += itemPrice;
        payableTotal += itemPrice;
      }
    });

    // Calculate Total Service charge % from items total
    if (state.serviceCharge) {
      let serviceCharge = (Number(itemsTotal) * Number(state.serviceCharge)) / 100;
      serviceChargeTotal += serviceCharge;
      payableTotal += serviceCharge;
    }

    return {
      itemsTotal, taxTotal, serviceChargeTotal, payableTotal
    }
  };
  const getOrderContext = () => {
    const deliveryType = selectedDiningOption || diningOptionRef.current?.value || "";
    const tableId = selectedTableId || tableRef.current?.value || "";

    if (!deliveryType) {
      toast.error(t('pos.select_dining_option'));
      return null;
    }

    if (deliveryType === 'dinein' && !tableId) {
      toast.error(t('pos.select_table'));
      return null;
    }

    return { deliveryType, tableId: tableId || null };
  };

  const btnShowPayAndSendToKitchenModal = () => {
    // calculate the item - total, tax, incl. tax, excl. tax, tax total, payable total

    if(cartItems?.length == 0) {
      toast.error(t('pos.empty_cart'));
      return;
    }

    if (!getOrderContext()) return;

    const { itemsTotal, taxTotal, serviceChargeTotal, payableTotal } = calculateOrderSummary();

    setState({
      ...state,
      itemsTotal,
      taxTotal,
      serviceChargeTotal,
      payableTotal
    });
    document.getElementById('modal-pay-and-send-kitchen-summary').showModal();
  }
  const btnPayAndSendToKitchen = async () => {
    if(!state.selectedPaymentType) {
      return toast.error(t('orders.select_payment_method'));
    }
    const orderContext = getOrderContext();
    if (!orderContext) return;
    try {
      const { deliveryType, tableId } = orderContext;
      const customerType = state.customerType;
      const customer = state.customer;

      toast.loading(t('pos.please_wait'));
      const res = await createOrderAndInvoice(cartItems, deliveryType, customerType, customer, tableId, state.itemsTotal, state.taxTotal, state.serviceChargeTotal , state.payableTotal, state.selectedQrOrderItem, state.selectedPaymentType);
      toast.dismiss();
      if(res.status == 200) {
        const data = res.data;
        toast.success(res.data.message);
        document.getElementById("modal-pay-and-send-kitchen-summary").close();

        const page_format = printSettings?.page_format || null;
        const is_enable_print = printSettings?.is_enable_print || 0;

        const paymentType = paymentTypes.find((v)=>v.id == state.selectedPaymentType);
        let paymentMethodText;
        if(paymentType) {
          paymentMethodText = paymentType.title;
        }

        setDetailsForReceiptPrint({
          cartItems, deliveryType, customerType, customer, tableId, currency, storeSettings, printSettings,
          itemsTotal: state.itemsTotal,
          taxTotal: state.taxTotal,
          serviceChargeTotal:state.serviceChargeTotal,
          payableTotal: state.payableTotal,
          tokenNo: data.tokenNo,
          orderId: data.orderId,
          paymentMethod: paymentMethodText
        });

        sendNewOrderEvent(data.tokenNo, data.orderId);

        let newQROrderItemCount = state.qrOrdersCount;
        let newQROrders = [];
        if(state.selectedQrOrderItem) {
          newQROrderItemCount -= 1;
          newQROrders = state?.qrOrders?.filter((item)=>item.id != state.selectedQrOrderItem);
        }

        setState((prev) => ({
          ...prev,
          cartItems: [],
          mobileCartOpen: false,
          selectedDiningOption: "",
          selectedTableId: "",
          tokenNo: data.tokenNo,
          orderId: data.orderId,
          selectedQrOrderItem: null,
          qrOrders: newQROrders,
          qrOrdersCount: newQROrderItemCount,
          selectedPaymentType: null,
        }))
        setShowSplitCalculator(false);
        setSplitPeople(2);
        setSplitMode('equal');
        setSplitProductAssignments({});

        _initPOS()

        if(is_enable_print) {
          setTimeout(()=>{
            const receiptWindow = window.open("/print-receipt", "_blank", "toolbar=yes,scrollbars=yes,resizable=yes,top=500,left=500,width=400,height=400");
            receiptWindow.onload = (e) => {
              setTimeout(()=>{
                receiptWindow.print();
              },800)
            }
          }, 100)
          return;
        }

        // show print token dialog
        document.getElementById("modal-print-token").showModal();
      }
    } catch (error) {
      const message = error?.response?.data?.message || t('pos.something_went_wrong');
      console.error(error);

      toast.dismiss();
      toast.error(message);
    }
  };

  const btnShowSendToKitchenModal = () => {
    // calculate the item - total, tax, incl. tax, excl. tax, tax total, payable total

    if(cartItems?.length == 0) {
      toast.error(t('pos.empty_cart'));
      return;
    }

    if (!getOrderContext()) return;

    const { itemsTotal, taxTotal, serviceChargeTotal, payableTotal } = calculateOrderSummary();

    setState({
      ...state,
      itemsTotal,
      taxTotal,
      serviceChargeTotal,
      payableTotal
    });
    document.getElementById('modal-send-kitchen-summary').showModal();
  }

  const btnSendToKitchen = async () => {
    const orderContext = getOrderContext();
    if (!orderContext) return;
    try {
      const { deliveryType, tableId } = orderContext;
      const customerType = state.customerType;
      const customer = state.customer;

      toast.loading(t('pos.please_wait'));
      const res = await createOrder(cartItems, deliveryType, customerType, customer, tableId, state.selectedQrOrderItem);
      toast.dismiss();
      if(res.status == 200) {
        const data = res.data;
        toast.success(res.data.message);
        document.getElementById("modal-send-kitchen-summary").close();

        const page_format = printSettings?.page_format || null;
        const is_enable_print = printSettings?.is_enable_print || 0;

        setDetailsForReceiptPrint({
          cartItems, deliveryType, customerType, customer, tableId, currency, storeSettings, printSettings,
          itemsTotal: state.itemsTotal,
          taxTotal: state.taxTotal,
          serviceChargeTotal:state.serviceChargeTotal,
          payableTotal: state.payableTotal,
          tokenNo: data.tokenNo,
          orderId: data.orderId
        });

        sendNewOrderEvent(data.tokenNo, data.orderId);

        let newQROrderItemCount = state.qrOrdersCount;
        let newQROrders = [];
        if(state.selectedQrOrderItem) {
          newQROrderItemCount -= 1;
          newQROrders = state?.qrOrders?.filter((item)=>item.id != state.selectedQrOrderItem);
        }

        setState((prev) => ({
          ...prev,
          cartItems: [],
          mobileCartOpen: false,
          selectedDiningOption: "",
          selectedTableId: "",
          tokenNo: data.tokenNo,
          orderId: data.orderId,
          selectedQrOrderItem: null,
          qrOrders: newQROrders,
          qrOrdersCount: newQROrderItemCount
        }))

        _initPOS()

        if(is_enable_print) {
          setTimeout(()=>{
            const receiptWindow = window.open("/print-receipt", "_blank", "toolbar=yes,scrollbars=yes,resizable=yes,top=500,left=500,width=400,height=400");
            receiptWindow.onload = (e) => {
              setTimeout(()=>{
                receiptWindow.print();
              },800)
            }
          }, 100)
          return;
        }

        // show print token dialog
        document.getElementById("modal-print-token").showModal();
      }
    } catch (error) {
      const message = error?.response?.data?.message || t('pos.something_went_wrong');
      console.error(error);

      toast.dismiss();
      toast.error(message);
    }
  };
  const btnPrintTokenOnly = () => {
    const tokenWindow = window.open("/print-token", "_blank", "toolbar=yes,scrollbars=yes,resizable=yes,top=500,left=500,width=400,height=400");
    tokenWindow.onload = (e) => {
      setTimeout(()=>{
        tokenWindow.print();
      }, 400)
    }
    return;
  };
  // send to kitchen modal


  const setCustomer = (customer) => {

    if(customer) {
      setState({
        ...state,
        customer: {phone: customer.value, name:customer.label},
        customerType: "CUSTOMER"
      })
      document.getElementById("modal-search-customer").close()
    } else {
      btnClearSearchCustomer();
    }
  }

  const searchCustomersAsync = async (inputValue) => {
    try {
      if(inputValue) {
        const resp = await searchCustomer(inputValue);
        if(resp.status == 200) {
          return resp.data.map((data)=>( {label: `${data.name} - (${data.phone})`, value: data.phone} ));
        }
      }
    } catch (error) {
      console.log(error);
    }
  }
  // search customer modal

  // Reparte el total final en céntimos para evitar diferencias por redondeo.
  // El primer comensal recibe los céntimos sobrantes cuando la división no es exacta.
  const getSplitAmounts = () => {
    const people = Math.min(20, Math.max(2, Number(splitPeople) || 2));
    const totalCents = Math.max(0, Math.round(Number(state.payableTotal || 0) * 100));
    const baseCents = Math.floor(totalCents / people);
    const remainder = totalCents % people;

    return Array.from({ length: people }, (_, index) =>
      (baseCents + (index < remainder ? 1 : 0)) / 100
    );
  };

  const splitAmounts = getSplitAmounts();

  // Cada unidad de una línea se asigna a una persona. Al completar la línea,
  // el nombre del producto aparece tachado para dar feedback visual.
  const getProductAllocation = (itemIndex) => {
    const item = cartItems[itemIndex];
    const quantity = Math.max(0, Math.floor(Number(item?.quantity || 0)));
    const saved = splitProductAssignments[itemIndex] || [];
    const allocations = Array.from({ length: splitPeople }, (_, personIndex) =>
      Math.max(0, Math.floor(Number(saved[personIndex] || 0)))
    );
    let assigned = allocations.reduce((sum, value) => sum + value, 0);
    for (let i = allocations.length - 1; assigned > quantity && i >= 0; i--) {
      const reduction = Math.min(allocations[i], assigned - quantity);
      allocations[i] -= reduction;
      assigned -= reduction;
    }
    return { allocations, assigned, remaining: Math.max(0, quantity - assigned) };
  };

  const changeProductAllocation = (itemIndex, personIndex, delta) => {
    const current = getProductAllocation(itemIndex);
    const next = [...current.allocations];
    if (delta > 0 && current.remaining < delta) return;
    if (next[personIndex] + delta < 0) return;
    next[personIndex] += delta;
    setSplitProductAssignments((previous) => ({ ...previous, [itemIndex]: next }));
  };

  const getProductSplitAmounts = () => {
    const totals = Array.from({ length: splitPeople }, () => 0);
    cartItems.forEach((item, itemIndex) => {
      const { allocations } = getProductAllocation(itemIndex);
      const unitPrice = Number(item.price || 0);
      const taxRate = Number(item.tax_rate || 0);
      allocations.forEach((quantity, personIndex) => {
        if (!quantity) return;
        const lineAmount = unitPrice * quantity;
        if (item.tax_type === 'inclusive') totals[personIndex] += lineAmount;
        else if (item.tax_type === 'exclusive') totals[personIndex] += lineAmount * (1 + taxRate / 100);
        else totals[personIndex] += lineAmount;
      });
    });

    // El servicio se distribuye según el subtotal neto de los productos asignados.
    const netByPerson = Array.from({ length: splitPeople }, () => 0);
    cartItems.forEach((item, itemIndex) => {
      const { allocations } = getProductAllocation(itemIndex);
      const unitPrice = Number(item.price || 0);
      const taxRate = Number(item.tax_rate || 0);
      allocations.forEach((quantity, personIndex) => {
        if (!quantity) return;
        const lineAmount = unitPrice * quantity;
        netByPerson[personIndex] += item.tax_type === 'inclusive'
          ? lineAmount / (1 + taxRate / 100)
          : lineAmount;
      });
    });
    const cartNetTotal = Number(state.itemsTotal || 0);
    if (cartNetTotal > 0 && Number(state.serviceChargeTotal || 0) > 0) {
      netByPerson.forEach((net, personIndex) => {
        totals[personIndex] += (net / cartNetTotal) * Number(state.serviceChargeTotal || 0);
      });
    }

    const cents = totals.map((value) => Math.round(value * 100));
    const targetCents = Math.round(Number(state.payableTotal || 0) * 100);
    // Solo se ajusta al total real cuando todos los productos están asignados.
    const complete = cartItems.length > 0 && cartItems.every((_, index) => getProductAllocation(index).remaining === 0);
    if (complete && cents.length) {
      cents[cents.length - 1] += targetCents - cents.reduce((sum, value) => sum + value, 0);
    }
    return cents.map((value) => value / 100);
  };

  const productSplitAmounts = getProductSplitAmounts();
  const allProductsAssigned = cartItems.length > 0 && cartItems.every((_, index) => getProductAllocation(index).remaining === 0);

  return (
    <Page className="flex min-h-0 min-w-0 flex-col overflow-x-hidden px-3 py-3 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:h-[calc(100dvh-136px)] md:flex-1 md:overflow-hidden md:pb-3 md:px-4">
      {/* Cabecera compacta */}
      <header className="mb-3 flex shrink-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold tracking-tight">{t('pos.title')}</h3>
          <p className="hidden text-xs text-gray-500 sm:block">Selecciona productos y prepara el pedido</p>
        </div>

        <nav className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={btnShowQROrdersModal}
            aria-label={t('pos.qr_menu_orders')}
            title={t('pos.qr_menu_orders')}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-restro-border-green bg-restro-gray transition hover:bg-restro-button-hover"
          >
            <IconQrcode size={19} stroke={iconStroke} />
            {state.qrOrdersCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {state.qrOrdersCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={btnOpenDraftsModal}
            aria-label={t('pos.drafts_list')}
            title={t('pos.drafts_list')}
            className="hidden h-10 w-10 items-center justify-center rounded-xl border border-restro-border-green bg-restro-gray transition hover:bg-restro-button-hover md:flex"
          >
            <IconNotes size={19} stroke={iconStroke} />
          </button>
          <Link
            to="/dashboard/orders"
            aria-label={t('pos.table_orders')}
            title={t('pos.table_orders')}
            className="hidden h-10 w-10 items-center justify-center rounded-xl border border-restro-border-green bg-restro-gray transition hover:bg-restro-button-hover md:flex"
          >
            <IconArmchair size={19} stroke={iconStroke} />
          </Link>
          <button
            type="button"
            onClick={btnInitNewOrder}
            aria-label={t('pos.new_order')}
            title={t('pos.new_order')}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-restro-green text-white transition hover:bg-restro-green-button-hover"
          >
            <IconPlus size={20} stroke={iconStroke} />
          </button>
        </nav>
      </header>

      <div className="relative mt-2 flex min-w-0 flex-col gap-3 md:mt-3 md:min-h-0 md:flex-1 md:flex-row md:gap-4">
        {/* Catálogo */}
        <section className={clsx(
          "flex w-full min-w-0 flex-col overflow-visible rounded-2xl border border-restro-border-green bg-background md:min-h-0 md:flex-1 md:overflow-hidden",
          mobileCartOpen ? "hidden md:flex" : "flex"
        )}>
          <div className="shrink-0 space-y-3 border-b border-restro-border-green px-3 py-3 sm:px-4">
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-restro-border-green bg-restro-gray px-3 focus-within:ring-2 focus-within:ring-restro-green/30">
              <IconSearch size={18} stroke={iconStroke} className="shrink-0 text-gray-500" />
              <input
                value={searchQuery}
                onChange={(e) => setState((prev) => ({ ...prev, searchQuery: e.target.value }))}
                type="search"
                placeholder={t('appbar.search_placeholder')}
                className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-gray-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, searchQuery: "" }))}
                  aria-label="Limpiar búsqueda"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <IconX size={16} />
                </button>
              )}
            </label>

            <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, selectedCategory: "all" }))}
                className={clsx(
                  "min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold transition",
                  selectedCategory === "all" ? "bg-restro-green text-white" : "bg-restro-gray text-restro-text hover:bg-restro-button-hover"
                )}
              >
                {t('pos.all')}
              </button>
              {categories.filter((category) => category.is_enabled).map((category) => (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => setState((prev) => ({ ...prev, selectedCategory: category.id }))}
                  className={clsx(
                    "min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold transition",
                    selectedCategory === category.id ? "bg-restro-green text-white" : "bg-restro-gray text-restro-text hover:bg-restro-button-hover"
                  )}
                >
                  {category.title}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0 px-2 py-2 sm:px-3 sm:py-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:overflow-x-hidden md:overscroll-contain md:[touch-action:pan-y] md:[-webkit-overflow-scrolling:touch]">
            {/* En móvil se fuerza la vista compacta: más productos visibles y menos scroll */}
            <div className="md:hidden">
              <POSMenuItemCompactView
                menuItems={menuItems}
                selectedCategory={selectedCategory}
                categories={categories}
                searchQuery={searchQuery}
                currency={currency}
                btnOpenVariantAndAddonModal={btnOpenVariantAndAddonModal}
                addItemToCart={addItemToCart}
              />
            </div>
            <div className="hidden md:block">
              {state.view === "detailed" ? (
                <POSMenuItemDetailedView
                  menuItems={menuItems}
                  selectedCategory={selectedCategory}
                  categories={categories}
                  searchQuery={searchQuery}
                  currency={currency}
                  btnOpenVariantAndAddonModal={btnOpenVariantAndAddonModal}
                  addItemToCart={addItemToCart}
                />
              ) : (
                <POSMenuItemCompactView
                  menuItems={menuItems}
                  selectedCategory={selectedCategory}
                  categories={categories}
                  searchQuery={searchQuery}
                  currency={currency}
                  btnOpenVariantAndAddonModal={btnOpenVariantAndAddonModal}
                  addItemToCart={addItemToCart}
                />
              )}
            </div>
          </div>

          <div className="hidden shrink-0 items-center justify-between border-t border-restro-border-green px-4 py-2 md:flex">
            <span className="text-xs text-gray-500">{t('pos.view')}</span>
            <button
              type="button"
              onClick={() => {
                const newView = state.view === "detailed" ? "compact" : "detailed";
                setState((prev) => ({ ...prev, view: newView }));
                sessionStorage.setItem("view", newView);
              }}
              className="flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium text-gray-500 transition hover:bg-restro-gray"
            >
              <IconLayout2 size={17} stroke={iconStroke} />
              {state.view === "detailed" ? "Vista compacta" : "Vista detallada"}
            </button>
          </div>
        </section>

        {/* Pedido: panel lateral en escritorio y pantalla completa en móvil */}
        <section className={clsx(
          "relative z-auto flex w-full min-w-0 flex-col overflow-visible rounded-2xl border border-restro-border-green bg-background md:z-auto md:min-h-0 md:w-[360px] md:shrink-0 md:overflow-hidden md:shadow-none xl:w-[390px]",
          mobileCartOpen ? "flex" : "hidden md:flex"
        )}>
          <div className="shrink-0 space-y-3 border-b border-restro-border-green px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, mobileCartOpen: false }))}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-restro-border-green bg-restro-gray text-restro-text md:hidden"
                  aria-label="Volver al menú"
                >
                  <IconX size={18} stroke={iconStroke} />
                </button>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold">{t('pos.cart')}</h3>
                  <p className="text-xs text-gray-500">
                    {cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} productos
                  </p>
                </div>
              </div>
              {cartItems.length > 0 && (
                <button
                  type="button"
                  onClick={btnInitNewOrder}
                  className="rounded-lg px-3 py-2 text-xs font-medium text-restro-red transition hover:bg-restro-red/10"
                >
                  {t('pos.new_order')}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={btnOpenSearchCustomerModal}
              className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-restro-border-green bg-restro-gray px-3 text-left text-sm transition hover:bg-restro-button-hover"
            >
              <IconUser size={17} stroke={iconStroke} className="shrink-0 text-gray-500" />
              <span className="min-w-0 flex-1 truncate">
                {customerType === "WALKIN" ? t('pos.walkin_customer') : (customer?.name || t('pos.search_customer'))}
              </span>
              <IconPencil size={15} stroke={iconStroke} className="shrink-0 text-gray-500" />
            </button>

            <div className="grid grid-cols-1 gap-2">
              <select
                ref={diningOptionRef}
                value={selectedDiningOption}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setState((prev) => ({
                    ...prev,
                    selectedDiningOption: nextValue,
                    selectedTableId: nextValue === "dinein" ? prev.selectedTableId : ""
                  }));
                }}
                className="min-h-11 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 text-sm outline-none focus:ring-2 focus:ring-restro-green/30"
              >
                <option value="">{t('pos.select_dining_option')}</option>
                <option value="dinein">{t('pos.dinein')}</option>
                <option value="takeaway">{t('pos.takeaway')}</option>
                <option value="delivery">{t('pos.delivery')}</option>
              </select>

              {selectedDiningOption === "dinein" && (
                <select
                  ref={tableRef}
                  value={selectedTableId}
                  onChange={(event) => setState((prev) => ({ ...prev, selectedTableId: event.target.value }))}
                  className="min-h-11 w-full rounded-xl border border-restro-border-green bg-restro-gray px-3 text-sm outline-none focus:ring-2 focus:ring-restro-green/30"
                >
                  <option value="">{t('pos.select_table')}</option>
                  {storeTables.map((table) => (
                    <option value={table.id} key={table.id}>
                      {table.table_title} · {table.floor}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="space-y-2 px-3 py-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain md:[touch-action:pan-y] md:[-webkit-overflow-scrolling:touch]">
            {cartItems.length === 0 ? (
              <div className="flex h-full min-h-48 flex-col items-center justify-center px-6 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-restro-gray text-gray-500">
                  <IconClipboardList size={26} stroke={1.5} />
                </div>
                <p className="text-sm font-semibold">{t('pos.empty_cart')}</p>
                <p className="mt-1 text-xs text-gray-500">Añade productos del menú para empezar</p>
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, mobileCartOpen: false }))}
                  className="mt-4 rounded-xl bg-restro-green px-4 py-2.5 text-sm font-semibold text-white md:hidden"
                >
                  Ver menú
                </button>
              </div>
            ) : cartItems.map((cartItem, index) => {
              const { quantity, notes, title, price, variant, addons } = cartItem;
              const itemTotal = Number(price || 0) * Number(quantity || 0);
              return (
                <article key={`${cartItem.id}-${index}`} className="rounded-xl border border-restro-border-green bg-restro-gray/40 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-snug">{title}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {variant?.title ? `${variant.title} · ` : ""}
                        {currency}{Number(price || 0).toFixed(2)} / ud.
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums">{currency}{itemTotal.toFixed(2)}</p>
                  </div>

                  {(addons?.length > 0 || cartItem.removed_ingredients?.length > 0 || notes) && (
                    <div className="mt-2 space-y-1 text-xs text-gray-500">
                      {addons?.length > 0 && <p>{addons.map((addon) => addon.title).join(" · ")}</p>}
                      {cartItem.removed_ingredients?.length > 0 && (
                        <p className="font-semibold text-red-400">
                          Sin: {cartItem.removed_ingredients.map((ingredient) => ingredient.title).join(" · ")}
                        </p>
                      )}
                      {notes && <p>{t('pos.notes')}: {notes}</p>}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center gap-1 rounded-xl border border-restro-border-green bg-background p-1">
                      <button
                        type="button"
                        onClick={() => minusCartItemQuantity(index, quantity)}
                        aria-label={`${t("pos.quantity")} -`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg transition hover:bg-restro-gray"
                      >
                        <IconMinus size={17} stroke={iconStroke} />
                      </button>
                      <span className="min-w-7 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => addCartItemQuantity(index, quantity)}
                        aria-label={`${t("pos.quantity")} +`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg transition hover:bg-restro-gray"
                      >
                        <IconPlus size={17} stroke={iconStroke} />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => btnOpenNotesModal(index, notes)}
                        aria-label={t('pos.add_notes')}
                        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs text-gray-500 transition hover:bg-restro-gray"
                      >
                        <IconNote size={16} stroke={iconStroke} />
                        {t('pos.add_notes')}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItemFromCart(index)}
                        aria-label={`${t('pos.delete')} ${title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-restro-red transition hover:bg-restro-red/10"
                      >
                        <IconTrash size={16} stroke={iconStroke} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <footer className="shrink-0 border-t border-restro-border-green bg-background px-3 pb-3 pt-3 sm:px-4 md:bg-background/95 md:backdrop-blur">
            <div className="mb-3 flex items-end justify-between">
              <span className="text-sm text-gray-500">{t('pos.payable_total')}</span>
              <span className="text-2xl font-bold tracking-tight tabular-nums">
                {currency}{calculateOrderSummary().payableTotal.toFixed(2)}
              </span>
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <button
                type="button"
                onClick={btnOpenSaveDraftModal}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-restro-border-green bg-restro-gray px-3 text-sm font-medium transition hover:bg-restro-button-hover"
              >
                <IconDeviceFloppy size={18} stroke={iconStroke} />
                <span className="hidden sm:inline">{t('pos.draft')}</span>
              </button>
              <button
                type="button"
                onClick={btnShowSendToKitchenModal}
                disabled={cartItems.length === 0}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-restro-border-green bg-restro-gray px-3 text-sm font-semibold transition hover:bg-restro-button-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                <IconChefHat size={18} stroke={iconStroke} />
                {t('pos.send_to_kitchen')}
              </button>
            </div>
            <button
              type="button"
              onClick={btnShowPayAndSendToKitchenModal}
              disabled={cartItems.length === 0}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-restro-green px-4 text-sm font-semibold text-white transition hover:bg-restro-green-button-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              <IconCash size={18} stroke={iconStroke} />
              {t('pos.create_receipt_pay')}
            </button>
          </footer>
        </section>
      </div>

      {/* Acceso fijo al pedido en móvil */}
      {cartItems.length > 0 && !mobileCartOpen && (
        <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 md:hidden">
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, mobileCartOpen: true }))}
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-restro-green px-4 py-3 text-white shadow-xl shadow-black/20 transition active:scale-[0.99]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <IconClipboardList size={19} />
              </span>
              <span className="min-w-0 text-left">
                <span className="block text-sm font-semibold">{t('pos.cart')}</span>
                <span className="block text-[11px] text-white/75">
                  {cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} productos
                </span>
              </span>
            </span>
            <span className="shrink-0 text-base font-bold tabular-nums">
              {currency}{calculateOrderSummary().payableTotal.toFixed(2)}
              <IconPlus className="ml-2 inline" size={17} />
            </span>
          </button>
        </div>
      )}

      {/* dialog: notes */}
      <dialog id="modal-notes" className="modal modal-bottom sm:modal-middle">
        <div className = "modal-box border border-restro-border-green dark:rounded-2xl">
          <div className='flex justify-between items-center'>
            <h3 className="font-bold text-lg">{t('pos.add_notes')}</h3>
            <button className = "text-restro-red p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover" onClick={() => document.getElementById('modal-notes').close()}><IconX size={18} stroke={iconStroke}/></button>
          </div>

          <div className="my-4">
            <input type="hidden" ref={dialogNotesIndexRef} />
            <label htmlFor="dialogNotesText" className="mb-1 block text-gray-500 text-sm">{t('pos.notes')} <span className="text-xs text-gray-500">({t('pos.100_max_characters')})</span></label>
            <input ref={dialogNotesTextRef} type="text" name="dialogNotesText" id='dialogNotesText' className='text-sm w-full rounded-lg px-4 py-2 border border-restro-border-green dark:bg-black focus:outline-restro-border-green' placeholder={t('pos.notes_placeholder')}/>
          </div>

          <div className="modal-action">
            <form method="dialog" className='w-full'>
              {/* if there is a button in form, it will close the modal */}
              <button onClick={()=>{btnAddNotes();}} className='rounded-xl transition active:scale-95 hover:shadow-lg w-full px-4 py-3 text-white border border-restro-border-green bg-restro-green hover:bg-restro-green-button-hover'>{t('pos.save')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: notes */}

      {/* dialog: category selection */}
      <dialog id="modal-categories" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box border border-restro-border-green dark:rounded-2xl'>
          <h3 className="font-bold text-lg">{t('pos.filters')}</h3>

          <div className="my-4">
            <label htmlFor="select_category" className='mb-1 text-sm w-full border rounded-lg px-2 py-2 block text-gray-500'>{t('pos.select_category')}</label>
            <select ref={categoryFilterDropdownRef} type="text" name="select_category" id='select_category' className='text-sm w-full rounded-lg px-4 py-2 border border-restro-border-green dark:bg-black focus:outline-restro-border-green' placeholder={t('pos.select_category')} >
              <option value="all">{t('pos.all')}</option>
              {
                categories.filter((category) => category.is_enabled).map((category, index)=><option value={category.id} key={index}>{category.title}</option>)
              }
            </select>
          </div>

          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button onClick={()=>{btnClearSelectedCategory()}} className="rounded-lg hover:bg-gray-200 transition active:scale-95 hover:shadow-lg px-4 py-3 bg-gray-200 text-gray-500">{t('pos.close')}</button>
              <button onClick={()=>{btnApplyCategoryFilter();}} className="rounded-lg hover:bg-green-800 transition active:scale-95 hover:shadow-lg px-4 py-3 bg-restro-green text-white ml-3">{t('pos.apply')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: category selection */}

      {/* dialog: variants & addons */}
      <dialog id="modal-variants-addons" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box border border-restro-border-green dark:rounded-2xl'>
          <div className='flex justify-between items-center'>
            <h3 className="font-bold text-lg">{t('pos.select_variant_addons')}</h3>
            <button className='text-red-500 p-2 rounded-full bg-restro-button-hover' onClick={() => document.getElementById('modal-variants-addons').close()}><IconX size={18} stroke={iconStroke}/></button>
          </div>
          <div className="my-6 flex flex-col sm:flex-row gap-4 sm:gap-2">
            <div className="flex-1 min-w-0">
              <h3>{t('pos.variants')}</h3>
              <div className="flex flex-col gap-2 mt-2">
              {
                menuItems.find((item)=>item.id==selectedItemId)?.variants?.map((variant, index)=>{
                  const {id, item_id, title, price} = variant;

                  const fullItem = state.menuItems.find(item => item.id == selectedItemId);

                  const variantRecipeItems = fullItem.recipeItems?.filter(
                    r => r.variant_id === id && r.addon_id === 0
                  );

                  const isLowStock = variantRecipeItems?.some(
                    (r) => parseFloat(r.current_quantity) <= parseFloat(r.min_quantity_threshold)
                  );

                  const quantitiesPossible = variantRecipeItems?.map(r => {
                    const currentQty = parseFloat(r.current_quantity || "0");
                    const requiredQty = parseFloat(r.recipe_quantity || "1");
                    return Math.floor(currentQty / requiredQty);
                  });

                  const minItemsCanBeMade = quantitiesPossible?.length > 0
                    ? Math.min(...quantitiesPossible)
                    : null;

                  return (
                  <label key={index} className='cursor-pointer label justify-start gap-2'>
                    <input type="radio" className='radio' name="variants" id="" value={id} defaultChecked={index==0} />
                    <div>
                    <span className="label-text">{title} - {currency}{price}</span>
                    {isLowStock && (
                        <div className="mt-1 bg-yellow-100 text-yellow-800 text-[10px] font-medium px-1 py-[1px] z-10 w-full flex flex-col items-center gap-[2px] rounded-md">
                          <div className="flex items-center gap-1">
                            <IconAlertTriangleFilled size={12} />
                            <span>{t('inventory.low_stock')} - {minItemsCanBeMade} {t('inventory.qty')}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </label>
                )})
              }
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h3>{t('pos.addons')}</h3>
              <div className="flex flex-col gap-2 mt-2">
              {
                state.menuItems.find((item)=>item.id==selectedItemId)?.addons?.map((addon, index)=>{
                  const {id, item_id, title, price} = addon;

                  const fullItem = menuItems.find(item => item.id == selectedItemId);

                  const addonRecipeItems = fullItem.recipeItems?.filter(
                    (r) => r.addon_id === id && r.variant_id === 0
                  );

                  const quantitiesPossible = addonRecipeItems?.map(r => {
                    const currentQty = parseFloat(r.current_quantity || "0");
                    const requiredQty = parseFloat(r.recipe_quantity || "1");
                    return Math.floor(currentQty / requiredQty);
                  });

                  const minItemsCanBeMade = quantitiesPossible?.length > 0
                    ? Math.min(...quantitiesPossible)
                    : null;

                  const isLowStock = addonRecipeItems?.some(
                    (r) => parseFloat(r.current_quantity) <= parseFloat(r.min_quantity_threshold)
                  );

                  return (
                  <label key={index} className='cursor-pointer label justify-start gap-2'>
                    <input type={Number(selectedItemId) === 169 ? "radio" : "checkbox"} name="addons" id="" className={Number(selectedItemId) === 169 ? "radio radio-sm" : "checkbox checkbox-sm"} value={id} />
                    <div>
                    <span className="label-text">{title} (+{currency}{price})</span>
                    {isLowStock && (
                      <div className="mt-1 bg-yellow-100 text-yellow-800 text-[10px] font-medium px-1 py-[1px] z-10 w-full flex flex-col items-center gap-[2px] rounded-md">
                        <div className="flex items-center gap-1">
                          <IconAlertTriangleFilled size={12} />
                          <span>{t('inventory.low_stock')} - {minItemsCanBeMade} {t('inventory.qty')}</span>
                        </div>
                      </div>
                    )}
                    </div>
                  </label>
                )})
              }
              </div>
            </div>
          </div>

          <div className="mt-2 border-t border-restro-border-green pt-4">
            <h3 className="font-semibold">Quitar ingredientes</h3>
            <p className="mt-1 text-xs text-gray-500">Marca los ingredientes que no debe llevar el producto.</p>
            <div className="mt-3 grid max-h-44 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {(() => {
                const fullItem = state.menuItems.find((item) => item.id == selectedItemId);
                const baseIngredients = Array.isArray(fullItem?.recipeItems)
                  ? fullItem.recipeItems.filter((recipe) =>
                      Number(recipe.variant_id) === 0 && Number(recipe.addon_id) === 0
                    )
                  : [];
                const uniqueIngredients = [...new Map(
                  baseIngredients.map((recipe) => [String(recipe.inventory_item_id), recipe])
                ).values()];

                return uniqueIngredients.length ? uniqueIngredients.map((ingredient) => (
                  <label key={ingredient.inventory_item_id} className="flex cursor-pointer items-center gap-2 rounded-xl border border-restro-border-green px-3 py-2">
                    <input
                      type="checkbox"
                      name="removed-ingredients"
                      className="checkbox checkbox-sm"
                      value={ingredient.inventory_item_id}
                      data-title={ingredient.ingredient_title}
                    />
                    <span className="text-sm">{ingredient.ingredient_title}</span>
                  </label>
                )) : (
                  <p className="text-xs text-gray-500">Este producto aún no tiene ingredientes configurados en su receta.</p>
                );
              })()}
            </div>
          </div>

          <div className="modal-action">
            <form method="dialog" className="w-full flex gap-2">
              {/* if there is a button in form, it will close the modal */}
              <button onClick={()=>{btnAddMenuItemToCartWithVariantsAndAddon()}} className='transition active:scale-95 hover:shadow-lg w-full px-4 py-3 text-white rounded-xl border border-restro-border-green bg-restro-green hover:bg-restro-green-button-hover'>{t('pos.add')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: variants & addons */}


      {/* dialog: save draft */}
      <dialog id="modal-save-draft" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box border border-restro-border-green dark:rounded-2xl'>
          <h3 className="font-bold text-lg">{t('pos.save_cart_items_to_drafts')}</h3>

          <div className="my-4">
            <label htmlFor="draftTitleRef" className="mb-1 block text-gray-500 text-sm">{t('pos.reference')}</label>
            <input ref={draftTitleRef} type="text" name="draftTitleRef" id='draftTitleRef' className='text-sm w-full rounded-lg px-4 py-2 border border-restro-border-green dark:bg-black focus:outline-restro-border-green' placeholder={t('pos.enter_reference_name')} />
          </div>

          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className='btn transition active:scale-95 hover:shadow-lg px-4 py-3 flex-1 items-center justify-center align-center rounded-xl border border-restro-border-green bg-restro-card-bg hover:bg-restro-button-hover text-restro-text'>{t('pos.close')}</button>
              <button onClick={()=>{btnAddtoDrafts();}} className='rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white ml-3 border border-restro-border-green bg-restro-green hover:bg-restro-green-button-hover'>{t('pos.save')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: save draft */}

      {/* dialog: drafts list */}
      <dialog id="modal-drafts" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box p-0 border border-restro-border-green dark:rounded-2xl'>
          <div className='flex justify-between items-center sticky top-0 backdrop-blur px-6 py-4 bg-restro-gray'>
            <h3 className="font-bold text-lg">{t('pos.drafts')}</h3>
            <form method="dialog" className='flex gap-1'>
              {/* if there is a button in form, it will close the modal */}
              <button onClick={btnClearDrafts} className='transition active:scale-95 text-red-500 p-2 rounded-ful rounded-full w-9 h-9 flex items-center justify-center hover:bg-restro-button-hover'><IconClearAll stroke={iconStroke} /></button>
              <button className='transition active:scale-95 text-restro-text p-2 rounded-ful rounded-full w-9 h-9 flex items-center justify-center hover:bg-restro-button-hover'><IconX stroke={iconStroke} /></button>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-6 pb-6 pt-4">
            {drafts.map((draftItem, index)=>{
              const {nameRef, date, cart} = draftItem;

              return <div key={index} className='flex items-center gap-1 rounded-2xl p-2 border border-restro-border-green'>
                <div className='w-12 h-12 rounded-full flex items-center justify-center text-restro-text bg-restro-bg-gray'>
                  <IconClipboardList stroke={iconStroke} />
                </div>
                <div className='flex-1'>
                  <p>{t('pos.ref')}: {nameRef}</p>
                  <p className='text-xs'>{cart?.length} {t('pos.cart_items')}</p>
                  <p className='text-xs text-gray-500'>{date}</p>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={()=>{btnSelectDraftItemToCart(draftItem)}}  className='rounded-full transition active:scale-95 w-6 h-6 flex items-center justify-center text-restro-text bg-restro-gray hover:bg-restro-button-hover'><IconPencil size={14} stroke={iconStroke} /></button>

                  <button onClick={()=>{btnDeleteDraftItem(index)}} className='rounded-full transition active:scale-95 text-red-500 w-6 h-6 flex items-center justify-center bg-restro-gray hover:bg-restro-button-hover'><IconTrash size={14} stroke={iconStroke} /></button>
                </div>
              </div>
            })}
          </div>


        </div>
      </dialog>
      {/* dialog: drafts list */}

      <DialogAddCustomer defaultValue={state.addCustomerDefaultValue} onSuccess={(phone, name)=>{
        setCustomer({value: phone, label: `${name} - (${phone})`})
        document.getElementById("modal-search-customer").close();
      }} />

      {/* dialog: search customer */}
      <dialog id="modal-search-customer" className="modal modal-bottom sm:modal-middle">
      <div className='modal-box border border-restro-border-green dark:rounded-2xl h-96'>
          <div className="flex items-center justify-between">
            
            <h3 className="font-bold text-lg">{t('pos.search_customer')}</h3>
            <form method="dialog">
              <button onClick={btnClearSearchCustomer} className='btn btn-circle btn-sm text-restro-text border-none bg-restro-gray hover:bg-restro-button-hover'><IconRotate size={18} stroke={iconStroke}/></button>
              <button className='ml-2 btn btn-circle btn-sm text-red-500 border-none bg-restro-gray hover:bg-restro-button-hover'><IconX size={18} stroke={iconStroke}/></button>
            </form>
          </div>

          <div className="my-4 flex items-end gap-2">
            <div className='flex-1'>
              <label htmlFor="searchCustomerRef" className="mb-1 block text-gray-500 text-sm">{t('pos.search_customer')}</label>
              {/* <input ref={searchCustomerRef} type="search" name="searchCustomerRef" id='searchCustomerRef' className="text-sm w-full border rounded-lg px-4 py-2 bg-gray-50 outline-restro-border-green-light" placeholder="Enter Customer Phone here..." /> */}
              <AsyncCreatableSelect
                menuPlacement='auto'
                loadOptions={searchCustomersAsync}
                isClearable
                noOptionsMessage={(v)=>{return t('pos.type_to_find')}}
                onChange={(v)=>{
                  setCustomer(v);
                }}
                onCreateOption={(inputValue)=>{
                  setState({
                    ...state,
                    addCustomerDefaultValue: inputValue,
                  })
                  document.getElementById("modal-add-customer").showModal();
                }}
                styles={{
                  control: (base) => ({
                    ...base,
                    backgroundColor: theme === "black" ? "" : "",
                    borderRadius: "0.5rem",
                    borderColor: theme === "black" ? "#232323" : "#f3f4f6",
                    height: 40,
                    boxShadow: "none",
                    color: theme === "black" ? "#ffffff" : "#111827", // text color
                    "&:hover": {
                      borderColor: theme === "black" ? "#23233" : "#9ca3af",
                    },
                  }),
                  menu: (base) => ({
                    ...base,
                    borderRadius: "0.5rem",
                  }),
                  menuList: (base) => ({
                    ...base,
                    maxHeight: 150,
                    overflowY: "auto",
                    borderRadius: "0.5rem",
                    backgroundColor: theme === "black" ? "#232323" : "white",
                  }),
                  option: (base, state) => ({
                    ...base,
                    backgroundColor: state.isFocused
                      ? theme === "black"
                        ? "#292929"
                        : "#e5e7eb"
                      : theme === "black"
                        ? "#232323"
                        : "white",
                    color: theme === "black" ? "#f9fafb" : "#111827",
                    "&:active": {
                      backgroundColor: theme === "black" ? "#6b7280" : "#d1d5db",
                    },
                  }),
                  indicatorSeparator: (base) => ({
                    ...base,
                    backgroundColor: theme === "black" ? "#ffffff" : "#d1d5db", // divider color based on theme
                  }),
                }}
              />
            </div>
          </div>
        </div>
      </dialog>
      {/* dialog: search customer */}

      {/* dialog: send to kitchen summary */}
      <dialog id="modal-send-kitchen-summary" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box border border-restro-border-green dark:rounded-2xl'>
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-bold text-lg">{t('pos.send_order_to_kitchen')}</h3>
            <form method='dialog'>
              <button className='text-red-500 p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover'><IconX size={18} stroke={iconStroke} /></button>
            </form>
          </div>

          <div className="my-8 space-y-4 px-1">
            {[
              { label: t('pos.items_net_total'), value: state.itemsTotal },
              { label: t('pos.tax_total'), value: state.taxTotal, prefix: "+" },
              { label: t('pos.service_charge_total'), value: state.serviceChargeTotal, prefix: "+" },
            ].map(({ label, value, prefix = "" }, index) => (
              <div key={index} className='flex items-center justify-between text-restro-text'>
                <p>{label}</p>
                <p className="text-lg">
                  {prefix}{currency}{value.toFixed(2)}
                </p>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-gray-300 dark:border-restro-bg-gray pt-2 mt-2">
              <p className="text-xl font-medium">{t('pos.payable_total')}</p>
              <p className="text-xl font-bold text-restro-green">
                {currency}{state.payableTotal.toFixed(2)}
              </p>
            </div>
          </div>


          <div className="modal-action">
            <form method="dialog" className="w-full">
              {/* if there is a button in form, it will close the modal */}
              <button onClick={btnSendToKitchen} className='w-full rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white border border-restro-border-green bg-restro-green hover:bg-restro-green-button-hover'>{t('pos.send_to_kitchen')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: send to kitchen summary */}

      {/* dialog: collect payment & send to kitchen summary */}
      <dialog id="modal-pay-and-send-kitchen-summary" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box border border-restro-border-green dark:rounded-2xl'>
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">{t('pos.collect_payment_send_order_to_kitchen')}</h3>
            <form method='dialog'>
              <button className='text-red-500 p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover'><IconX size={18} stroke={iconStroke} /></button>
            </form>
          </div>

          <div className="my-8 space-y-4 px-1">
            {[
              { label: t('pos.items_net_total'), value: state.itemsTotal },
              { label: t('pos.tax_total'), value: state.taxTotal, prefix: "+" },
              { label: t('pos.service_charge_total'), value: state.serviceChargeTotal, prefix: "+" },
            ].map(({ label, value, prefix = "" }, index) => (
              <div key={index} className='flex items-center justify-between' text-restro-text>
                <p>{label}</p>
                <p className="text-lg">
                  {prefix}{currency}{value.toFixed(2)}
                </p>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-gray-300 dark:border-restro-bg-gray pt-2 mt-2">
              <p className="text-xl font-medium">{t('pos.payable_total')}</p>
              <p className="text-xl font-bold text-restro-green">
                {currency}{state.payableTotal.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => setShowSplitCalculator((visible) => !visible)}
              className="w-full min-h-11 flex items-center justify-between gap-3 rounded-xl border border-restro-border-green bg-restro-gray px-4 py-3 text-sm font-semibold transition hover:bg-restro-button-hover"
              aria-expanded={showSplitCalculator}
            >
              <span className="flex items-center gap-2">
                <IconUser size={18} stroke={iconStroke} />
                Dividir cuenta
              </span>
              <span className="text-restro-green">{showSplitCalculator ? "Ocultar" : "Calcular por persona"}</span>
            </button>

            {showSplitCalculator && (
              <div className="mt-3 rounded-2xl border border-restro-border-green bg-restro-gray/60 p-4">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-background p-1">
                  <button type="button" onClick={() => setSplitMode('equal')} className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${splitMode === 'equal' ? 'bg-restro-green text-white shadow-sm' : 'text-restro-text'}`}>
                    A partes iguales
                  </button>
                  <button type="button" onClick={() => setSplitMode('products')} className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${splitMode === 'products' ? 'bg-restro-green text-white shadow-sm' : 'text-restro-text'}`}>
                    Por productos
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{splitMode === 'equal' ? 'Reparto equitativo' : 'Asignar productos'}</p>
                    <p className="text-xs text-gray-500 mt-1">{splitMode === 'equal' ? 'Incluye impuestos y servicio.' : 'Asigna las unidades a cada persona. Al completar un producto, se tachará.'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" aria-label="Quitar una persona" disabled={splitPeople <= 2} onClick={() => { const nextCount = Math.max(2, splitPeople - 1); setSplitPeople(nextCount); setSplitProductAssignments((previous) => Object.fromEntries(Object.entries(previous).map(([key, values]) => [key, values.slice(0, nextCount)]))); }} className="w-9 h-9 rounded-lg border border-restro-border-green bg-background disabled:opacity-40">
                      <IconMinus size={16} className="mx-auto" />
                    </button>
                    <span className="min-w-8 text-center text-lg font-bold tabular-nums">{splitPeople}</span>
                    <button type="button" aria-label="Añadir una persona" disabled={splitPeople >= 20} onClick={() => setSplitPeople((count) => Math.min(20, Number(count) + 1))} className="w-9 h-9 rounded-lg border border-restro-border-green bg-background disabled:opacity-40">
                      <IconPlus size={16} className="mx-auto" />
                    </button>
                  </div>
                </div>

                {splitMode === 'equal' ? (
                  <div className="mt-4 space-y-2">
                    {splitAmounts.map((amount, index) => (
                      <div key={index} className="flex items-center justify-between rounded-lg bg-background px-3 py-2">
                        <span className="text-sm text-restro-text">Persona {index + 1}</span>
                        <span className="font-semibold tabular-nums">{currency}{amount.toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="mt-3 flex items-center justify-between border-t border-restro-border-green pt-3 text-sm">
                      <span className="text-gray-500">Total repartido</span>
                      <span className="font-bold tabular-nums">{currency}{splitAmounts.reduce((sum, amount) => sum + amount, 0).toFixed(2)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>Unidades asignadas</span>
                      <span>{cartItems.reduce((sum, _, index) => sum + getProductAllocation(index).assigned, 0)} / {cartItems.reduce((sum, item) => sum + Math.max(0, Number(item.quantity || 0)), 0)}</span>
                    </div>
                    {cartItems.map((item, itemIndex) => {
                      const allocation = getProductAllocation(itemIndex);
                      const complete = allocation.remaining === 0;
                      return (
                        <div key={`${item.id}-${itemIndex}`} className={`rounded-xl border p-3 transition ${complete ? 'border-restro-green/50 bg-restro-green/5' : 'border-restro-border-green bg-background'}`}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className={`text-sm font-semibold ${complete ? 'line-through text-gray-500' : 'text-restro-text'}`}>{item.title}</p>
                              <p className="mt-1 text-xs text-gray-500">{currency}{Number(item.price || 0).toFixed(2)} × {item.quantity} · {complete ? 'Asignado' : `Quedan ${allocation.remaining} por asignar`}</p>
                            </div>
                            {complete ? <span className="shrink-0 rounded-full bg-restro-green/10 px-2 py-1 text-[11px] font-semibold text-restro-green">Asignado ✓</span> : <span className="shrink-0 rounded-full bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-600">Pendiente</span>}
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {Array.from({ length: splitPeople }, (_, personIndex) => (
                              <div key={personIndex} className="flex items-center justify-between gap-2 rounded-lg bg-restro-gray/70 px-2 py-2">
                                <span className="text-xs font-medium">P{personIndex + 1}</span>
                                <div className="flex items-center gap-2">
                                  <button type="button" aria-label={`Quitar unidad a persona ${personIndex + 1}`} disabled={allocation.allocations[personIndex] <= 0} onClick={() => changeProductAllocation(itemIndex, personIndex, -1)} className="h-7 w-7 rounded-md border border-restro-border-green bg-background disabled:opacity-30"><IconMinus size={13} className="mx-auto" /></button>
                                  <span className="min-w-4 text-center text-xs font-bold tabular-nums">{allocation.allocations[personIndex]}</span>
                                  <button type="button" aria-label={`Asignar unidad a persona ${personIndex + 1}`} disabled={allocation.remaining <= 0} onClick={() => changeProductAllocation(itemIndex, personIndex, 1)} className="h-7 w-7 rounded-md border border-restro-border-green bg-background disabled:opacity-30"><IconPlus size={13} className="mx-auto" /></button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    <div className="rounded-xl border border-restro-border-green bg-background p-3">
                      <p className="mb-2 text-sm font-semibold">Total por persona</p>
                      {productSplitAmounts.map((amount, index) => (
                        <div key={index} className="flex items-center justify-between py-1 text-sm">
                          <span>Persona {index + 1}</span>
                          <span className="font-semibold tabular-nums">{currency}{amount.toFixed(2)}</span>
                        </div>
                      ))}
                      <div className="mt-2 flex items-center justify-between border-t border-restro-border-green pt-2 text-sm">
                        <span className="text-gray-500">Suma calculada</span>
                        <span className="font-bold tabular-nums">{currency}{productSplitAmounts.reduce((sum, amount) => sum + amount, 0).toFixed(2)}</span>
                      </div>
                    </div>
                    {!allProductsAssigned && <p className="text-xs leading-relaxed text-amber-600">Todavía quedan unidades sin asignar. Puedes repartir las unidades de un mismo producto entre varias personas.</p>}
                    {allProductsAssigned && <p className="text-xs font-medium text-restro-green">Todos los productos están asignados y el reparto cuadra con el total.</p>}
                  </div>
                )}
                <p className="mt-3 text-[11px] leading-relaxed text-gray-500">
                  Es una calculadora visual: no cambia el cobro ni la factura. El pedido seguirá cobrándose como una única operación con el método de pago seleccionado.
                </p>
              </div>
            )}
          </div>

          <div
            className={`grid gap-2 grid-cols-3`
          }
          >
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

          <div className="modal-action flex items-center justify-center w-full">
            
            {/* if there is a button in form, it will close the modal */}
            <button onClick={()=>{btnPayAndSendToKitchen();}} className='rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white w-full fborder border-restro-border-green bg-restro-green hover:bg-restro-green-button-hover'>{t('pos.collect_payment_send_to_kitchen')}</button>
            
          </div>
        </div>
      </dialog>
      {/* dialog: collect payment & send to kitchen summary */}

      {/* dialog: print-token */}
      <dialog id="modal-print-token" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box border border-restro-border-green dark:rounded-2xl'>
          <h3 className="font-bold text-lg text-center">{t('pos.order_sent_to_kitchen')}</h3>

          <div className="my-8 mx-auto w-fit">
            <div className="flex items-center gap-2">
              <div className="w-12 h-12 flex items-center justify-center bg-restro-green text-white rounded-full">
                <IconCheck stroke={iconStroke} size={32} />
              </div>
              <p className="font-bold text-5xl">#{state?.tokenNo}</p>
            </div>

            <p className="text-sm mt-4 text-center">{t('pos.order_id')}: {state?.orderId}</p>
          </div>

          <div className="modal-action justify-center">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className='btn transition active:scale-95 hover:shadow-lg px-4 py-3 flex-1 items-center justify-center align-center rounded-xl border border-restro-border-green bg-restro-card-bg hover:bg-restro-button-hover text-restro-text'>{t('pos.close')}</button>
              <button onClick={btnPrintTokenOnly}className='rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white ml-3 border border-restro-border-green bg-restro-green hover:bg-restro-green-button-hover'>{t('pos.print_token')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: print-token */}

      {/* dialog: qrorders */}
      <dialog id="modal-qrorders" className="modal modal-bottom sm:modal-middle">
        <div className='modal-box border border-restro-border-green dark:rounded-2xl p-0'>
          <div className="flex justify-between items-center sticky top-0 px-6 py-4">
            <h3 className="font-bold text-lg">{t('pos.qr_orders')}</h3>
            <form method="dialog" className='flex gap-2'>
              {/* if there is a button in form, it will close the modal */}
              <button onClick={btnClearQROrders} className="rounded-full hover:bg-red-200 transition active:scale-95 bg-red-50 dark:bg-red-500 dark:text-white text-red-500 w-9 h-9 flex items-center justify-center"><IconClearAll stroke={iconStroke} /></button>
              <button className="rounded-full hover:bg-gray-200 dark:hover:bg-black transition active:scale-95 bg-gray-100 dark:bg-restro-gray text-gray-500 dark:text-white w-9 h-9 flex items-center justify-center"><IconX stroke={iconStroke} /></button>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-6 pb-6">
            {state?.qrOrders?.map((qrOrder, index)=>{
              const { customer_type, customer_id, customer_name, table_id, table_title, items, id } = qrOrder;

              return <div key={index} className='flex items-center gap-1 rounded-2xl p-2 border dark:border-restro-gray'>
                <div className='w-12 h-12 rounded-full bg-gray-100 dark:bg-restro-gray dark:text-white text-gray-500 flex items-center justify-center'>
                  <IconClipboardList stroke={iconStroke} />
                </div>
                <div className='flex-1'>
                  <div className="flex items-center gap-1 text-xs text-gray-500">
                    <IconArmchair2 stroke={iconStroke} size={14} />
                    <p className=''>{table_title || "N/A"}</p>
                  </div>
                  <div className="flex items-center gap-1 text-xs">
                    <IconUser stroke={iconStroke} size={14} />
                    <p className=''>{customer_type == "WALKIN" ? "WALKIN" : customer_name}</p>
                  </div>
                  <p className='text-xs'>{items?.length} {t('pos.cart_items')}</p>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={()=>{btnSelectQROrder(qrOrder)}} className='rounded-full transition active:scale-95 w-6 h-6 flex items-center justify-center text-restro-text bg-restro-gray hover:bg-restro-button-hover'><IconPencil size={14} stroke={iconStroke} /></button>

                  <button onClick={()=>{btnCancelQROrder(id)}} className='rounded-full transition active:scale-95 text-red-500 w-6 h-6 flex items-center justify-center bg-restro-gray hover:bg-restro-button-hover'><IconTrash size={14} stroke={iconStroke} /></button>
                </div>
              </div>
            })}
          </div>
        </div>
      </dialog>
      {/* dialog: qrorders */}
    </Page>
  )
}
