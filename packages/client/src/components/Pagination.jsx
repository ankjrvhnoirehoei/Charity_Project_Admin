import React from 'react';

/**
 * Pagination props:
 * - page (current)
 * - total (total items)
 * - limit (items per page)
 * - onChange(newPage)
 */
export default function Pagination({ page = 1, total = 0, limit = 20, onChange = () => {} }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let p = start; p <= end; p++) pages.push(p);

  return (
    <div className="flex items-center gap-2 mt-4">
      <button
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        className="px-3 py-1 bg-white border rounded disabled:opacity-50"
      >
        Prev
      </button>

      {start > 1 && <span className="px-2">...</span>}

      {pages.map(p => (
        <button
          key={p}
          onClick={() => onChange(p)}
          className={`px-3 py-1 border rounded ${p === page ? 'bg-slate-800 text-white' : 'bg-white'}`}
        >
          {p}
        </button>
      ))}

      {end < totalPages && <span className="px-2">...</span>}

      <button
        onClick={() => onChange(Math.min(totalPages, page + 1))}
        disabled={page >= totalPages}
        className="px-3 py-1 bg-white border rounded disabled:opacity-50"
      >
        Next
      </button>

      <div className="ml-4 text-sm text-slate-600">Page {page} / {totalPages}</div>
    </div>
  );
}
