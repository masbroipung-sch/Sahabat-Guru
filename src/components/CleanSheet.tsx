import { FileText, History, Plus, Printer, Search, X } from './icons/SolarIconFamily';
import { ReactNode, useState } from 'react';

export interface CleanSheetHistoryItem {
  id: string;
  title: string;
  meta: string;
  status?: string;
  statusTone?: 'emerald' | 'indigo' | 'teal' | 'rose' | 'slate';
}

interface CleanSheetProps {
  /** History drawer label & items */
  historyLabel?: string;
  historyCount?: number;
  historyItems?: CleanSheetHistoryItem[];
  activeHistoryId?: string | null;
  onSelectHistory?: (id: string) => void;
  onCreateNew?: () => void;
  createLabel?: string;
  /** Optional quick strip inside history drawer */
  historyHeaderSlot?: ReactNode;
  /** Optional right-side quiet action buttons */
  actions?: ReactNode;
  /** Optional shortcut buttons for previewing Word/PDF */
  onPreviewWord?: () => void;
  onPreviewPdf?: () => void;
  /** Optional quiet bar above title (e.g., AI assist or quick schedule chips) */
  topBarSlot?: ReactNode;
  /** Centered calm editorial writing body */
  children: ReactNode;
  /** Optional extra class on paper canvas */
  maxWidthClass?: string;
}

const DOT_TONE: Record<NonNullable<CleanSheetHistoryItem['statusTone']>, string> = {
  emerald: 'bg-emerald-500',
  indigo: 'bg-indigo-500',
  teal: 'bg-[var(--acc)] dark:bg-[var(--acc-dark)]',
  rose: 'bg-rose-500',
  slate: 'bg-slate-400',
};

/**
 * Flowspace-inspired ultra-clean single-canvas editorial writing sheet.
 * Keeps the main area serene, uncluttered, and spacious while moving history/switching
 * into a calm slide-over frosted drawer.
 */
