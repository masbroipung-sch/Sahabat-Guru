import { ArrowUpRight, Check } from '../icons/SolarIconFamily';
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { DS_ICON } from '../../styles/tokens';

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

/* ---------------- GLASS SURFACE (Tables, Forms, Dense Data) ---------------- */
interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div' | 'article';
  padded?: boolean;
}

export function Surface({
  as: Tag = 'section',
  padded = false,
  className,
  children,
  ...props
}: SurfaceProps) {
  return (
    <Tag
      className={cx(
        'ds-surface rounded-2xl',
        padded && 'p-5',
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

/* ---------------- GLASS PANEL (Airy Modern Card) ---------------- */
interface GlassPanelProps extends HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div' | 'article' | 'aside';
  variant?: 'default' | 'interactive' | 'ai';
  padded?: boolean;
}

export function GlassPanel({
  as: Tag = 'section',
  variant = 'default',
  padded = false,
  className,
  children,
  ...props
}: GlassPanelProps) {
  const materialClass =
    variant === 'interactive'
      ? 'sg-glass-interactive'
      : variant === 'ai'
        ? 'sg-ai-panel'
        : 'sg-glass';
  return (
    <Tag
      className={cx(materialClass, padded && 'p-5', className)}
      {...props}
    >
      {children}
    </Tag>
  );
}

/* ---------------- SECTION HEADER ---------------- */
interface SectionHeaderProps {
  title: string;
  meta?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  showActionIcon?: boolean;
  variant?: 'card' | 'glass' | 'canvas';
  className?: string;
}

export function SectionHeader({
  title,
  meta,
  actionLabel,
  onAction,
  showActionIcon = true,
  variant = 'card',
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cx(
        'flex items-center justify-between gap-4',
        variant === 'card' && 'border-b border-[var(--acc)]/10 px-5 py-4 dark:border-white/10',
        variant === 'glass' && 'border-b border-[var(--acc)]/10 px-5 py-4 dark:border-white/10',
        variant === 'canvas' && 'border-b border-[var(--acc)]/12 pb-3 dark:border-white/10',
        className
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2 className="text-[15.5px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
            {title}
          </h2>
          {typeof meta === 'string' ? (
            <span className="text-[12px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
              {meta}
            </span>
          ) : null}
        </div>
        {meta && typeof meta !== 'string' ? <div className="mt-1.5">{meta}</div> : null}
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] text-[12.5px] font-semibold text-[var(--acc)] transition-colors hover:text-[var(--acc-strong)] hover:underline dark:text-[var(--acc-dark)] dark:hover:text-[#37B7C5]"
        >
          <span>{actionLabel}</span>
          {showActionIcon && (
            <ArrowUpRight size={DS_ICON.size.sm} strokeWidth={DS_ICON.stroke.regular} />
          )}
        </button>
      )}
    </div>
  );
}

/* ---------------- BUTTON ---------------- */
type ButtonVariant =
  | 'primary'
  | 'coral'
  | 'secondary'
  | 'subtle'
  | 'ghost'
  | 'ai'
  | 'hero'
  | 'heroGhost';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const BUTTON_VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'sg-glass-teal text-white',
  coral:
    'sg-glass-teal text-white',
  secondary:
    'border border-white/80 bg-white/80 text-[#1B2B31] shadow-[0_2px_8px_rgba(15,52,60,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md hover:border-[var(--acc)]/30 hover:bg-white dark:border-white/12 dark:bg-[#162126]/85 dark:text-[#EAF2F4] dark:shadow-none dark:hover:border-[var(--acc-dark)]/35 dark:hover:bg-[#1E2C32]',
  subtle:
    'border border-white/75 bg-white/60 text-[#334A52] backdrop-blur-md hover:border-[var(--acc)]/30 hover:bg-[var(--acc)]/10 hover:text-[var(--acc)] dark:border-white/10 dark:bg-white/6 dark:text-[#C8DCE2] dark:hover:border-[var(--acc-dark)]/35 dark:hover:bg-[var(--acc-dark)]/15 dark:hover:text-[var(--acc-ink-dark)]',
  ghost:
    'bg-transparent text-[#587078] hover:bg-white/75 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]',
  ai:
    'border border-cyan-300/65 bg-cyan-50/80 text-[var(--acc)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md hover:border-[var(--acc)]/40 hover:bg-cyan-100/85 dark:border-[var(--acc-dark)]/35 dark:bg-[var(--acc-dark)]/16 dark:text-[var(--acc-ink-dark)] dark:hover:bg-[var(--acc-dark)]/25',
  hero:
    'border border-white/90 bg-white/90 text-[var(--acc)] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.2)] backdrop-blur-md hover:bg-white hover:shadow-[0_10px_22px_-6px_rgba(0,0,0,0.25)] dark:bg-white/92 dark:text-[var(--acc-strong)]',
  heroGhost:
    'border border-white/35 bg-white/15 text-white backdrop-blur-md hover:border-white/55 hover:bg-white/25',
};

const BUTTON_SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'h-[34px] px-3.5 text-[12.5px] gap-1.5 rounded-full',
  md: 'h-[38px] px-4.5 text-[13px] gap-1.5 rounded-full',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-all duration-150 disabled:pointer-events-none disabled:opacity-50',
        BUTTON_VARIANT_STYLES[variant],
        BUTTON_SIZE_STYLES[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    />
  );
}

