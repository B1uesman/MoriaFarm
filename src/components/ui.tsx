import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGameStore } from '../store';

export function ProgressBar({
  current,
  steps,
  tone = 'gold',
}: {
  current: number;
  steps: number;
  tone?: 'gold' | 'teal';
}) {
  const percent = steps > 0 ? Math.round((current / steps) * 100) : 0;
  return (
    <div className={`progress progress-${tone}`} role="progressbar" aria-valuenow={percent}>
      <div className="progress-track">
        <div className="progress-fill" style={{ transform: `scaleX(${percent / 100})` }} />
        <div className="progress-notch" style={{ left: `${percent}%` }} />
      </div>
      <div className="progress-meta">
        <span>{percent}%</span>
        <span className="progress-steps">
          {current} / {steps} шагов
        </span>
      </div>
    </div>
  );
}

export function NumberField({
  value,
  onChange,
  min = 0,
  max = 9999,
  step = 1,
  suffix,
  label,
  compact,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  label?: string;
  compact?: boolean;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = Number(raw.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setText(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    setText(String(clamped));
    onChange(clamped);
  };

  return (
    <label className={`field${compact ? ' field-compact' : ''}`}>
      {label ? <span className="field-label">{label}</span> : null}
      <span className="field-control">
        <button
          type="button"
          className="step-btn"
          aria-label="Уменьшить"
          onClick={() => onChange(Math.max(min, value - step))}
        >
          −
        </button>
        <input
          className="field-input"
          inputMode="numeric"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit((event.target as HTMLInputElement).value);
          }}
        />
        {suffix ? <span className="field-suffix">{suffix}</span> : null}
        <button
          type="button"
          className="step-btn"
          aria-label="Увеличить"
          onClick={() => onChange(Math.min(max, value + step))}
        >
          +
        </button>
      </span>
    </label>
  );
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
}) {
  return (
    <label className="slider">
      {label ? (
        <span className="field-label">
          {label}
          <b>{value}</b>
        </span>
      ) : null}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onPointerDown={onClose} role="presentation">
      <section
        className={`modal stone-frame${wide ? ' modal-wide' : ''}`}
        role="dialog"
        aria-label={title}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p className="muted">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

export function Toasts() {
  const toast = useGameStore((s) => s.toast);
  const clearToast = useGameStore((s) => s.clearToast);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => clearToast(), 3600);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [toast, clearToast]);

  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.tone}`} role="status">
      <span className="toast-rune">ᛝ</span>
      <span>{toast.text}</span>
    </div>
  );
}

export function RuneBadge({ rune, tone }: { rune: string; tone?: 'teal' | 'gold' }) {
  return <span className={`rune-badge${tone ? ` rune-${tone}` : ''}`}>{rune}</span>;
}
