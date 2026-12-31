'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronRight as ChevronRightIcon,
  AlertTriangle,
  Inbox,
  Columns,
} from 'lucide-react';

export type TableDensity = 'compact' | 'comfortable' | 'expanded';

export interface EnterpriseColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string | number;
  render: (row: T, index: number) => React.ReactNode;
}

export interface EnterpriseFilterOption<T> {
  label: string;
  value: string;
  predicate: (row: T) => boolean;
}

export interface EnterpriseBulkAction<T> {
  label: string;
  variant?: 'primary' | 'danger' | 'secondary';
  icon?: React.ReactNode;
  onClick: (rows: T[]) => void;
}

export interface EnterpriseDataTableProps<T> {
  title?: string;
  subtitle?: string;
  data: T[];
  columns: EnterpriseColumn<T>[];
  getRowId: (row: T) => string;
  searchPlaceholder?: string;
  searchAccessor?: (row: T) => string;
  filterOptions?: EnterpriseFilterOption<T>[];
  selectable?: boolean;
  isRowSelectable?: (row: T) => boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  bulkActions?: EnterpriseBulkAction<T>[];
  renderRowActions?: (row: T) => React.ReactNode;
  renderExpandedRow?: (row: T) => React.ReactNode;
  exportFilename?: string;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  defaultPageSize?: number;
  storageKey?: string;
  toolbarRight?: React.ReactNode;
  serverMode?: boolean;
  serverPage?: number;
  serverTotalRows?: number;
  onServerPageChange?: (page: number) => void;
  onServerPageSizeChange?: (pageSize: number) => void;
  onServerSearchChange?: (search: string) => void;
  onServerSortChange?: (sortKey: string | null, sortDirection: 'asc' | 'desc') => void;
}

const DENSITY_PADDING: Record<TableDensity, string> = {
  compact: '1px 6px',
  comfortable: '4px 8px',
  expanded: '8px 10px',
};

const DENSITY_ROW_HEIGHT: Record<TableDensity, string> = {
  compact: '20px',
  comfortable: '26px',
  expanded: '34px',
};