export function CleanSheet({
  historyLabel = 'Riwayat',
  historyCount,
  historyItems = [],
  activeHistoryId,
  onSelectHistory,
  onCreateNew,
  createLabel = 'Baru',
  historyHeaderSlot,
  actions,
  onPreviewWord,
  onPreviewPdf,
  topBarSlot,
  children,
  maxWidthClass = 'max-w-full',
}: CleanSheetProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState('');

  const count = historyCount ?? historyItems.length;
  const filtered = historyItems.filter((item) => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.meta.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-w-0 max-w-full space-y-3">
      {/* Minimal Utility Row */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 pb-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          {onSelectHistory && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="sg-btn-secondary inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] font-semibold sm:gap-2 sm:px-3.5 sm:text-[12.5px]"
            >
              <History className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.75} />
              <span>{historyLabel}</span>
              <span className="tabular-nums text-[#587078] dark:text-[#98AEB6]">({count})</span>
            </button>
          )}
          {onCreateNew && (
            <button
              type="button"
              onClick={onCreateNew}
              className="sg-btn-soft inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] font-semibold sm:px-3.5 sm:text-[12.5px]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{createLabel}</span>
            </button>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          {onPreviewWord && (
            <button
              type="button"
              onClick={onPreviewWord}
              className="sg-btn-secondary inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] font-semibold sm:px-3.5 sm:text-[12.5px]"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" strokeWidth={1.7} />
              <span>Word</span>
            </button>
          )}
          {onPreviewPdf && (
            <button
              type="button"
              onClick={onPreviewPdf}
              className="sg-btn-secondary inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] font-semibold sm:px-3.5 sm:text-[12.5px]"
            >
              <Printer className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.7} />
              <span>PDF</span>
            </button>
          )}
          {actions}
        </div>
      </div>

      {topBarSlot}

      {/* Calm Spacious Editorial Canvas (full width of container on all screens) */}
      <div className="sg-glass min-w-0 max-w-full overflow-hidden rounded-[22px] px-3.5 py-4 sm:px-6 sm:py-6 lg:px-7 lg:py-6">
        <div className={`min-w-0 w-full ${maxWidthClass}`}>{children}</div>
      </div>

      {/* Slide-Over Frosted History Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="sg-glass-drawer relative z-10 flex h-dvh w-full max-w-[360px] flex-col">
            <div className="flex items-center justify-between border-b border-[var(--acc)]/10 px-5 py-4 dark:border-white/10">
              <div>
                <h3 className="text-[15.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  {historyLabel}
                </h3>
                <p className="text-[12px] tabular-nums text-[#587078] dark:text-[#98AEB6]">
                  {count} tersimpan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup riwayat"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] hover:bg-white/70 dark:text-[#98AEB6] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-3 border-b border-[var(--acc)]/10 px-5 py-3.5 dark:border-white/10">
              <div className="sg-input flex h-9 items-center gap-2 rounded-full px-3.5">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.7} />
                <input
                  type="text"
                  value={drawerSearch}
                  onChange={(e) => setDrawerSearch(e.target.value)}
                  placeholder="Cari..."
                  className="w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
                />
              </div>
              {historyHeaderSlot}
              {onCreateNew && (
                <button
                  type="button"
                  onClick={() => {
                    onCreateNew();
                    setDrawerOpen(false);
                  }}
                  className="sg-glass-teal flex h-9 w-full items-center justify-center gap-1.5 rounded-full text-[12.5px] font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>{createLabel}</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3">
              {filtered.length === 0 ? (
                <p className="px-4 py-10 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                  Belum ada data tersimpan.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {filtered.map((item) => {
                    const active = activeHistoryId === item.id;
                    return (
                      <li key={item.id} className="py-1 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectHistory?.(item.id);
                            setDrawerOpen(false);
                          }}
                          className={`block w-full rounded-[12px] px-3.5 py-2.5 text-left transition-colors ${
                            active
                              ? 'bg-[var(--acc)]/[0.10] dark:bg-[var(--acc-dark)]/[0.16]'
                              : 'hover:bg-slate-50 dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`text-[13px] leading-snug break-words ${
                                active
                                  ? 'font-bold text-[#0B5E68] dark:text-[#EAF2F4]'
                                  : 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                              }`}
                            >
                              {item.title}
                            </p>
                            {item.status && (
                              <span
                                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                  DOT_TONE[item.statusTone || 'slate']
                                }`}
                                title={item.status}
                              />
                            )}
                          </div>
                          <p className="mt-1 break-words text-[11.5px] leading-relaxed tabular-nums text-[#587078] dark:text-[#98AEB6]">
                            {item.meta}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export interface SheetStep {
  id: number;
  label: string;
}

/** Minimal, calm clickable step bar for guiding teachers step-by-step */
export function StepBar({
  steps,
  currentStep,
  onStepChange,
}: {
  steps: SheetStep[];
  currentStep: number;
  onStepChange: (step: number) => void;
}) {
  return (
    <nav
      aria-label="Langkah pengisian"
      className="mb-5 min-w-0 border-b border-[var(--acc)]/[0.09] pb-3.5 dark:border-white/[0.08]"
    >
      {/* Mobile / Narrow WebView: equal-width compact stepper so all steps fit cleanly without clipping */}
      <div
        className="grid min-w-0 gap-1.5 sm:hidden"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, steps.length)}, minmax(0, 1fr))` }}
      >
        {steps.map((step) => {
          const isActive = step.id === currentStep;
          const isDone = step.id < currentStep;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onStepChange(step.id)}
              aria-current={isActive ? 'step' : undefined}
              className={`flex min-w-0 flex-col items-center justify-start gap-1 rounded-[12px] px-1.5 py-2 text-center transition-colors ${
                isActive
                  ? 'bg-[var(--acc)]/[0.11] font-bold text-[#0B5E68] dark:bg-[var(--acc-dark)]/20 dark:text-[#EAF2F4]'
                  : isDone
                    ? 'font-semibold text-[#334A52] hover:bg-[var(--acc)]/[0.06] dark:text-[#C8DCE2] dark:hover:bg-white/[0.06]'
                    : 'font-medium text-[#587078] hover:bg-[var(--acc)]/[0.05] dark:text-[#98AEB6] dark:hover:bg-white/[0.05]'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums transition-colors ${
                  isActive
                    ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)] dark:text-[#0E1619]'
                    : isDone
                      ? 'bg-emerald-600/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                      : 'bg-[var(--acc)]/[0.08] text-[#587078] dark:bg-white/[0.08] dark:text-[#98AEB6]'
                }`}
              >
                {step.id}
              </span>
              <span className="w-full break-words text-[10.5px] leading-tight">
                {step.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tablet / Desktop: inline horizontal stepper with connecting dividers */}
      <div className="hidden flex-wrap items-center gap-x-2 gap-y-2 sm:flex">
        {steps.map((step, idx) => {
          const isActive = step.id === currentStep;
          const isDone = step.id < currentStep;
          return (
            <div key={step.id} className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onStepChange(step.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-[12.5px] transition-colors ${
                  isActive
                    ? 'bg-[var(--acc)]/[0.11] font-bold text-[#0B5E68] dark:bg-[var(--acc-dark)]/20 dark:text-[#EAF2F4]'
                    : isDone
                      ? 'font-semibold text-[#334A52] hover:bg-[var(--acc)]/[0.06] dark:text-[#C8DCE2] dark:hover:bg-white/[0.06]'
                      : 'font-medium text-[#587078] hover:bg-[var(--acc)]/[0.05] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold tabular-nums transition-colors ${
                    isActive
                      ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)] dark:text-[#0E1619]'
                      : isDone
                        ? 'bg-emerald-600/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                        : 'bg-[var(--acc)]/[0.08] text-[#587078] dark:bg-white/[0.08] dark:text-[#98AEB6]'
                  }`}
                >
                  {step.id}
                </span>
                <span className="whitespace-nowrap">{step.label}</span>
              </button>
              {idx < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-px w-6 ${
                    isDone
                      ? 'bg-[var(--acc)]/45 dark:bg-[var(--acc-dark)]/45'
                      : 'bg-[var(--acc)]/[0.12] dark:bg-white/[0.12]'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}

/** Shared bottom action bar for guided step-by-step forms */
export function StepFooter({
  left,
  right,
}: {
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mt-6 flex min-w-0 flex-wrap items-center justify-between gap-2.5 border-t border-[var(--acc)]/[0.09] pt-4 dark:border-white/[0.08]">
      <div className="flex min-w-0 flex-wrap items-center gap-2">{left}</div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">{right}</div>
    </div>
  );
}

/** Shared hairline-separated section block for CleanSheet forms */
export function SheetSection({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-[var(--acc)]/[0.09] py-4 first:border-t-0 first:pt-1 dark:border-white/[0.08]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[13.5px] font-bold tracking-[-0.01em] text-[#1B2B31] dark:text-[#EAF2F4]">
            {title}
          </h3>
          {hint && (
            <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">{hint}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export const SHEET_FIELD_CLASS =
  'min-w-0 max-w-full w-full rounded-[12px] border border-transparent bg-[var(--acc)]/[0.045] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1B2B31] placeholder:text-[#587078]/70 transition-colors hover:bg-[var(--acc)]/[0.065] focus:border-[var(--acc)]/35 focus:bg-white/90 focus:outline-none dark:bg-white/[0.045] dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E] dark:hover:bg-white/[0.07] dark:focus:border-[var(--acc-dark)]/45 dark:focus:bg-[#162126]/90';

export const SHEET_TITLE_AREA_CLASS =
  'min-w-0 max-w-full w-full resize-none rounded-[14px] border border-[var(--acc)]/[0.12] bg-[var(--acc)]/[0.03] px-4 py-2.5 text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-[#1B2B31] placeholder:font-medium placeholder:text-[#587078]/55 transition-colors focus:border-[var(--acc)]/40 focus:bg-white/90 focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]/70 dark:focus:border-[var(--acc-dark)]/50 dark:focus:bg-[#162126]/90 sm:text-[16.5px]';

export const SHEET_META_SELECT_CLASS =
  'h-9 min-w-0 max-w-full rounded-[10px] border border-[var(--acc)]/14 bg-white/80 px-3 text-[13px] font-medium text-[#1B2B31] transition-colors focus:border-[var(--acc)]/45 focus:outline-none dark:border-white/12 dark:bg-white/[0.06] dark:text-[#EAF2F4]';