/* ---------------- ICON BUTTON ---------------- */
interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export function IconButton({
  label,
  className,
  type = 'button',
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#587078] transition-all duration-150 hover:bg-white/85 hover:text-[var(--acc)] hover:shadow-xs dark:text-[#98AEB6] dark:hover:bg-white/12 dark:hover:text-[var(--acc-ink-dark)]',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ---------------- CATEGORY DOT ---------------- */
export function CategoryDot({
  color,
  size = 'sm',
  ring = false,
  className,
}: {
  color: string;
  size?: 'xs' | 'sm' | 'md';
  ring?: boolean;
  className?: string;
}) {
  const dim = size === 'xs' ? 'h-1 w-1' : size === 'sm' ? 'h-1.5 w-1.5' : 'h-2.5 w-2.5';
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-block shrink-0 rounded-full',
        dim,
        ring && 'ring-4 ring-white/80 dark:ring-[#162126]/85',
        className
      )}
      style={{ backgroundColor: color }}
    />
  );
}

/* ---------------- CHECKBOX CONTROL ---------------- */
export function CheckboxControl({
  checked = false,
  label,
  onToggle,
  className,
}: {
  checked?: boolean;
  label: string;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={cx(
        'flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-[6px] border backdrop-blur-sm transition-colors',
        checked
          ? 'border-[var(--acc)] bg-[var(--acc)] text-white shadow-[0_2px_6px_rgba(15,118,130,0.28)] dark:border-[var(--acc-dark)] dark:bg-[var(--acc-dark)]'
          : 'border-[var(--acc)]/25 bg-white/80 text-transparent hover:border-[var(--acc)] hover:bg-[var(--acc)]/15 dark:border-white/20 dark:bg-[#131D22]/85 dark:hover:border-[var(--acc-dark)] dark:hover:bg-[var(--acc-dark)]/18',
        className
      )}
    >
      <Check size={DS_ICON.size.xs} strokeWidth={2.4} />
    </button>
  );
}

/* ---------------- PROGRESS BAR ---------------- */
export function ProgressBar({
  value,
  max = 100,
  className,
}: {
  value: number;
  max?: number;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx(
        'h-[6px] w-20 overflow-hidden rounded-full bg-[var(--acc)]/12 ring-1 ring-black/5 backdrop-blur-sm dark:bg-white/10 dark:ring-white/10 sm:w-28',
        className
      )}
    >
      <div
        className="h-full rounded-full bg-[var(--acc)] transition-[width] duration-300 dark:bg-[var(--acc-dark)]"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
