type StarRatingProps = {
  rating: number
  sizeClassName?: string
  textClassName?: string
  showValue?: boolean
}

const StarIcon = ({ filled, sizeClassName }: { filled: boolean; sizeClassName: string }) => (
  <svg viewBox="0 0 24 24" className={sizeClassName} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7">
    <path d="M12 3.8l2.5 5.1 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.8z" />
  </svg>
)

export const StarRating = ({
  rating,
  sizeClassName = 'h-4 w-4',
  textClassName = 'text-xs text-zinc-600',
  showValue = true,
}: StarRatingProps) => {
  return (
    <div className="inline-flex items-center gap-1.5 text-amber-500">
      <div className="inline-flex items-center gap-0.5">
        {Array.from({ length: 5 }).map((_, index) => (
          <StarIcon
            key={`star-${index + 1}`}
            sizeClassName={sizeClassName}
            filled={rating >= index + 1 - 0.4}
          />
        ))}
      </div>
      {showValue && <span className={textClassName}>{rating.toFixed(1)}</span>}
    </div>
  )
}
