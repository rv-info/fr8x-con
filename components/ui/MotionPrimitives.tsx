'use client';

import React, { useState, useEffect, useRef, useLayoutEffect, useCallback, ReactNode } from 'react';
import { Heart, Search, X, Check, AlertCircle, ExternalLink } from 'lucide-react';

// ── 1. Toggle Squash ─────────────────────────────────────────────────────────
export interface SquashToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}

export function SquashToggle({ checked, onChange, label, disabled = false, id }: SquashToggleProps) {
  const [squashing, setSquashing] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const handleClick = () => {
    if (disabled) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setSquashing(true);
    onChange(!checked);
    timerRef.current = window.setTimeout(() => setSquashing(false), 220);
  };

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={handleClick}
      className={`ui-toggle-squash ${checked ? 'is-on' : ''} ${squashing ? 'is-squashing' : ''}`}
    >
      <span className="ui-toggle-squash-thumb" aria-hidden="true" />
    </button>
  );
}

// ── 2. Hold to Confirm (Destructive / Irreversible Actions) ──────────────────
export interface HoldToConfirmButtonProps {
  label: string;
  holdingLabel?: string;
  durationMs?: number;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  className?: string;
}

export function HoldToConfirmButton({
  label,
  holdingLabel = 'Keep holding…',
  durationMs = 1000,
  onConfirm,
  disabled = false,
  className = '',
}: HoldToConfirmButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const confirmedRef = useRef(false);

  const cancel = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
    confirmedRef.current = false;
  }, []);

  useEffect(() => cancel, [cancel]);

  const start = () => {
    if (disabled || holding) return;
    confirmedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        if (!confirmedRef.current) {
          confirmedRef.current = true;
          setHolding(false);
          setProgress(0);
          void onConfirm();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') cancel();
      }}
      className={`ui-hold-confirm btn-destructive ${className}`.trim()}
      aria-label={`${label} (hold to confirm)`}
    >
      <span
        className="ui-hold-confirm-fill"
        style={{ transform: `scaleX(${progress})` }}
        aria-hidden="true"
      />
      <span className="ui-hold-confirm-label">{holding ? holdingLabel : label}</span>
    </button>
  );
}

// ── 3. Magnetic Button (Desktop Fine-Pointer Only, max 3px) ──────────────────
export interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  maxOffset?: number;
}

export function MagneticButton({
  children,
  maxOffset = 3,
  className = '',
  onPointerMove,
  onPointerLeave,
  ...rest
}: MagneticButtonProps) {
  const innerRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e);
    if (e.pointerType !== 'mouse' || rest.disabled || !innerRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = Math.max(-maxOffset, Math.min(maxOffset, ((e.clientX - rect.left) / rect.width - 0.5) * maxOffset * 2));
    const dy = Math.max(-maxOffset, Math.min(maxOffset, ((e.clientY - rect.top) / rect.height - 0.5) * maxOffset * 2));
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (innerRef.current) innerRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (innerRef.current) innerRef.current.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <button
      {...rest}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`ui-magnetic ${className}`.trim()}
    >
      <span ref={innerRef} className="ui-magnetic-inner">
        {children}
      </span>
    </button>
  );
}

// ── 4. Tab Pill Glide ────────────────────────────────────────────────────────
export interface GlideTabItem {
  id: string;
  label: string;
  count?: number;
}

