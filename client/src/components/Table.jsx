import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import EmptyState from './EmptyState.jsx';
import Loader from './Loader.jsx';

const alignClasses = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

export default function Table({
  columns = [],
  data = [],
  keyField = '_id',
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There is no data to display yet.',
  emptyAction,
  sortBy,
  sortOrder = 'asc',
  onSort,
  onRowClick,
  caption,
  className = '',
}) {
  if (loading) {
    return (
      <div
        className={`flex min-h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-xs ${className}`}
      >
        <Loader size="md" showLabel label="Loading table data..." />
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        className={className}
      />
    );
  }

  const handleSortClick = (columnKey) => {
    if (!onSort) return;
    const nextOrder =
      sortBy === columnKey && sortOrder === 'asc' ? 'desc' : 'asc';
    onSort(columnKey, nextOrder);
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs ${className}`}
    >
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          {caption && <caption className="sr-only">{caption}</caption>}

          <thead className="bg-slate-50/90">
            <tr>
              {columns.map((column) => {
                const isSorted = sortBy === column.key;
                const ariaSort = column.sortable
                  ? isSorted
                    ? sortOrder === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  : undefined;

                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={ariaSort}
                    className={`px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 ${
                      alignClasses[column.align] || alignClasses.left
                    } ${column.headerClassName || ''}`}
                  >
                    {column.sortable && onSort ? (
                      <button
                        type="button"
                        onClick={() => handleSortClick(column.key)}
                        className="inline-flex items-center gap-1.5 font-semibold text-slate-600 transition-colors hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer"
                      >
                        <span>{column.header}</span>
                        {isSorted ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 bg-white">
            {data.map((row, rowIndex) => {
              const rowKey = row[keyField] ?? row.id ?? rowIndex;
              const isClickable = Boolean(onRowClick);

              return (
                <tr
                  key={rowKey}
                  onClick={isClickable ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    isClickable
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  tabIndex={isClickable ? 0 : undefined}
                  className={`transition-colors ${
                    isClickable
                      ? 'cursor-pointer hover:bg-indigo-50/50 focus-visible:bg-indigo-50/70 focus-visible:outline-none'
                      : 'hover:bg-slate-50/70'
                  }`}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`whitespace-nowrap px-5 py-4 text-sm text-slate-700 ${
                        alignClasses[column.align] || alignClasses.left
                      } ${column.className || ''}`}
                    >
                      {column.render
                        ? column.render(row[column.key], row, rowIndex)
                        : row[column.key]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
