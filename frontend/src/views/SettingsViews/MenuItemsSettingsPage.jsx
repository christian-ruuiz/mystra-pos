
import React, { useRef } from "react";
import Page from "../../components/Page";
import {
  IconCarrot,
  IconEye,
  IconEyeOff,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { iconStroke } from "../../config/config";
import toast from "react-hot-toast";
import { mutate } from "swr";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../contexts/ThemeContext";
import { Link, useNavigate } from "react-router-dom";
import clsx from "clsx";

import {
  addMenuItem,
  changeMenuItemVisibility,
  deleteMenuItem,
  useMenuItems,
} from "../../controllers/menu_item.controller";

import {
  useCategories,
  useTaxes,
} from "../../controllers/settings.controller";

export default function MenuItemsSettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { theme } = useTheme();

  // Formulario de creación
  const titleRef = useRef(null);
  const descriptionRef = useRef(null);
  const priceRef = useRef(null);
  const netPriceRef = useRef(null);
  const taxIdRef = useRef(null);
  const categoryIdRef = useRef(null);

  // Datos
  const {
    APIURL: APIURLCategories,
    data: categories,
    error: errorCategories,
    isLoading: isLoadingCategories,
  } = useCategories();

  const {
    APIURL: APIURLTaxes,
    data: taxes,
    error: errorTaxes,
    isLoading: isLoadingTaxes,
  } = useTaxes();

  const {
    APIURL,
    data: menuItems,
    error,
    isLoading,
  } = useMenuItems();

  // Estados de carga
  if (isLoadingCategories || isLoadingTaxes || isLoading) {
    return (
      <Page className="px-4 md:px-8 py-6">
        {t("menu_items.please_wait")}
      </Page>
    );
  }

  // Errores
  if (errorCategories || errorTaxes || error) {
    console.error(errorCategories || errorTaxes || error);

    return (
      <Page className="px-4 md:px-8 py-6">
        {t("menu_items.error_loading_details")}
      </Page>
    );
  }

  // Crear producto
  async function btnAdd() {
    const title = titleRef.current?.value?.trim();
    const description = descriptionRef.current?.value || null;
    const price = priceRef.current?.value;
    const netPrice = netPriceRef.current?.value || null;
    const categoryId = categoryIdRef.current?.value || null;
    const taxId = taxIdRef.current?.value || null;

    if (!title) {
      toast.error(t("menu_items.please_enter_title"));
      return;
    }

    if (price === "" || Number(price) < 0 || !Number.isFinite(Number(price))) {
      toast.error(t("menu_items.please_provide_valid_price"));
      return;
    }

    try {
      toast.loading(t("menu_items.please_wait"));

      const res = await addMenuItem(
        title,
        description,
        price,
        netPrice,
        categoryId,
        taxId
      );

      if (res.status === 200) {
        titleRef.current.value = "";
        descriptionRef.current.value = "";
        priceRef.current.value = "";
        netPriceRef.current.value = "";
        categoryIdRef.current.value = "";
        taxIdRef.current.value = "";

        await mutate(APIURL);

        toast.dismiss();
        toast.success(res.data.message);

        document.getElementById("modal-add")?.close();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        t("menu_items.something_went_wrong");

      console.error(error);
      toast.dismiss();
      toast.error(message);
    }
  }

  // Eliminar producto
  const btnDelete = async (id) => {
    const isConfirm = window.confirm(
      t("menu_items.process_irreversible")
    );

    if (!isConfirm) return;

    try {
      toast.loading(t("menu_items.please_wait"));

      const res = await deleteMenuItem(id);

      if (res.status === 200) {
        await mutate(APIURL);

        toast.dismiss();
        toast.success(res.data.message);
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        t("menu_items.something_went_wrong");

      console.error(error);
      toast.dismiss();
      toast.error(message);
    }
  };

  // Editar producto
  const btnShowUpdate = (id) => {
    navigate(`/dashboard/settings/menu-items/${id}`);
  };

  // Mostrar / ocultar producto
  const btnChangeItemVisibilty = async (id, isEnabled) => {
    try {
      toast.loading(t("menu_items.please_wait"));

      const res = await changeMenuItemVisibility(id, isEnabled);

      if (res.status === 200) {
        await mutate(APIURL);

        toast.dismiss();
        toast.success(res.data.message);
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        t("menu_items.something_went_wrong");

      console.error(error);
      toast.dismiss();
      toast.error(message);
    }
  };

  // Tarjeta reutilizable de producto
  const renderMenuItem = (menuItem) => {
    const {
      id,
      title,
      price,
      variants,
      is_enabled,
    } = menuItem;

    return (
      <article
        key={id}
        className={clsx(
          "group flex items-center gap-3 p-3 sm:p-4 rounded-2xl",
          "border border-restro-border-green",
          "bg-restro-card-bg/70 backdrop-blur-xl",
          "transition-all duration-200",
          "hover:bg-restro-gray hover:border-restro-green/40",
          {
            "opacity-50": !is_enabled,
          }
        )}
      >
        {/* Icono */}
        <div
          className="
            w-11 h-11 shrink-0 rounded-xl
            flex items-center justify-center
            bg-restro-bg-gray
            border border-restro-border-green
            text-gray-400
          "
        >
          <IconCarrot stroke={iconStroke} size={21} />
        </div>

        {/* Información */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <p className="font-medium text-sm text-restro-text truncate">
              {title}
            </p>

            {!is_enabled && (
              <span className="text-[10px] uppercase tracking-wider text-gray-500 shrink-0">
                Oculto
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="text-sm font-semibold text-restro-text">
              {Number(price || 0).toFixed(2)} €
            </span>

            {variants?.length > 0 && (
              <>
                <span className="text-gray-500">·</span>
                <span className="text-xs text-gray-500">
                  {variants.length} {t("menu_items.variants")}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-0 shrink-0">
          <button
            type="button"
            onClick={() =>
              btnChangeItemVisibilty(id, !is_enabled)
            }
            title={is_enabled ? "Ocultar producto" : "Mostrar producto"}
            className="
              w-9 h-9 rounded-xl
              flex items-center justify-center
              text-restro-text
              hover:bg-restro-button-hover
              transition active:scale-95
            "
          >
            {is_enabled ? (
              <IconEye stroke={iconStroke} size={18} />
            ) : (
              <IconEyeOff stroke={iconStroke} size={18} />
            )}
          </button>

          <button
            type="button"
            onClick={() => btnShowUpdate(id)}
            title="Editar producto"
            className="
              w-9 h-9 rounded-xl
              flex items-center justify-center
              text-restro-text
              hover:bg-restro-button-hover
              transition active:scale-95
            "
          >
            <IconPencil stroke={iconStroke} size={18} />
          </button>

          <button
            type="button"
            onClick={() => btnDelete(id)}
            title="Eliminar producto"
            className="
              w-9 h-9 rounded-xl
              flex items-center justify-center
              text-restro-red
              hover:bg-restro-button-hover
              transition active:scale-95
            "
          >
            <IconTrash stroke={iconStroke} size={18} />
          </button>
        </div>
      </article>
    );
  };

  // Agrupar productos por categoría
  const groupedCategories = categories.map((category) => {
    const products = menuItems.filter(
      (item) =>
        String(item.category_id) === String(category.id)
    );

    return {
      ...category,
      products,
    };
  });

  // Productos sin categoría
  const uncategorizedProducts = menuItems.filter(
    (item) =>
      item.category_id === null ||
      item.category_id === undefined ||
      item.category_id === ""
  );

  // Resumen
  const totalProducts = menuItems.length;
  const visibleProducts = menuItems.filter(
    (item) => item.is_enabled
  ).length;

  return (
    <Page className="px-4 md:px-8 py-4 md:py-6">

      {/* CABECERA */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">

        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-2xl md:text-3xl font-light text-restro-text">
              {t("menu_items.title")}
            </h3>

            <span className="
              text-xs px-2.5 py-1 rounded-full
              border border-restro-border-green
              bg-restro-gray text-gray-400
            ">
              {totalProducts} productos
            </span>
          </div>

          <p className="text-sm text-gray-500 mt-1">
            Gestiona los productos y organízalos por categorías.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">

          <button
            type="button"
            onClick={() =>
              document.getElementById("modal-add")?.showModal()
            }
            className="
              rounded-xl border
              border-restro-border-green
              bg-restro-gray
              hover:bg-restro-button-hover
              text-restro-text
              transition active:scale-95
              px-4 py-2.5
              flex items-center gap-2
              text-sm
            "
          >
            <IconPlus size={19} stroke={iconStroke} />
            {t("menu_items.new")}
          </button>

          <Link
            to="categories"
            className="
              rounded-xl border
              border-restro-border-green
              bg-restro-card-bg
              hover:bg-restro-button-hover
              text-restro-text
              transition active:scale-95
              px-4 py-2.5
              flex items-center gap-2
              text-sm
            "
          >
            Categorías
          </Link>
        </div>
      </div>

      {/* RESUMEN */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-7">

        <div className="
          rounded-2xl border border-restro-border-green
          bg-restro-card-bg/60 backdrop-blur-xl
          p-4
        ">
          <p className="text-xs text-gray-500">
            Total productos
          </p>
          <p className="text-2xl font-semibold text-restro-text mt-1">
            {totalProducts}
          </p>
        </div>

        <div className="
          rounded-2xl border border-restro-border-green
          bg-restro-card-bg/60 backdrop-blur-xl
          p-4
        ">
          <p className="text-xs text-gray-500">
            Productos activos
          </p>
          <p className="text-2xl font-semibold text-restro-text mt-1">
            {visibleProducts}
          </p>
        </div>

        <div className="
          hidden md:block
          rounded-2xl border border-restro-border-green
          bg-restro-card-bg/60 backdrop-blur-xl
          p-4
        ">
          <p className="text-xs text-gray-500">
            Categorías
          </p>
          <p className="text-2xl font-semibold text-restro-text mt-1">
            {categories.length}
          </p>
        </div>
      </div>

      {/* PRODUCTOS AGRUPADOS */}
      <div className="mt-8 space-y-9">

        {groupedCategories.map((category) => (
          <section
            key={category.id}
            className="space-y-4"
          >

            {/* CABECERA DE CATEGORÍA */}
            <div className="flex items-center justify-between gap-4">

              <div className="flex items-center gap-3 min-w-0">
                <div className="
                  w-1 h-8 rounded-full
                  bg-restro-green shrink-0
                " />

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-lg font-semibold text-restro-text truncate">
                      {category.title}
                    </h4>

                    {category.is_enabled === false && (
                      <span className="
                        text-[10px] uppercase tracking-wider
                        text-gray-500 px-2 py-0.5
                        rounded-full border border-restro-border-green
                      ">
                        Desactivada
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-gray-500 mt-0.5">
                    {category.products.length} productos
                  </p>
                </div>
              </div>

              <span className="
                text-xs px-3 py-1.5 rounded-full
                border border-restro-border-green
                bg-restro-gray text-gray-400
                shrink-0
              ">
                {category.products.length}
              </span>
            </div>

            {/* PRODUCTOS */}
            {category.products.length > 0 ? (
              <div className="
                grid grid-cols-1
                lg:grid-cols-2
                xl:grid-cols-3
                gap-3
              ">
                {category.products.map(renderMenuItem)}
              </div>
            ) : (
              <div className="
                rounded-2xl border border-dashed
                border-restro-border-green
                px-5 py-8 text-center
                bg-restro-card-bg/30
              ">
                <div className="
                  w-10 h-10 mx-auto mb-3
                  rounded-xl flex items-center justify-center
                  bg-restro-gray text-gray-500
                ">
                  <IconCarrot size={19} stroke={iconStroke} />
                </div>

                <p className="text-sm text-gray-500">
                  Todavía no hay productos en esta categoría.
                </p>
              </div>
            )}

          </section>
        ))}

        {/* SIN CATEGORÍA */}
        {uncategorizedProducts.length > 0 && (
          <section className="space-y-4">

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="
                  w-1 h-8 rounded-full
                  bg-gray-500 shrink-0
                " />

                <div>
                  <h4 className="text-lg font-semibold text-restro-text">
                    Sin categoría
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Productos pendientes de clasificar
                  </p>
                </div>
              </div>

              <span className="
                text-xs px-3 py-1.5 rounded-full
                border border-restro-border-green
                bg-restro-gray text-gray-400
              ">
                {uncategorizedProducts.length}
              </span>
            </div>

            <div className="
              grid grid-cols-1
              lg:grid-cols-2
              xl:grid-cols-3
              gap-3
            ">
              {uncategorizedProducts.map(renderMenuItem)}
            </div>
          </section>
        )}

        {/* ESTADO SIN PRODUCTOS */}
        {menuItems.length === 0 && (
          <div className="
            rounded-3xl border border-dashed
            border-restro-border-green
            bg-restro-card-bg/30
            px-6 py-16 text-center
          ">
            <div className="
              w-14 h-14 mx-auto mb-4
              rounded-2xl flex items-center justify-center
              bg-restro-gray border border-restro-border-green
              text-gray-500
            ">
              <IconCarrot size={25} stroke={iconStroke} />
            </div>

            <h4 className="text-lg font-medium text-restro-text">
              Todavía no tienes productos
            </h4>

            <p className="text-sm text-gray-500 mt-2 max-w-sm mx-auto">
              Crea tu primer producto y empieza a organizar tu carta.
            </p>

            <button
              type="button"
              onClick={() =>
                document.getElementById("modal-add")?.showModal()
              }
              className="
                mt-5 inline-flex items-center gap-2
                rounded-xl px-4 py-2.5
                bg-restro-green text-white
                hover:bg-restro-green-button-hover
                transition active:scale-95
                text-sm
              "
            >
              <IconPlus size={18} stroke={iconStroke} />
              {t("menu_items.new")}
            </button>
          </div>
        )}

      </div>

      {/* MODAL CREAR PRODUCTO */}
      <dialog
        id="modal-add"
        className="modal modal-bottom sm:modal-middle"
      >
        <div className="
          modal-box max-w-xl
          border border-restro-border-green
          dark:rounded-2xl
        ">

          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-semibold text-lg text-restro-text">
                {t("menu_items.add_new_item")}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                Añade un nuevo producto a tu carta.
              </p>
            </div>

            <div className="
              w-10 h-10 rounded-xl
              bg-restro-gray
              border border-restro-border-green
              flex items-center justify-center
              text-gray-400
            ">
              <IconCarrot size={20} stroke={iconStroke} />
            </div>
          </div>

          {/* Nombre */}
          <div className="mt-5">
            <label
              htmlFor="menu-item-title"
              className="mb-1.5 block text-gray-500 text-sm font-medium"
            >
              {t("menu_items.item_title")}
            </label>

            <input
              ref={titleRef}
              id="menu-item-title"
              type="text"
              name="title"
              className="
                text-sm w-full rounded-xl px-4 py-3
                border border-restro-border-green
                bg-restro-gray dark:bg-black
                text-restro-text
                focus:outline-none focus:border-restro-green
              "
              placeholder={t("menu_items.enter_item_title")}
            />
          </div>

          {/* Descripción */}
          <div className="mt-4">
            <label
              htmlFor="menu-item-description"
              className="mb-1.5 block text-gray-500 text-sm font-medium"
            >
              {t("menu_items.item_description")}
              <span className="text-xs text-gray-500 ml-1">
                {t("menu_items.max_chars")}
              </span>
            </label>

            <textarea
              ref={descriptionRef}
              id="menu-item-description"
              name="description"
              className="
                text-sm w-full rounded-xl px-4 py-3
                border border-restro-border-green
                bg-restro-gray dark:bg-black
                text-restro-text
                focus:outline-none focus:border-restro-green
                resize-y
              "
              placeholder={t("menu_items.enter_item_description")}
              rows="4"
              maxLength={500}
            />
          </div>

          {/* Precios */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">

            <div>
              <label
                htmlFor="menu-item-price"
                className="mb-1.5 block text-gray-500 text-sm"
              >
                {t("menu_items.item_price")}
              </label>

              <input
                ref={priceRef}
                id="menu-item-price"
                type="number"
                min="0"
                step="0.01"
                name="price"
                className="
                  text-sm w-full rounded-xl px-4 py-3
                  border border-restro-border-green
                  bg-restro-gray dark:bg-black
                  text-restro-text
                  focus:outline-none focus:border-restro-green
                "
                placeholder={t("menu_items.enter_item_price")}
              />
            </div>

            <div>
              <label
                htmlFor="menu-item-net-price"
                className="mb-1.5 block text-gray-500 text-sm"
              >
                {t("menu_items.item_net_price")}
              </label>

              <input
                ref={netPriceRef}
                id="menu-item-net-price"
                type="number"
                min="0"
                step="0.01"
                name="nprice"
                className="
                  text-sm w-full rounded-xl px-4 py-3
                  border border-restro-border-green
                  bg-restro-gray dark:bg-black
                  text-restro-text
                  focus:outline-none focus:border-restro-green
                "
                placeholder={t("menu_items.enter_item_net_price")}
              />
            </div>
          </div>

          {/* Categoría e impuesto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">

            <div>
              <label
                htmlFor="menu-item-category"
                className="mb-1.5 block text-gray-500 text-sm"
              >
                {t("menu_items.item_category")}
              </label>

              <select
                ref={categoryIdRef}
                id="menu-item-category"
                name="category"
                defaultValue=""
                className="
                  text-sm w-full rounded-xl px-4 py-3
                  border border-restro-border-green
                  bg-restro-gray dark:bg-black
                  text-restro-text
                  focus:outline-none focus:border-restro-green
                "
              >
                <option value="">
                  {t("menu_items.none")}
                </option>

                {categories.map((category) => (
                  <option
                    value={category.id}
                    key={category.id}
                  >
                    {category.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="menu-item-tax"
                className="mb-1.5 block text-gray-500 text-sm"
              >
                {t("menu_items.item_tax")}
              </label>

              <select
                ref={taxIdRef}
                id="menu-item-tax"
                name="tax"
                defaultValue=""
                className="
                  text-sm w-full rounded-xl px-4 py-3
                  border border-restro-border-green
                  bg-restro-gray dark:bg-black
                  text-restro-text
                  focus:outline-none focus:border-restro-green
                "
              >
                <option value="">
                  {t("menu_items.none")}
                </option>

                {taxes.map((tax) => (
                  <option
                    value={tax.id}
                    key={tax.id}
                  >
                    {tax.title} - {tax.rate}% ({tax.type})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Acciones */}
          <div className="flex justify-end gap-2 mt-7">

            <button
              type="button"
              onClick={() =>
                document.getElementById("modal-add")?.close()
              }
              className="
                rounded-xl px-4 py-2.5
                border border-restro-border-green
                bg-restro-card-bg
                hover:bg-restro-button-hover
                text-restro-text
                transition active:scale-95
                text-sm
              "
            >
              {t("menu_items.close")}
            </button>

            <button
              type="button"
              onClick={btnAdd}
              className="
                rounded-xl px-5 py-2.5
                bg-restro-green
                hover:bg-restro-green-button-hover
                text-white
                transition active:scale-95
                text-sm font-medium
              "
            >
              {t("menu_items.save")}
            </button>

          </div>
        </div>
      </dialog>

    </Page>
  );
}
