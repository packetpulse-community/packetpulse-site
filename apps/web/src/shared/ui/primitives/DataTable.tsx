"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/shared/utils/cn";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { Select } from "./Select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./Table";

export interface DataTableColumn<T> {
  field: string;
  header: string;
  render?: (value: unknown, row: T) => React.ReactNode;
  sortable?: boolean;
  /** The key fact of a row: shown first, as the card title, when the table becomes stacked cards below 768 px. Defaults to the first column. */
  primary?: boolean;
}

type SortOrder = "asc" | "desc";

interface DataTableBaseProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  isLoading?: boolean;
  rowKey?: (row: T, index: number) => string;
  hideSearch?: boolean;
  /** Accessible name of the table (rendered as a hidden caption). */
  caption?: string;
  /** Extra active filters shown as removable chips next to the search chip, with "Clear all". */
  filters?: DataTableFilter[];
  onRemoveFilter?: (id: string) => void;
  onClearFilters?: () => void;
  /**
   * Keeps search, sort and page size when the person returns from a detail page (Document 2 section 10:
   * "the filter state is kept when returning"). Stored per tab in sessionStorage under this key.
   */
  stateKey?: string;
}

export interface DataTableFilter {
  id: string;
  /** For example "Role: Admin". */
  label: string;
}

interface DataTableServerProps<T> extends DataTableBaseProps<T> {
  serverSide: true;
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number, pageSize: number) => void;
  onSort?: (field: string, order: SortOrder) => void;
  onSearch?: (term: string) => void;
  sortField?: string;
  sortOrder?: SortOrder;
}

interface DataTableClientProps<T> extends DataTableBaseProps<T> {
  serverSide?: false;
}

export type DataTableProps<T> = DataTableServerProps<T> | DataTableClientProps<T>;

const PAGE_SIZE_OPTIONS = [
  { value: "5", label: "5" },
  { value: "10", label: "10" },
  { value: "25", label: "25" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
];

function getFieldValue<T>(row: T, field: string): unknown {
  return (row as Record<string, unknown>)[field];
}

function getPageNumbers(currentPage: number, totalPages: number): (number | "...")[] {
  const maxButtons = 5;
  if (totalPages <= maxButtons) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "...")[] = [1];
  let start = Math.max(2, currentPage - 1);
  let end = Math.min(totalPages - 1, currentPage + 1);
  if (start === 2) end = Math.min(4, totalPages - 1);
  if (end === totalPages - 1) start = Math.max(2, totalPages - 3);
  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push("...");
  pages.push(totalPages);
  return pages;
}

