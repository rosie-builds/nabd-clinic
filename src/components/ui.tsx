import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { IconChevronLeft, IconChevronRight, IconX } from './icons';

/* ------------------------------------------------------------------ Buttons */
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'soft' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
};
export function Button({ variant = 'default', size = 'md', icon, children, className = '', ...props }: ButtonProps) {
  const cls = ['btn', variant !== 'default' ? `btn-${variant}` : '', size !== 'md' ? `btn-${size}` : '', className].filter(Boolean).join(' ');
  return (
    <button className={cls} {...props}>
      {icon}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button className={`icon-btn ${className}`} title={label} aria-label={label} {...props}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ Cards */
export function Card({ children, className = '', ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card ${className}`} {...rest}>{children}</div>;
}

export function CardHead({ title, sub, actions }: { title: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="card-head">
      <div>
        <h3>{title}</h3>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {actions}
    </div>
  );
}

export function Badge({ tone = 'badge-muted', dot = false, children }: { tone?: string; dot?: boolean; children: React.ReactNode }) {
  return <span className={`badge ${tone}`}>{dot ? <span className="dot" /> : null}{children}</span>;
}

export function Stat({ label, value, unit, foot, tone = '', icon }: { label: React.ReactNode; value: React.ReactNode; unit?: string; foot?: React.ReactNode; tone?: string; icon?: React.ReactNode }) {
  return (
    <div className={`stat ${tone}`}>
      <div className="stat-label">{icon}{label}</div>
      <div className="stat-value num">{value}{unit ? <span className="unit">{unit}</span> : null}</div>
      {foot ? <div className="stat-foot">{foot}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Forms */
export function Field({ label, hint, children, span }: { label?: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode; span?: boolean }) {
  return (
    <div className={`field ${span ? 'span-2' : ''}`}>
      {label ? <label>{label}</label> : null}
      {children}
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: React.ReactNode }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span>{label}</span>
    </label>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: Array<{ value: T; label: React.ReactNode }>; value: T; onChange: (value: T) => void }) {
  return (
    <div className="range-chips">
      {options.map((option) => (
        <button key={option.value} type="button" className={value === option.value ? 'on' : ''} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PillTabs<T extends string>({ options, value, onChange }: { options: Array<{ value: T; label: React.ReactNode; count?: number }>; value: T; onChange: (value: T) => void }) {
  return (
    <div className="pill-tabs">
      {options.map((option) => (
        <button key={option.value} type="button" className={value === option.value ? 'on' : ''} onClick={() => onChange(option.value)}>
          {option.label}{typeof option.count === 'number' ? ` · ${option.count}` : ''}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ items, value, onChange }: { items: Array<{ value: string; label: React.ReactNode }>; value: string; onChange: (value: string) => void }) {
  return (
    <div className="tabs">
      {items.map((item) => (
        <button key={item.value} type="button" className={value === item.value ? 'on' : ''} onClick={() => onChange(item.value)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Overlays */
export function Modal({ title, onClose, footer, children, width = 'normal' }: { title: React.ReactNode; onClose: () => void; footer?: React.ReactNode; children: React.ReactNode; width?: 'narrow' | 'normal' | 'wide' }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${width === 'wide' ? 'wide' : width === 'narrow' ? 'narrow' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{title}</h2>
          <IconButton label="close" onClick={onClose}><IconX /></IconButton>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Drawer({ title, onClose, children, footer }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className="drawer">
        <div className="modal-head">
          <h2>{title}</h2>
          <IconButton label="close" onClick={onClose}><IconX /></IconButton>
        </div>
        <div className="modal-body grow">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </aside>
    </>
  );
}

export function ConfirmDialog({ title, message, confirmLabel, cancelLabel, danger, busy, onConfirm, onCancel }: {
  title: string; message: React.ReactNode; confirmLabel: string; cancelLabel: string; danger?: boolean; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      width="narrow"
      footer={
        <>
          <Button onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
            {busy ? <span className="spinner" /> : null}{confirmLabel}
          </Button>
        </>
      }
    >
      <div style={{ color: 'var(--ink-2)' }}>{message}</div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ Misc */
export function EmptyState({ title, hint, icon, action }: { title: React.ReactNode; hint?: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <div className="title">{title}</div>
      {hint ? <div className="small">{hint}</div> : null}
      {action}
    </div>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} />;
}

export function Loading({ label }: { label?: string }) {
  return <div className="loading-block"><div className="row"><Spinner /><span className="muted small">{label || '…'}</span></div></div>;
}

const AVATAR_COLORS = ['#2456a6', '#0d9686', '#6446c9', '#b8781a', '#b23f78', '#4c6b8a', '#2f6bc4'];
export function Avatar({ name, color, size = 'md' }: { name: string; color?: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = String(name || '')
    .replace(/^د\.\s*/, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('');
  const bg = color || AVATAR_COLORS[Math.abs(hash(name)) % AVATAR_COLORS.length];
  return <span className={`avatar ${size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : ''}`} style={{ background: bg }}>{initials}</span>;
}

function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h << 5) - h + text.charCodeAt(i);
  return h;
}

export function Pagination({ page, pages, total, pageSize, onPage, onPageSize, label, perPageLabel }: {
  page: number; pages: number; total: number; pageSize: number;
  onPage: (page: number) => void; onPageSize: (size: number) => void;
  label: (from: number, to: number, total: number) => string; perPageLabel: string;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const numbers: number[] = [];
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  for (let i = start; i <= Math.min(pages, start + 4); i++) numbers.push(i);
  return (
    <div className="table-footer">
      <div>{label(from, to, total)}</div>
      <div className="row" style={{ gap: 12 }}>
        <label className="row small" style={{ gap: 6 }}>
          {perPageLabel}
          <select className="select" style={{ height: 30, width: 76 }} value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
            {[25, 50, 100, 200, 500].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <div className="pager">
          <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="previous"><IconChevronRight size={14} /></button>
          {numbers.map((n) => (
            <button key={n} type="button" className={n === page ? 'on' : ''} onClick={() => onPage(n)}>{n}</button>
          ))}
          <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="next"><IconChevronLeft size={14} /></button>
        </div>
      </div>
    </div>
  );
}

export function KeyValue({ items }: { items: Array<{ label: React.ReactNode; value: React.ReactNode }> }) {
  return (
    <dl className="kv">
      {items.map((item, index) => (
        <React.Fragment key={index}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ Toasts */
type Toast = { id: number; message: React.ReactNode; type: 'ok' | 'err' | 'info' };
const ToastContext = createContext<{ push: (message: React.ReactNode, type?: 'ok' | 'err' | 'info') => void }>({ push: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: React.ReactNode, type: 'ok' | 'err' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, type }]);
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4200);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type === 'ok' ? 'ok' : toast.type === 'err' ? 'err' : ''}`}>{toast.message}</div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
