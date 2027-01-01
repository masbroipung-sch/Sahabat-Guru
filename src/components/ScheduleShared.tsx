import { EventCategory } from '../types';

/**
 * Soft pastel tokens for Calendar, Agenda, and To-do (Zero Orange/Amber/Yellow policy).
 */
export interface PastelTone {
  bg: string;
  text: string;
  dot: string;
  border: string;
}

export const CATEGORY_PASTEL: Record<EventCategory, PastelTone> = {
  'agenda-sekolah': {
    bg: 'bg-emerald-50/90 dark:bg-emerald-500/15',
    text: 'text-emerald-800 dark:text-emerald-200',
    dot: '#10B981',
    border: 'border-emerald-200/70 dark:border-emerald-400/25',
  },
  'jadwal-mengajar': {
    bg: 'bg-cyan-50/90 dark:bg-[var(--acc-dark)]/16',
    text: 'text-[#0B5E68] dark:text-[#7CE0EA]',
    dot: '#0F7682',
    border: 'border-cyan-200/70 dark:border-[var(--acc-dark)]/30',
  },
  'tugas-pribadi': {
    bg: 'bg-indigo-50/90 dark:bg-indigo-500/16',
    text: 'text-indigo-800 dark:text-indigo-200',
    dot: '#6366F1',
    border: 'border-indigo-200/70 dark:border-indigo-400/25',
  },
  'tenggat-administrasi': {
    bg: 'bg-sky-50/90 dark:bg-sky-500/15',
    text: 'text-sky-800 dark:text-sky-200',
    dot: '#0284C7',
    border: 'border-sky-200/70 dark:border-sky-400/25',
  },
  'hari-libur': {
    bg: 'bg-rose-50/90 dark:bg-rose-500/15',
    text: 'text-rose-800 dark:text-rose-200',
    dot: '#E11D48',
    border: 'border-rose-200/70 dark:border-rose-400/25',
  },
  'kegiatan-khusus': {
    bg: 'bg-violet-50/90 dark:bg-violet-500/16',
    text: 'text-violet-800 dark:text-violet-200',
    dot: '#7C3AED',
    border: 'border-violet-200/70 dark:border-violet-400/25',
  },
};

export function UnderlineTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  className = '',
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>;
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`sg-no-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-slate-200/65 p-1 dark:bg-white/[0.07] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] leading-none transition-all ${
              isActive
                ? 'bg-white font-semibold text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                : 'font-medium text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`tabular-nums text-[11px] ${
                  isActive
                    ? 'text-[var(--acc)]/80 dark:text-[var(--acc-ink-dark)]/80'
                    : 'text-[#587078]/75 dark:text-[#98AEB6]/75'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
