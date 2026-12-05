import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  if (totalItems === 0) return null

  const start = (page - 1) * pageSize + 1
  const end = Math.min(totalItems, page * pageSize)

  const pages = []
  for (let i = 1; i <= totalPages; i += 1) {
    if (
      i === 1 ||
      i === totalPages ||
      (i >= page - 1 && i <= page + 1)
    ) {
      pages.push(i)
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...')
    }
  }

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/[.08] pt-5 text-xs text-grey">
      <p>
        Showing <strong className="text-white">{start}</strong>–
        <strong className="text-white">{end}</strong> of{' '}
        <strong className="text-white">{totalItems}</strong>
      </p>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 font-bold text-white transition hover:border-red disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="size-3.5" />
            Prev
          </button>

          {pages.map((item, idx) =>
            item === '...' ? (
              <span key={`ellipsis-${idx}`} className="px-2 text-grey">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                aria-current={item === page ? 'page' : undefined}
                className={`grid size-8 place-items-center rounded-full border font-bold transition cursor-pointer ${
                  item === page
                    ? 'border-red bg-red text-white shadow-[0_0_16px_rgba(229,9,47,.3)]'
                    : 'border-white/15 bg-card text-white/80 hover:border-red'
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 font-bold text-white transition hover:border-red disabled:opacity-35 cursor-pointer"
          >
            Next
            <ChevronRight className="size-3.5" />
          </button>
        </nav>
      )}
    </div>
  )
}
