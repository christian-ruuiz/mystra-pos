
import React from 'react';
import { getImageURL } from '../helpers/ImageHelper';
import {
  IconAlertTriangleFilled,
  IconCarrot,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

const POSMenuItemDetailedView = ({
  menuItems,
  selectedCategory,
  categories,
  searchQuery,
  currency,
  btnOpenVariantAndAddonModal,
  addItemToCart,
}) => {
  const { t } = useTranslation();

  const normalizeSearch = (value) =>
    (value ?? '')
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const query = normalizeSearch(searchQuery?.trim());

  const filteredMenuItems = (menuItems || [])
    .filter((menuItem) => menuItem.is_enabled)
    .filter((menuItem) => {
      if (selectedCategory === 'all') {
        return (
          !menuItem.category_id ||
          categories?.some(
            (category) =>
              category.id === menuItem.category_id && category.is_enabled
          )
        );
      }

      return selectedCategory === menuItem.category_id;
    })
    .filter((menuItem) => {
      if (!query) return true;

      return (
        normalizeSearch(menuItem.title).includes(query) ||
        normalizeSearch(menuItem.description).includes(query)
      );
    });

  const handleAddItem = (menuItem, hasVariantOrAddon) => {
    if (hasVariantOrAddon) {
      btnOpenVariantAndAddonModal(menuItem.id);
    } else {
      addItemToCart(menuItem);
    }
  };

  return (
    <div
      className="w-full px-3 pt-2 pb-5 sm:px-4 lg:px-5 overflow-visible"
      style={{
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {filteredMenuItems.length === 0 ? (
        <div className="flex min-h-[280px] w-full flex-col items-center justify-center px-6 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.035] text-white/35">
            {searchQuery ? (
              <IconSearch size={27} stroke={1.5} />
            ) : (
              <IconCarrot size={27} stroke={1.5} />
            )}
          </div>

          <h3 className="text-sm font-semibold tracking-tight text-white/85">
            {t('pos_menu.not_found_title')}
          </h3>

          <p className="mt-1 max-w-xs text-xs leading-relaxed text-white/40">
            {t('pos_menu.not_found_message')}
          </p>

          {!searchQuery && (
            <p className="mt-1 text-xs text-white/30">
              {t('pos_menu.not_found_carrot')}
            </p>
          )}
        </div>
      ) : (
        <div className="grid w-full grid-cols-1 content-start gap-3 xl:grid-cols-2 xl:gap-4">
          {filteredMenuItems.map((menuItem) => {
            const {
              title,
              description,
              id,
              price,
              image,
              category_title,
              addons,
              variants,
            } = menuItem;

            const imageURL = image ? getImageURL(image) : null;

            const hasVariantOrAddon =
              (variants?.length || 0) > 0 ||
              (addons?.length || 0) > 0;

            const baseRecipeItems = (
              menuItem.recipeItems || []
            ).filter(
              (item) =>
                item.variant_id === 0 &&
                item.addon_id === 0
            );

            const isLowStock = baseRecipeItems.some(
              (item) =>
                parseFloat(item.current_quantity) <=
                parseFloat(item.min_quantity_threshold)
            );

            const quantitiesPossible = baseRecipeItems.map((item) => {
              const currentQty = parseFloat(
                item.current_quantity || '0'
              );

              const requiredQty = parseFloat(
                item.recipe_quantity || '1'
              );

              return requiredQty > 0
                ? Math.floor(currentQty / requiredQty)
                : 0;
            });

            const minItemsCanBeMade =
              quantitiesPossible.length > 0
                ? Math.min(...quantitiesPossible)
                : null;

            const configurationLabels = [
              variants?.length
                ? `${variants.length} ${t('pos_menu.variants')}`
                : null,
              addons?.length
                ? `${addons.length} ${t('pos_menu.addons')}`
                : null,
            ].filter(Boolean);

            return (
              <article
                key={id}
                className="
                  group flex min-w-0 overflow-hidden
                  rounded-2xl border border-white/[0.08]
                  bg-[#171719]
                  transition-all duration-200
                  hover:border-white/[0.15]
                  hover:bg-[#1c1c1f]
                "
              >
                {/* Imagen */}
                <div
                  className="
                    relative min-h-[148px] w-[112px]
                    shrink-0 overflow-hidden
                    bg-white/[0.035]
                    sm:min-h-[160px] sm:w-[145px]
                    lg:w-[155px]
                  "
                >
                  {imageURL ? (
                    <img
                      src={imageURL}
                      alt={title}
                      loading="lazy"
                      className="
                        absolute inset-0 h-full w-full
                        object-cover
                        transition-transform duration-500
                        group-hover:scale-[1.045]
                      "
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-white/20">
                      <IconCarrot size={30} stroke={1.2} />
                    </div>
                  )}

                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" />

                  {category_title && (
                    <span
                      className="
                        absolute left-2 top-2 max-w-[90%]
                        truncate rounded-lg
                        border border-white/15
                        bg-black/45 px-2 py-1
                        text-[9px] font-medium
                        tracking-wide text-white/90
                        backdrop-blur-md sm:text-[10px]
                      "
                    >
                      {category_title}
                    </span>
                  )}

                  {isLowStock && (
                    <span
                      className="
                        absolute bottom-2 left-2 right-2
                        flex items-center justify-center gap-1
                        rounded-lg border border-amber-400/20
                        bg-black/65 px-1.5 py-1
                        text-[9px] font-medium
                        text-amber-300 backdrop-blur-md
                      "
                    >
                      <IconAlertTriangleFilled size={11} />
                      <span className="truncate">
                        {minItemsCanBeMade} disponibles
                      </span>
                    </span>
                  )}
                </div>

                {/* Información */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-3 sm:p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <h3
                        className="
                          min-w-0 flex-1 text-[13px]
                          font-semibold leading-snug
                          tracking-tight text-white/90
                          sm:text-sm
                        "
                      >
                        {title}
                      </h3>

                      <span
                        className="
                          shrink-0 whitespace-nowrap
                          text-sm font-semibold
                          tracking-tight text-white
                          sm:text-base
                        "
                      >
                        {currency}{price}
                      </span>
                    </div>

                    {description && (
                      <p
                        className="
                          mt-1.5 line-clamp-2
                          text-[11px] leading-relaxed
                          text-white/40 sm:text-xs
                        "
                      >
                        {description}
                      </p>
                    )}
                  </div>

                  {/* Configuración y acción */}
                  <div
                    className="
                      flex flex-wrap items-center
                      justify-between gap-2
                      border-t border-white/[0.06]
                      pt-2.5
                    "
                  >
                    <div className="flex min-w-0 flex-wrap gap-1.5">
                      {configurationLabels.length > 0 ? (
                        configurationLabels.map((label) => (
                          <span
                            key={label}
                            className="
                              rounded-md
                              border border-white/[0.07]
                              bg-white/[0.035] px-2 py-1
                              text-[9px] font-medium
                              text-white/45
                            "
                          >
                            {label}
                          </span>
                        ))
                      ) : (
                        <span className="text-[10px] text-white/30">
                          Producto estándar
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleAddItem(menuItem, hasVariantOrAddon)
                      }
                      aria-label={`${t('pos_menu.add')} ${title}`}
                      className="
                        inline-flex min-h-9 shrink-0
                        items-center justify-center gap-1.5
                        rounded-xl border
                        border-white/[0.09]
                        bg-white/[0.055] px-3
                        text-[11px] font-semibold
                        text-white/85
                        transition-all duration-200
                        hover:border-[#a51f2b]/50
                        hover:bg-[#a51f2b]
                        hover:text-white
                        active:scale-[0.97]
                        focus-visible:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-[#a51f2b]
                      "
                    >
                      <IconPlus size={14} stroke={2} />
                      <span>
                        {hasVariantOrAddon
                          ? 'Personalizar'
                          : t('pos_menu.add')}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default POSMenuItemDetailedView;
