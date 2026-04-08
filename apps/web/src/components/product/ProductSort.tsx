import type { SortOption } from '../../utils/filterProducts'

type ProductSortProps = {
  value: SortOption
  onChange: (value: SortOption) => void
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'featured', label: 'Featured' },
  { value: 'best-selling', label: 'Best Selling' },
  { value: 'a-z', label: 'A-Z' },
  { value: 'z-a', label: 'Z-A' },
  { value: 'price-low-high', label: 'Price: Low-High' },
  { value: 'price-high-low', label: 'Price: High-Low' },
  { value: 'newest', label: 'Newest' },
]

export const ProductSort = ({ value, onChange }: ProductSortProps) => {
  return (
    <label className="inline-flex items-center gap-2 text-sm font-medium text-zinc-700">
      Sort:
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as SortOption)}
        className="rounded-lg border border-brand-300/45 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-brand-300/50 focus:ring-2"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
