import type { CatalogCategory } from '../../types/catalog'
import { formatCurrency } from '../../utils/formatCurrency'

type ProductFiltersProps = {
  categories: CatalogCategory[]
  selectedCategorySlugs: string[]
  baseCategorySlug: string | null
  categorySelectionLocked: boolean
  minPrice: number
  maxPrice: number
  selectedRatings: number[]
  onToggleCategory: (slug: string) => void
  onMinPriceChange: (value: number) => void
  onMaxPriceChange: (value: number) => void
  onToggleRating: (value: number) => void
  onClearAll: () => void
}

const RATING_OPTIONS = [4, 3, 2]

export const ProductFilters = ({
  categories,
  selectedCategorySlugs,
  baseCategorySlug,
  categorySelectionLocked,
  minPrice,
  maxPrice,
  selectedRatings,
  onToggleCategory,
  onMinPriceChange,
  onMaxPriceChange,
  onToggleRating,
  onClearAll,
}: ProductFiltersProps) => {
  return (
    <aside className="space-y-6 rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-900">Filters</h3>
        <button type="button" className="text-xs font-semibold text-brand-600 hover:text-brand-500" onClick={onClearAll}>
          Clear All
        </button>
      </div>

      <section className="space-y-3">
        <h4 className="text-sm font-semibold text-zinc-900">Category</h4>
        {categorySelectionLocked && (
          <p className="text-xs text-zinc-500">
            Category is locked by this collection route.
          </p>
        )}
        <div className="max-h-[260px] space-y-2 overflow-auto pr-1">
          {categories.map((category) => {
            const checked = selectedCategorySlugs.includes(category.slug)
            const isBase = baseCategorySlug === category.slug
            const disabled = isBase || categorySelectionLocked
            return (
              <label key={category.id} className="flex cursor-pointer items-center justify-between gap-3 text-sm text-zinc-700">
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => onToggleCategory(category.slug)}
                    className="h-4 w-4 rounded border-brand-300/60 text-brand-600 focus:ring-brand-300"
                  />
                  {category.name}
                </span>
                <span className="text-xs text-zinc-500">{category.productCount}</span>
              </label>
            )
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-sm font-semibold text-zinc-900">Price Range</h4>
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-xs text-zinc-500">Minimum</p>
            <input
              type="range"
              min={0}
              max={2000}
              step={10}
              value={minPrice}
              onChange={(event) => onMinPriceChange(Number(event.target.value))}
              className="w-full accent-brand-600"
            />
          </div>
          <div>
            <p className="mb-1 text-xs text-zinc-500">Maximum</p>
            <input
              type="range"
              min={0}
              max={2000}
              step={10}
              value={maxPrice}
              onChange={(event) => onMaxPriceChange(Number(event.target.value))}
              className="w-full accent-brand-600"
            />
          </div>
        </div>
        <p className="rounded-lg bg-brand-300/15 px-3 py-2 text-xs font-semibold text-brand-700">
          {formatCurrency(minPrice)} - {formatCurrency(maxPrice)}
        </p>
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-zinc-900">Rating</h4>
        {RATING_OPTIONS.map((rating) => (
          <label key={rating} className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={selectedRatings.includes(rating)}
              onChange={() => onToggleRating(rating)}
              className="h-4 w-4 rounded border-brand-300/60 text-brand-600 focus:ring-brand-300"
            />
            {'★'.repeat(rating)}
            {'☆'.repeat(5 - rating)} & up
          </label>
        ))}
      </section>
    </aside>
  )
}
