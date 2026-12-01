/**
 * Paginação - Design System Amara NZero
 */

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  disabled?: boolean;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  disabled,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const btn =
    'px-3 py-1.5 text-sm rounded-md border border-grey-medium/40 text-brand-black dark:text-white ' +
    'hover:bg-card-bg dark:hover:bg-grey-dark/30 disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-gray-600 dark:text-gray-300">
      <div className="flex items-center gap-2">
        <span>
          {first}–{last} de {total.toLocaleString('pt-BR')}
        </span>
        {onPageSizeChange && (
          <select
            className="ml-2 rounded-md border border-grey-medium/40 bg-white dark:bg-gray-800 px-2 py-1"
            value={pageSize}
            disabled={disabled}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Itens por página"
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n} por página
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button className={btn} disabled={disabled || page <= 1} onClick={() => onPageChange(1)} aria-label="Primeira página">
          «
        </button>
        <button className={btn} disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
          Anterior
        </button>
        <span className="px-2">
          Página {page} de {totalPages}
        </span>
        <button className={btn} disabled={disabled || page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Próxima
        </button>
        <button
          className={btn}
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          aria-label="Última página"
        >
          »
        </button>
      </div>
    </div>
  );
}