export function formatEnterpriseDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatEnterpriseINR(amount?: number | string | null): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function EnterpriseDataTable<T extends Record<string, any>>({
  title,
  subtitle,
  data,
  columns,
  getRowId,
  searchPlaceholder = 'Search records...',
  searchAccessor,
  filterOptions,
  selectable = false,
  isRowSelectable = () => true,
  selectedIds: controlledSelectedIds,
  onSelectionChange,
  bulkActions,
  renderRowActions,
  renderExpandedRow,
  exportFilename,
  loading = false,
  error = null,
  emptyMessage = 'No matching records found.',
  defaultPageSize = 25,
  storageKey,
  toolbarRight,
  serverMode = false,
  serverPage,
  serverTotalRows,
  onServerPageChange,
  onServerPageSizeChange,
  onServerSearchChange,
  onServerSortChange,
}: EnterpriseDataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [density, setDensity] = useState<TableDensity>('compact');
  const [internalSelected, setInternalSelected] = useState<string[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [hiddenCols, setHiddenCols] = useState<string[]>([]);
  const [isColsMenuOpen, setIsColsMenuOpen] = useState(false);

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      const savedDensity = localStorage.getItem(`${storageKey}:density`) as TableDensity | null;
      if (savedDensity && ['compact', 'comfortable', 'expanded'].includes(savedDensity)) {
        setDensity(savedDensity);
      }
      const savedSize = Number(localStorage.getItem(`${storageKey}:pageSize`));
      if (!serverMode && [10, 25, 50, 100].includes(savedSize)) {
        setPageSize(savedSize);
      }
      const savedHidden = localStorage.getItem(`${storageKey}:hiddenCols`);
      if (savedHidden) {
        const parsed = JSON.parse(savedHidden);
        if (Array.isArray(parsed)) setHiddenCols(parsed);
      }
    } catch {
      // ignore storage failures
    }
  }, [storageKey, serverMode]);

  const toggleColumnVisibility = (key: string) => {
    setHiddenCols((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      if (storageKey && typeof window !== 'undefined') {
        try {
          localStorage.setItem(`${storageKey}:hiddenCols`, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols.includes(c.key)),
    [columns, hiddenCols]
  );

  const handleDensityChange = (next: TableDensity) => {
    setDensity(next);
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.setItem(`${storageKey}:density`, next);
      } catch {}
    }
  };

  const handlePageSizeChange = (next: number) => {
    setPageSize(next);
    setPage(1);
    if (serverMode) onServerPageSizeChange?.(next);
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.setItem(`${storageKey}:pageSize`, String(next));
      } catch {}
    }
  };

  const selectedIds = controlledSelectedIds ?? internalSelected;
  const setSelectedIds = (ids: string[]) => {
    if (onSelectionChange) onSelectionChange(ids);
    else setInternalSelected(ids);
  };

  const filtered = useMemo(() => {
    if (serverMode) return data;
    let rows = data;
    if (filterOptions && activeFilter !== 'ALL') {
      const opt = filterOptions.find((f) => f.value === activeFilter);
      if (opt) rows = rows.filter(opt.predicate);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter((row) => {
        if (searchAccessor) return searchAccessor(row).toLowerCase().includes(q);
        return JSON.stringify(row).toLowerCase().includes(q);
      });
    }
    return rows;
  }, [serverMode, data, filterOptions, activeFilter, search, searchAccessor]);

  const sorted = useMemo(() => {
    if (serverMode) return filtered;
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      const va = col.sortValue ? col.sortValue(a) : (a[sortKey] ?? '');
      const vb = col.sortValue ? col.sortValue(b) : (b[sortKey] ?? '');
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      if (sa < sb) return sortDir === 'asc' ? -1 : 1;
      if (sa > sb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return copy;
  }, [serverMode, filtered, sortKey, sortDir, columns]);

  const rowCount = serverMode ? (serverTotalRows ?? data.length) : sorted.length;
  const totalPages = Math.max(1, Math.ceil(rowCount / pageSize));
  const safePage = Math.min(serverMode ? (serverPage ?? page) : page, totalPages);
  const paged = useMemo(() => {
    if (serverMode) return data;
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [serverMode, data, sorted, safePage, pageSize]);

  useEffect(() => {
    if (serverMode) {
      const timeout = window.setTimeout(() => onServerSearchChange?.(search.trim()), 250);
      return () => window.clearTimeout(timeout);
    }
    setPage(1);
  }, [search, activeFilter, serverMode, onServerSearchChange]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      const next = sortDir === 'asc' ? 'desc' : 'asc';
      setSortDir(next);
      if (serverMode) onServerSortChange?.(key, next);
    } else {
      setSortKey(key);
      setSortDir('asc');
      if (serverMode) onServerSortChange?.(key, 'asc');
    }
  };

  const handleExportCsv = () => {
    if (!exportFilename) return;
    const colsToExport = visibleColumns.length > 0 ? visibleColumns : columns;
    const header = colsToExport.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(',');
    const lines = sorted.map((row) =>
      colsToExport
        .map((c) => {
          const val = c.exportValue ? c.exportValue(row) : (row[c.key] ?? '');
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectableOnPage = paged.filter(isRowSelectable).map(getRowId);
  const allOnPageSelected =
    selectableOnPage.length > 0 && selectableOnPage.every((id) => selectedIds.includes(id));

  const selectedRows = useMemo(
    () => data.filter((r) => selectedIds.includes(getRowId(r))),
    [data, selectedIds, getRowId]
  );

  const cellPad = DENSITY_PADDING[density];
  const rowHeight = DENSITY_ROW_HEIGHT[density];

  return (
    <div className="gf-card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {(title || subtitle) && (
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            background: '#FFFFFF',
          }}
        >
          <div>
            {title && (
              <h2 style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: '#0F172A' }}>
                {title}
              </h2>
            )}
            {subtitle && (
              <p style={{ margin: '2px 0 0', fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B' }}>{subtitle}</p>
            )}
          </div>
          {toolbarRight}
        </div>
      )}

      {/* Spreadsheet Control Toolbar */}
      <div
        style={{
          padding: '10px 14px',
          background: '#F8FAFC',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 320px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
            <Search
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '14px',
                height: '14px',
                color: '#64748B',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="gf-input"
              style={{ width: '100%', paddingLeft: '30px', height: '32px', fontSize: 'var(--fr8x-font-size, 13px)' }}
            />
          </div>

          {filterOptions && filterOptions.length > 0 && (
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              className="gf-select"
              style={{ height: '32px', padding: '0 10px', fontSize: 'var(--fr8x-font-size, 13px)', minWidth: '140px' }}
              aria-label="Filter records"
            >
              <option value="ALL">All Records ({rowCount})</option>
              {filterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {selectedRows.length > 0 &&
            bulkActions?.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => action.onClick(selectedRows)}
                className="gf-btn"
                style={{
                  height: '30px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  background:
                    action.variant === 'danger'
                      ? '#DC2626'
                      : action.variant === 'primary'
                        ? '#0F4C81'
                        : '#FFFFFF',
                  color: action.variant === 'secondary' ? '#1E293B' : '#FFFFFF',
                  borderColor: action.variant === 'secondary' ? '#CBD5E1' : 'transparent',
                }}
              >
                {action.icon}
                <span>
                  {action.label} ({selectedRows.length})
                </span>
              </button>
            ))}

          {/* Density Selector */}
          <div
            role="group"
            aria-label="Table density"
            style={{
              display: 'inline-flex',
              border: '1px solid #CBD5E1',
              borderRadius: '7px',
              overflow: 'hidden',
              background: '#FFFFFF',
            }}
          >
            {(['compact', 'comfortable', 'expanded'] as TableDensity[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDensityChange(d)}
                style={{
                  padding: '4px 8px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: density === d ? 700 : 500,
                  background: density === d ? '#0F4C81' : 'transparent',
                  color: density === d ? '#FFFFFF' : '#475569',
                  border: 'none',
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Column Visibility Selector */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsColsMenuOpen((o) => !o)}
              className="gf-btn gf-btn-secondary"
              style={{ height: '30px', fontSize: 'var(--fr8x-font-size, 13px)' }}
              title="Show / hide table columns"
            >
              <Columns style={{ width: '13px', height: '13px' }} />
              <span>Columns</span>
            </button>
            {isColsMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '34px',
                  zIndex: 50,
                  background: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '8px',
                  boxShadow: 'none',
                  padding: '8px 10px',
                  minWidth: '190px',
                  maxHeight: '260px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                {columns.map((c) => (
                  <label
                    key={c.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      color: '#1E293B',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenCols.includes(c.key)}
                      disabled={!hiddenCols.includes(c.key) && visibleColumns.length <= 1}
                      onChange={() => toggleColumnVisibility(c.key)}
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {exportFilename && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="gf-btn gf-btn-secondary"
              style={{ height: '30px', fontSize: 'var(--fr8x-font-size, 13px)' }}
              title="Export visible records to CSV"
            >
              <Download style={{ width: '13px', height: '13px' }} />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Body */}
      <div style={{ width: '100%', overflowX: 'auto', maxHeight: '640px', overflowY: 'auto' }}>
        {error ? (
          <div
            style={{
              padding: '32px 20px',
              textAlign: 'center',
              color: '#991B1B',
              background: '#FEF2F2',
              fontSize: 'var(--fr8x-font-size, 13px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertTriangle style={{ width: '22px', height: '22px' }} />
            <span>{error}</span>
          </div>
        ) : loading ? (
          <div style={{ padding: '36px 20px', textAlign: 'center', color: '#64748B', fontSize: 'var(--fr8x-font-size, 13px)' }}>
            Loading authoritative Supabase records…
          </div>
        ) : paged.length === 0 ? (
          <div
            style={{
              padding: '40px 20px',
              textAlign: 'center',
              color: '#64748B',
              fontSize: 'var(--fr8x-font-size, 13px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Inbox style={{ width: '24px', height: '24px', color: '#94A3B8' }} />
            <span>{emptyMessage}</span>
          </div>
        ) : (
          <table className="gf-table gf-excel-20" style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #E2E5E9' }}>
            <thead>
              <tr style={{ height: '20px' }}>
                {selectable && (
                  <th style={{ width: '28px', height: '20px', textAlign: 'center', padding: '1px 4px', borderRight: '1px solid #E2E5E9', borderBottom: '1px solid #E2E5E9', fontSize: 'var(--fr8x-font-size, 13px)', background: '#F4F6F8' }}>
                    <input
                      type="checkbox"
                      aria-label="Select all rows on page"
                      checked={allOnPageSelected}
                      onChange={(e) => {
                        if (e.target.checked) {
                          const next = Array.from(new Set([...selectedIds, ...selectableOnPage]));
                          setSelectedIds(next);
                        } else {
                          setSelectedIds(selectedIds.filter((id) => !selectableOnPage.includes(id)));
                        }
                      }}
                    />
                  </th>
                )}
                {renderExpandedRow && <th style={{ width: '24px', height: '20px', padding: '1px 4px', borderRight: '1px solid #E2E5E9', borderBottom: '1px solid #E2E5E9', background: '#F4F6F8' }} />}
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    style={{
                      textAlign: col.align || 'left',
                      width: col.width,
                      height: '20px',
                      padding: '1px 6px',
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      background: '#F4F6F8',
                      color: '#1E293B',
                      borderRight: '1px solid #E2E5E9',
                      borderBottom: '1px solid #E2E5E9',
                      cursor: col.sortable ? 'pointer' : 'default',
                      userSelect: 'none',
                    }}
                    onClick={() => col.sortable && toggleSort(col.key)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <span>{col.label}</span>
                      {col.sortable &&
                        (sortKey === col.key ? (
                          sortDir === 'asc' ? (
                            <ArrowUp style={{ width: '11px', height: '11px', color: '#0F4C81' }} />
                          ) : (
                            <ArrowDown style={{ width: '11px', height: '11px', color: '#0F4C81' }} />
                          )
                        ) : (
                          <ArrowUpDown style={{ width: '10px', height: '10px', color: '#94A3B8' }} />
                        ))}
                    </span>
                  </th>
                ))}
                {renderRowActions && (
                  <th style={{ textAlign: 'right', height: '20px', padding: '1px 6px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, whiteSpace: 'nowrap', background: '#F4F6F8', color: '#1E293B', borderBottom: '1px solid #E2E5E9' }}>
                    ACTIONS
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {paged.map((row, idx) => {
                const rowId = getRowId(row);
                const isSelected = selectedIds.includes(rowId);
                const isExpanded = Boolean(expandedIds[rowId]);
                const rowDisabled = !isRowSelectable(row);

                return (
                  <React.Fragment key={rowId}>
                    <tr
                      style={{
                        height: rowHeight,
                        background: isSelected ? '#EFF6FF' : idx % 2 === 1 ? '#FAFBFC' : '#FFFFFF',
                      }}
                    >
                      {selectable && (
                        <td style={{ textAlign: 'center', padding: '1px 4px', height: rowHeight, borderRight: '1px solid #E2E5E9', borderBottom: '1px solid #E2E5E9' }}>
                          <input
                            type="checkbox"
                            disabled={rowDisabled}
                            aria-label={`Select row ${rowId}`}
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedIds([...selectedIds, rowId]);
                              } else {
                                setSelectedIds(selectedIds.filter((id) => id !== rowId));
                              }
                            }}
                          />
                        </td>
                      )}
                      {renderExpandedRow && (
                        <td style={{ textAlign: 'center', padding: '1px 4px', height: rowHeight, borderRight: '1px solid #E2E5E9', borderBottom: '1px solid #E2E5E9' }}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIds((prev) => ({ ...prev, [rowId]: !prev[rowId] }))
                            }
                            aria-label="Toggle row details"
                            style={{ color: '#475569', display: 'inline-flex', alignItems: 'center', minWidth: '18px', minHeight: '18px', justifyContent: 'center' }}
                          >
                            {isExpanded ? (
                              <ChevronDown style={{ width: '12px', height: '12px' }} />
                            ) : (
                              <ChevronRightIcon style={{ width: '12px', height: '12px' }} />
                            )}
                          </button>
                        </td>
                      )}
                      {visibleColumns.map((col) => (
                        <td
                          key={col.key}
                          style={{
                            textAlign: col.align || 'left',
                            padding: cellPad,
                            height: rowHeight,
                            fontSize: 'var(--fr8x-font-size, 13px)',
                            lineHeight: '16px',
                            verticalAlign: 'middle',
                            borderRight: '1px solid #E2E5E9',
                            borderBottom: '1px solid #E2E5E9',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {col.render(row, (safePage - 1) * pageSize + idx)}
                        </td>
                      ))}
                      {renderRowActions && (
                        <td
                          style={{
                            textAlign: 'right',
                            padding: cellPad,
                            height: rowHeight,
                            fontSize: 'var(--fr8x-font-size, 13px)',
                            whiteSpace: 'nowrap',
                            verticalAlign: 'middle',
                            borderBottom: '1px solid #E2E5E9',
                          }}
                        >
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            {renderRowActions(row)}
                          </div>
                        </td>
                      )}
                    </tr>
                    {renderExpandedRow && isExpanded && (
                      <tr>
                        <td
                          colSpan={
                            visibleColumns.length +
                            (selectable ? 1 : 0) +
                            (renderRowActions ? 1 : 0) +
                            1
                          }
                          style={{
                            background: '#F8FAFC',
                            padding: '12px 16px',
                            borderBottom: '1px solid #E2E8F0',
                          }}
                        >
                          {renderExpandedRow(row)}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination & Status Footer */}
      <div
        style={{
          padding: '8px 14px',
          background: '#F8FAFC',
          borderTop: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: 'var(--fr8x-font-size, 13px)',
          color: '#475569',
        }}
      >
        <div>
          Showing{' '}
          <strong>{sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong>–
          <strong>{Math.min(safePage * pageSize, rowCount)}</strong> of{' '}
          <strong>{rowCount}</strong> records
          {!serverMode && sorted.length !== data.length ? ` (filtered from ${data.length})` : ''}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              className="gf-select"
              style={{ height: '26px', padding: '0 6px', fontSize: 'var(--fr8x-font-size, 13px)' }}
            >
              {[10, 25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              const next = Math.max(1, safePage - 1);
              setPage(next);
              if (serverMode) onServerPageChange?.(next);
            }}
            className="gf-btn gf-btn-secondary"
            style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
          >
            <ChevronLeft style={{ width: '13px', height: '13px' }} />
          </button>
          <span>
            Page <strong>{safePage}</strong> / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              const next = Math.min(totalPages, safePage + 1);
              setPage(next);
              if (serverMode) onServerPageChange?.(next);
            }}
            className="gf-btn gf-btn-secondary"
            style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
          >
            <ChevronRight style={{ width: '13px', height: '13px' }} />
          </button>
        </div>
      </div>
    </div>
  );
}