export function DataTable<T>(props: DataTableProps<T>) {
  const { columns, data, isLoading = false, rowKey, hideSearch = false, caption, filters = [], onRemoveFilter, onClearFilters, stateKey } = props;
  const serverSide = props.serverSide === true;

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(10);
  const [localSortField, setLocalSortField] = useState("");
  const [localSortOrder, setLocalSortOrder] = useState<SortOrder>("asc");

  // Keep search, sort and page size for this tab so a detail page and Back return to the same view.
  const storageName = stateKey ? `pp-table:${stateKey}` : null;
  const restored = useRef(false);
  useEffect(() => {
    if (!storageName || restored.current) return;
    restored.current = true;
    try {
      const raw = sessionStorage.getItem(storageName);
      if (!raw) return;
      const saved = JSON.parse(raw) as { search?: string; sortField?: string; sortOrder?: SortOrder; pageSize?: number };
      if (typeof saved.search === "string") setSearchTerm(saved.search);
      if (!serverSide) {
        if (typeof saved.sortField === "string") setLocalSortField(saved.sortField);
        if (saved.sortOrder === "asc" || saved.sortOrder === "desc") setLocalSortOrder(saved.sortOrder);
        if (typeof saved.pageSize === "number") setLocalPageSize(saved.pageSize);
      }
    } catch {
      /* storage can be blocked: the table still works without it */
    }
  }, [storageName, serverSide]);
  useEffect(() => {
    if (!storageName || !restored.current) return;
    try {
      sessionStorage.setItem(
        storageName,
        JSON.stringify({ search: searchTerm, sortField: localSortField, sortOrder: localSortOrder, pageSize: localPageSize }),
      );
    } catch {
      /* ignore */
    }
  }, [storageName, searchTerm, localSortField, localSortOrder, localPageSize]);

  // Latest onSearch kept in a ref so the effect below only re-fires when the
  // debounced search text actually changes, not on every parent re-render
  // (the callback prop is a fresh closure each render).
  const onSearchRef = useRef(serverSide ? props.onSearch : undefined);
  onSearchRef.current = serverSide ? props.onSearch : undefined;

  useEffect(() => {
    onSearchRef.current?.(debouncedSearch);
  }, [debouncedSearch]);

  const filteredSorted = useMemo(() => {
    if (serverSide) return data;
    let result = data;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter((row) =>
        Object.values(row as Record<string, unknown>).join(" ").toLowerCase().includes(term),
      );
    }
    if (localSortField) {
      result = [...result].sort((a, b) => {
        const av = getFieldValue(a, localSortField);
        const bv = getFieldValue(b, localSortField);
        if (typeof av === "string" && typeof bv === "string") {
          return localSortOrder === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
        }
        const an = Number(av) || 0;
        const bn = Number(bv) || 0;
        return localSortOrder === "asc" ? an - bn : bn - an;
      });
    }
    return result;
  }, [serverSide, data, searchTerm, localSortField, localSortOrder]);

  const page = serverSide ? props.page : localPage;
  const pageSize = serverSide ? props.pageSize : localPageSize;
  const totalItems = serverSide ? props.totalItems : filteredSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const sortField = serverSide ? props.sortField ?? "" : localSortField;
  const sortOrder = serverSide ? props.sortOrder ?? "asc" : localSortOrder;

  const currentData = serverSide ? data : filteredSorted.slice((localPage - 1) * localPageSize, localPage * localPageSize);

  function handleSort(field: string) {
    const nextOrder: SortOrder = field === sortField && sortOrder === "asc" ? "desc" : "asc";
    if (serverSide) {
      props.onSort?.(field, nextOrder);
    } else {
      setLocalSortField(field);
      setLocalSortOrder(nextOrder);
    }
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    if (serverSide) {
      props.onPageChange(nextPage, pageSize);
    } else {
      setLocalPage(nextPage);
    }
  }

  function handlePageSizeChange(value: string) {
    const size = parseInt(value, 10);
    if (serverSide) {
      props.onPageChange(1, size);
    } else {
      setLocalPageSize(size);
      setLocalPage(1);
    }
  }

  const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);

  const sortable = (c: DataTableColumn<T>) => c.sortable !== false;
  const primary = columns.find((c) => c.primary) ?? columns[0]!;
  const rest = columns.filter((c) => c !== primary);
  const sortedColumn = columns.find((c) => c.field === sortField);
  const sortText = sortedColumn ? `Sorted by ${sortedColumn.header}, ${sortOrder === "asc" ? "ascending" : "descending"}.` : "Not sorted. Choose a column heading to sort.";
  const hasFilters = !!searchTerm || filters.length > 0;
  const cell = (column: DataTableColumn<T>, row: T) =>
    column.render ? column.render(getFieldValue(row, column.field), row) : (getFieldValue(row, column.field) as React.ReactNode);

  function clearAll() {
    setSearchTerm("");
    if (!serverSide) setLocalPage(1);
    onClearFilters?.();
  }

  const empty = (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-text-secondary">
      <p>{hasFilters ? "No records match the filters you set." : "No records found"}</p>
      {hasFilters && (
        <button
          type="button"
          onClick={clearAll}
          className="min-h-10 rounded-grove-control border border-control px-3 font-medium text-text hover:bg-surface-subtle [@media(pointer:coarse)]:min-h-11"
        >
          Clear filters
        </button>
      )}
    </div>
  );

  return (
    <div className="rounded-grove-card border border-border bg-surface">
      <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
        {hideSearch ? (
          <div />
        ) : (
          <div className="relative w-full md:w-64">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search..."
              aria-label="Search table"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!serverSide) setLocalPage(1);
              }}
              className="h-10 w-full rounded-grove-control border border-control bg-surface pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-[3px] focus:ring-ring [@media(pointer:coarse)]:h-11"
            />
          </div>
        )}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Show</span>
          <Select value={String(pageSize)} options={PAGE_SIZE_OPTIONS} onChange={handlePageSizeChange} className="w-20" />
          <span>entries</span>
        </div>
      </div>

      {/* Active filters as removable chips, with Clear all (section 10). The sort is stated in text. */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 text-sm text-text-secondary">
        <p role="status" aria-live="polite">
          {sortText}
        </p>
        {hasFilters && (
          <ul aria-label="Active filters" className="flex flex-wrap items-center gap-2">
            {searchTerm && (
              <li>
                <FilterChip label={`Search: ${searchTerm}`} onRemove={() => setSearchTerm("")} />
              </li>
            )}
            {filters.map((f) => (
              <li key={f.id}>
                <FilterChip label={f.label} onRemove={() => onRemoveFilter?.(f.id)} />
              </li>
            ))}
            <li>
              <button type="button" onClick={clearAll} className="min-h-8 rounded-grove-control px-2 font-medium text-primary-text underline underline-offset-4">
                Clear all
              </button>
            </li>
          </ul>
        )}
      </div>

      {/* From 768 px: a table. */}
      <div className="hidden md:block">
        <Table aria-label={caption}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((column) => (
                <TableHead
                  key={column.field}
                  scope="col"
                  aria-sort={sortField === column.field ? (sortOrder === "asc" ? "ascending" : "descending") : sortable(column) ? "none" : undefined}
                >
                  {sortable(column) ? (
                    <button
                      type="button"
                      onClick={() => handleSort(column.field)}
                      className="flex min-h-8 items-center gap-1 rounded-grove-tag uppercase tracking-wider hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus"
                    >
                      <span>{column.header}</span>
                      {sortField === column.field ? (
                        sortOrder === "asc" ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 opacity-40" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <span>{column.header}</span>
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: pageSize }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  {columns.map((column) => (
                    <TableCell key={column.field}>
                      <div className="h-4 animate-pulse rounded-grove-tag bg-muted" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : currentData.length > 0 ? (
              currentData.map((row, index) => (
                <TableRow key={rowKey ? rowKey(row, index) : index}>
                  {columns.map((column) => (
                    <TableCell key={column.field}>{cell(column, row)}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="whitespace-normal p-0">
                  {empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Below 768 px: stacked cards, key fact first (Document 2 section 7). */}
      <div className="md:hidden">
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-hidden="true">
            {Array.from({ length: Math.min(pageSize, 3) }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-grove-card bg-muted" />
            ))}
          </div>
        ) : currentData.length > 0 ? (
          <ul aria-label={caption} className="flex flex-col gap-3 p-4">
            {currentData.map((row, index) => (
              <li key={rowKey ? rowKey(row, index) : index} className="flex flex-col gap-2 rounded-grove-card border border-border bg-surface p-4">
                <div className="text-card-title text-text [overflow-wrap:anywhere]">{cell(primary, row)}</div>
                <dl className="grid grid-cols-[minmax(0,8rem)_1fr] gap-x-3 gap-y-1.5 text-small">
                  {rest.map((column) => (
                    <div key={column.field} className="contents">
                      <dt className="text-text-secondary">{column.header}</dt>
                      <dd className="min-w-0 [overflow-wrap:anywhere]">{cell(column, row)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          empty
        )}
      </div>

      <div className="flex flex-col items-center justify-between gap-3 border-t border-border p-4 sm:flex-row">
        <p className="text-sm text-muted-foreground tabular-nums">
          Showing {from} to {to} of {totalItems.toLocaleString("en-IN")} entries
        </p>
        <div role="group" aria-label="Pagination" className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handlePageChange(page - 1)}
            disabled={page === 1}
            aria-label="Previous page"
            className="grid min-h-10 min-w-10 place-items-center rounded-grove-control border border-control text-text-secondary hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          {getPageNumbers(page, totalPages).map((p, i) =>
            p === "..." ? (
              <span key={`ellipsis-${i}`} className="px-2 text-sm text-muted-foreground">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => handlePageChange(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  "min-h-10 min-w-10 rounded-grove-control border px-3 text-sm tabular-nums [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
                  p === page ? "border-primary bg-primary text-primary-foreground" : "border-control bg-surface text-text hover:bg-surface-subtle",
                )}
              >
                {p}
              </button>
            ),
          )}
          <button
            type="button"
            onClick={() => handlePageChange(page + 1)}
            disabled={page === totalPages}
            aria-label="Next page"
            className="grid min-h-10 min-w-10 place-items-center rounded-grove-control border border-control text-text-secondary hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-grove-pill border border-border bg-surface-subtle py-0.5 pl-3 pr-1 text-xs font-medium text-text">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${label}`}
        className="grid h-6 w-6 place-items-center rounded-full hover:bg-border focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </span>
  );
}