export function GlidingTabs({
  items,
  activeId,
  onChange,
  ariaLabel = 'Tabs',
}: {
  items: GlideTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);

  const measure = useCallback(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return;
    const activeEl = list.querySelector<HTMLButtonElement>(`[data-tab-id="${activeId}"]`);
    if (!activeEl) return;
    pill.style.width = `${activeEl.offsetWidth}px`;
    pill.style.transform = `translateX(${activeEl.offsetLeft}px)`;
  }, [activeId]);

  useLayoutEffect(() => {
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && listRef.current) ro.observe(listRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, items.length]);

  return (
    <div ref={listRef} role="tablist" aria-label={ariaLabel} className="ui-tab-glide-list">
      <span ref={pillRef} className="ui-tab-glide-pill" aria-hidden="true" />
      {items.map((item) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            data-tab-id={item.id}
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={`ui-tab-glide-btn transparent ${selected ? 'is-selected' : ''}`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && <span className="ui-tab-glide-count">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ── 5. Skeleton Handoff ──────────────────────────────────────────────────────
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
}: {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`ui-skeleton-handoff ${loading ? 'is-loading' : 'is-ready'}`}>
      {loading ? skeleton : children}
    </div>
  );
}

// ── 6. Button to Progress ────────────────────────────────────────────────────
export type ProgressActionState = 'IDLE' | 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'ERROR' | 'READY_TO_OPEN';

export function ProgressActionButton({
  state,
  idleLabel,
  pendingLabel = 'Uploading…',
  processingLabel = 'Processing…',
  successLabel = 'Completed',
  errorLabel = 'Retry',
  openLabel = 'Open File',
  progress,
  onClick,
  onOpen,
  disabled = false,
}: {
  state: ProgressActionState;
  idleLabel: string;
  pendingLabel?: string;
  processingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  openLabel?: string;
  progress?: number;
  onClick: () => void;
  onOpen?: () => void;
  disabled?: boolean;
}) {
  const busy = state === 'PENDING' || state === 'PROCESSING';
  const clamped = typeof progress === 'number' ? Math.max(0, Math.min(100, progress)) : null;

  let text = idleLabel;
  if (state === 'PENDING') text = clamped !== null ? `${pendingLabel} ${Math.round(clamped)}%` : pendingLabel;
  if (state === 'PROCESSING') text = processingLabel;
  if (state === 'SUCCESS') text = successLabel;
  if (state === 'ERROR') text = errorLabel;
  if (state === 'READY_TO_OPEN') text = openLabel;

  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={state === 'READY_TO_OPEN' && onOpen ? onOpen : onClick}
      className={`ui-btn-progress state-${state.toLowerCase()}`}
    >
      {clamped !== null && busy && (
        <span
          className="ui-btn-progress-bar"
          style={{ transform: `scaleX(${clamped / 100})` }}
          aria-hidden="true"
        />
      )}
      <span className="ui-btn-progress-content">
        {state === 'SUCCESS' && <Check size={13} aria-hidden="true" />}
        {state === 'ERROR' && <AlertCircle size={13} aria-hidden="true" />}
        {state === 'READY_TO_OPEN' && <ExternalLink size={13} aria-hidden="true" />}
        <span>{text}</span>
      </span>
    </button>
  );
}

// ── 7. Origin-Aware Menu ─────────────────────────────────────────────────────
export function OriginMenu({
  open,
  onClose,
  origin = 'top right',
  children,
}: {
  open: boolean;
  onClose: () => void;
  origin?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div ref={ref} role="menu" className="ui-origin-menu" style={{ transformOrigin: origin }}>
      {children}
    </div>
  );
}

// ── 8. Search Expand ─────────────────────────────────────────────────────────
export function ExpandableSearch({
  value,
  onChange,
  placeholder = 'Search…',
  ariaLabel = 'Search',
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [expanded, setExpanded] = useState(Boolean(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (expanded) inputRef.current?.focus();
  }, [expanded]);

  return (
    <div className={`ui-search-expand ${expanded || value ? 'is-expanded' : ''}`}>
      <button
        type="button"
        aria-label={expanded ? 'Close search' : ariaLabel}
        onClick={() => {
          if (expanded && !value) setExpanded(false);
          else setExpanded(true);
        }}
        className="ui-search-expand-trigger"
      >
        <Search size={14} aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="ui-search-expand-input"
      />
      {(expanded || value) && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('');
            setExpanded(false);
          }}
          className="ui-search-expand-clear"
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

// ── 9. Velocity Tilt (For Existing Draggable Items Only) ─────────────────────
export function VelocityTiltItem({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const lastX = useRef<number | null>(null);
  const lastTime = useRef<number>(0);

  const reset = () => {
    lastX.current = null;
    if (ref.current) ref.current.style.transform = 'rotate(0deg)';
  };

  return (
    <div
      ref={ref}
      className={`ui-velocity-tilt ${className}`.trim()}
      onDrag={(e) => {
        if (!e.clientX || !ref.current) return;
        const now = performance.now();
        if (lastX.current !== null && now - lastTime.current > 0) {
          const velocity = (e.clientX - lastX.current) / (now - lastTime.current);
          const angle = Math.max(-3, Math.min(3, velocity * 4));
          ref.current.style.transform = `rotate(${angle.toFixed(2)}deg)`;
        }
        lastX.current = e.clientX;
        lastTime.current = now;
      }}
      onDragEnd={reset}
      onPointerUp={reset}
    >
      {children}
    </div>
  );
}

// ── 10. Liquid Heart (Feed Likes / Favorites) ────────────────────────────────
export function LiquidHeartButton({
  active,
  onToggle,
  count,
  label = 'Like',
}: {
  active: boolean;
  onToggle: () => void;
  count?: number;
  label?: string;
}) {
  const [popping, setPopping] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={() => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
        setPopping(true);
        onToggle();
        timerRef.current = window.setTimeout(() => setPopping(false), 320);
      }}
      className={`ui-liquid-heart ${active ? 'is-active' : ''} ${popping ? 'is-popping' : ''}`}
    >
      <Heart size={15} fill={active ? 'currentColor' : 'none'} aria-hidden="true" />
      {count !== undefined && <span>{count}</span>}
    </button>
  );
}
