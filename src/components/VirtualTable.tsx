import React, { useCallback, useRef, useState } from 'react';
import { EmptyState, Loading } from './ui';

export type Column<T> = {
  key: string;
  header: React.ReactNode;
  width?: string;
  render: (row: T) => React.ReactNode;
  align?: 'start' | 'end' | 'center';
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => number | string;
  onRowClick?: (row: T) => void;
  maxHeight?: number;
  rowHeight?: number;
  loading?: boolean;
  emptyTitle?: React.ReactNode;
  emptyHint?: React.ReactNode;
  emptyAction?: React.ReactNode;
};

/**
 * Table that only paints the rows inside the viewport, so pages of 500 rows
 * (and long scroll positions) stay smooth. Falls back to plain rows when the
 * list is short.
 */
export function VirtualTable<T>({
  columns, rows, rowKey, onRowClick, maxHeight = 620, rowHeight = 56, loading, emptyTitle, emptyHint, emptyAction,
}: Props<T>) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(maxHeight);
  const virtual = rows.length > 40;
  const overscan = 6;
  const start = virtual ? Math.max(0, Math.floor(scrollTop / rowHeight) - overscan) : 0;
  const count = virtual ? Math.ceil(viewport / rowHeight) + overscan * 2 : rows.length;
  const visible = virtual ? rows.slice(start, start + count) : rows;
  const template = columns.map((column) => column.width || 'minmax(0, 1fr)').join(' ');

  const onScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    setScrollTop((event.target as HTMLDivElement).scrollTop);
  }, []);

  const measure = useCallback((node: HTMLDivElement | null) => {
    if (node) setViewport(node.clientHeight || maxHeight);
  }, [maxHeight]);

  if (loading) return <Loading />;
  if (!rows.length) {
    return <EmptyState title={emptyTitle || '—'} hint={emptyHint} action={emptyAction} />;
  }

  return (
    <div className="vt" ref={(node) => { scroller.current = node; measure(node); }} style={{ maxHeight }} onScroll={onScroll}>
      <div className="vt-head" style={{ gridTemplateColumns: template }}>
        {columns.map((column) => (
          <div key={column.key} className="vt-th" style={{ textAlign: column.align === 'end' ? 'end' : column.align === 'center' ? 'center' : 'start' }}>
            {column.header}
          </div>
        ))}
      </div>
      <div className="vt-body" style={{ height: rows.length * rowHeight }}>
        <div style={{ transform: `translateY(${start * rowHeight}px)` }}>
          {visible.map((row) => (
            <div
              key={rowKey(row)}
              className={`vt-row ${onRowClick ? 'clickable' : ''}`}
              style={{ gridTemplateColumns: template, height: rowHeight }}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((column) => (
                <div key={column.key} className="vt-td" style={{ textAlign: column.align === 'end' ? 'end' : column.align === 'center' ? 'center' : 'start' }}>
                  {column.render(row)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
