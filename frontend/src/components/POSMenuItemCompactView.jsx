
import React from 'react';
import { getImageURL } from '../helpers/ImageHelper';
import {
  IconAlertTriangleFilled,
  IconCarrot,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

const POSMenuItemCompactView = ({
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
              category.id === menuItem.category_id &&
              category.is_enabled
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
          <div className="
            mb-5 flex h-16 w-16 items-center
            justify-center rounded-2xl
            border border-white/[0.08]
            bg-white/[0.035] text-white/35
          ">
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
        <div className="
          grid w-full grid-cols-2
          content-start gap-3
          sm:grid-cols-3 sm:gap-4
          lg:grid-cols-4
          2xl:grid-cols-5
        ">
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

            return (
              <button
                key={id}
                type="button"
                aria-label={`${t('pos_menu.add')} ${title}`}
                onClick={() =>
                  handleAddItem(menuItem, hasVariantOrAddon)
                }
                className="
                  group relative flex min-w-0
                  flex-col overflow-hidden
                  rounded-2xl border
                  border-white/[0.08]
                  bg-[#171719] text-left
                  transition-all duration-200
                  hover:-translate-y-0.5
                  hover:border-white/[0.16]
                  hover:bg-[#1c1c1f]
                  active:scale-[0.98]
                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-[#a51f2b]
                "
              >
                {/* Imagen */}
                <div className="
                  relative aspect-[1.35/1]
                  w-full overflow-hidden
                  bg-white/[0.035]
                ">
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
                    <div className="
                      absolute inset-0 flex
                      items-center justify-center
                      text-white/20
                    ">
                      <IconCarrot size={30} stroke={1.2} />
                    </div>
                  )}

                  <div className="
                    absolute inset-x-0 bottom-0
                    h-16 bg-gradient-to-t
                    from-black/50 to-transparent
                  " />

                  {category_title && (
                    <span className="
                      absolute left-2.5 top-2.5
                      max-w-[75%] truncate
                      rounded-lg border border-white/15
                      bg-black/45 px-2 py-1
                      text-[10px] font-medium
                      tracking-wide text-white/90
                      backdrop-blur-md
                    ">
                      {category_title}
                    </span>
                  )}

                  {isLowStock && (
                    <span className="
                      absolute bottom-2 left-2
                      inline-flex max-w-[calc(100%-16px)]
                      items-center gap-1.5
                      rounded-lg border
                      border-amber-400/20
                      bg-black/65 px-2 py-1
                      text-[10px] font-medium
                      text-amber-300 backdrop-blur-md
                    ">
                      <IconAlertTriangleFilled
                        size={11}
                        className="shrink-0"
                      />
                      <span className="truncate">
                        {minItemsCanBeMade} disponibles
                      </span>
                    </span>
                  )}

                  {hasVariantOrAddon && (
                    <span className="
                      absolute bottom-2 right-2
                      max-w-[calc(100%-16px)]
                      truncate rounded-lg
                      border border-white/15
                      bg-black/55 px-2 py-1
                      text-[9px] font-semibold
                      tracking-wide text-white/90
                      backdrop-blur-md
                    ">
                      PERSONALIZABLE
                    </span>
                  )}
                </div>

                {/* Información */}
                <div className="
                  flex min-h-[100px] w-full
                  flex-1 flex-col justify-between
                  p-3 sm:p-3.5
                ">
                  <div className="min-w-0">
                    <h3 className="
                      line-clamp-2 text-[13px]
                      font-semibold leading-snug
                      tracking-tight text-white/90
                      sm:text-sm
                    ">
                      {title}
                    </h3>

                    {description && (
                      <p className="
                        mt-1 line-clamp-1
                        text-[11px] leading-relaxed
                        text-white/35
                      ">
                        {description}
                      </p>
                    )}
                  </div>

                  <div className="
                    mt-3 flex items-center
                    justify-between gap-2
                  ">
                    <span className="
                      min-w-0 truncate whitespace-nowrap
                      text-sm font-semibold
                      tracking-tight text-white
                      sm:text-base
                    ">
                      {currency}{price}
                    </span>

                    <span className="
                      flex h-8 w-8 shrink-0
                      items-center justify-center
                      rounded-xl border
                      border-white/[0.09]
                      bg-white/[0.045]
                      text-white/65
                      transition-all duration-200
                      group-hover:border-[#a51f2b]/50
                      group-hover:bg-[#a51f2b]
                      group-hover:text-white
                    ">
                      <IconPlus size={16} stroke={2} />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default POSMenuItemCompactView;
