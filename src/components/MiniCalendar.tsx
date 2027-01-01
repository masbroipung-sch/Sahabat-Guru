import { ArrowUpRight, ChevronLeft, ChevronRight } from './icons/SolarIconFamily';
import { useState } from 'react';
import { EVENT_CATEGORIES } from '../constants/navigation';
import { ENTRY_TYPE_LABEL, getDayHolidayInfo } from '../data/educationCalendar';
import { CalendarEvent, TodoItem } from '../types';
import {
  formatShortDate,
  getMonthGridDays,
  INDONESIAN_DAYS_MON_FIRST,
  INDONESIAN_MONTHS,
  shiftMonth,
  TODAY_ISO,
} from '../utils/date';

interface MiniCalendarProps {
  events: CalendarEvent[];
  todos: TodoItem[];
  selectedDate?: string;
  onSelectDate?: (dateIso: string) => void;
  onOpenFullCalendar?: (selectedDate?: string) => void;
  showAgendaPreview?: boolean;
  compact?: boolean;
}

export function MiniCalendar({
  events,
  todos,
  selectedDate: controlledDate,
  onSelectDate,
  onOpenFullCalendar,
  showAgendaPreview = true,
  compact = false,
}: MiniCalendarProps) {
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(11);
  const [internalDate, setInternalDate] = useState(TODAY_ISO);

  const selectedDate = controlledDate ?? internalDate;

  const handleSelectDate = (iso: string) => {
    setInternalDate(iso);
    onSelectDate?.(iso);
  };

  const days = getMonthGridDays(viewYear, viewMonth);

  const getItemsForDate = (iso: string) => {
    const dayEvents = events.filter((e) => e.date === iso);
    const linkedTodoIds = new Set(dayEvents.map((e) => e.linkedTodoId).filter(Boolean));
    const todoOnly = todos
      .filter((t) => !t.completed && t.dueDate === iso && !linkedTodoIds.has(t.id))
      .map((t) => ({
        id: `todo-${t.id}`,
        title: t.title,
        category: t.category,
        time: t.dueTime || 'Tenggat',
        isTodo: true,
      }));
    const normalizedEvents = dayEvents.map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      time: e.startTime === '00:00' && e.endTime === '23:59' ? 'Seharian' : e.startTime,
      isTodo: false,
    }));
    return [...normalizedEvents, ...todoOnly];
  };

  const selectedItems = getItemsForDate(selectedDate);
  const selectedHoliday = getDayHolidayInfo(selectedDate);

  const handlePrev = () => {
    const next = shiftMonth(viewYear, viewMonth, -1);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleNext = () => {
    const next = shiftMonth(viewYear, viewMonth, 1);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  return (
    <section
      aria-label="Kalender mini"
      className={`sg-glass rounded-[20px] ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      {/* Month Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
          {INDONESIAN_MONTHS[viewMonth]}, {viewYear}
        </h3>
        <div className="inline-flex overflow-hidden rounded-full border border-white/80 bg-white/75 shadow-[0_2px_8px_rgba(15,52,60,0.06)] backdrop-blur-md dark:border-white/12 dark:bg-[#162126]/75">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Bulan sebelumnya"
            className="flex h-7 w-7 items-center justify-center rounded-l-full text-[#587078] transition-colors hover:bg-white hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.65} />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Bulan berikutnya"
            className="sg-glass-teal flex h-7 w-7 items-center justify-center rounded-r-full border-0 text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.65} />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="mb-2 grid grid-cols-7 text-center">
        {INDONESIAN_DAYS_MON_FIRST.map((day, idx) => (
          <span
            key={day}
            className={`text-[11px] font-semibold ${
              idx === 6
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-[var(--acc)] dark:text-[var(--acc-dark)]'
            }`}
          >
            {day}
          </span>
        ))}
      </div>

      {/* Date Grid */}
      <div className="grid grid-cols-7 gap-y-1">
        {days.map((d) => {
          const dayItems = getItemsForDate(d.iso);
          const hInfo = getDayHolidayInfo(d.iso);
          const uniqueColors = Array.from(
            new Set([
              ...(hInfo.isHoliday ? ['#E11D48'] : []),
              ...dayItems.map((i) => EVENT_CATEGORIES[i.category].color),
            ])
          ).slice(0, 3);
          const isToday = d.iso === TODAY_ISO;
          const isSelected = d.iso === selectedDate;
          const tooltip = hInfo.entries.length > 0 ? hInfo.entries.map((e) => e.label).join(' · ') : undefined;

          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => handleSelectDate(d.iso)}
              title={tooltip}
              aria-pressed={isSelected}
              className="flex flex-col items-center justify-center py-0.5 transition-transform active:scale-95"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] tabular-nums transition-all ${
                  isToday
                    ? 'sg-glass-teal font-bold text-white'
                    : isSelected
                      ? hInfo.isRedDate
                        ? 'border border-rose-300 bg-rose-50 font-bold text-rose-600 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-300'
                        : 'border border-[var(--acc)]/35 bg-[var(--acc)]/14 font-bold text-[var(--acc)] backdrop-blur-sm dark:border-[var(--acc-dark)]/40 dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]'
                      : d.inCurrentMonth
                        ? hInfo.isRedDate
                          ? 'font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                          : 'font-medium text-[#1B2B31] hover:bg-white/75 dark:text-[#EAF2F4] dark:hover:bg-white/10'
                        : hInfo.isRedDate
                          ? 'text-rose-300 dark:text-rose-500/40'
                          : 'text-[#8CA2AA] dark:text-[#556D75]'
                }`}
              >
                {d.date.getDate()}
              </span>
              <span className="mt-[2px] flex h-[5px] items-center justify-center gap-[2.5px]">
                {uniqueColors.map((color) => (
                  <span
                    key={color}
                    className="h-[3.5px] w-[3.5px] rounded-full"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {/* Optional Selected Date Preview */}
      {showAgendaPreview && (
        <div className="mt-4 border-t border-[var(--acc)]/10 pt-3.5 dark:border-white/10">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              {selectedDate === TODAY_ISO ? 'Hari Ini' : formatShortDate(selectedDate)}
            </p>
            <span className="text-[11.5px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
              {selectedItems.length} item
            </span>
          </div>

          {selectedHoliday.entries.length > 0 && (
            <div className="mb-2 space-y-1">
              {selectedHoliday.entries.map((entry) => (
                <div
                  key={entry.label}
                  className={`rounded-[10px] px-2.5 py-1.5 text-[11.5px] ${
                    entry.type === 'akademik'
                      ? 'bg-[#E0F2F4]/80 text-[#0B5E68] dark:bg-[var(--acc-dark)]/16 dark:text-[#7CE0EA]'
                      : 'bg-rose-50/90 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                  }`}
                >
                  <p className="font-semibold leading-snug">{entry.label}</p>
                  <p className="text-[10.5px] opacity-80">{ENTRY_TYPE_LABEL[entry.type]}</p>
                </div>
              ))}
            </div>
          )}

          {selectedItems.length === 0 ? (
            selectedHoliday.entries.length === 0 && (
              <p className="py-1.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">Kosong</p>
            )
          ) : (
            <ul className="space-y-2">
              {selectedItems.slice(0, 3).map((item) => {
                const cat = EVENT_CATEGORIES[item.category];
                return (
                  <li
                    key={item.id}
                    className="sg-glass-colored relative overflow-hidden rounded-[12px] px-3 py-2"
                    style={{ backgroundColor: cat.softBg }}
                  >
                    <p
                      className="relative truncate text-[12.5px] font-semibold leading-snug"
                      style={{ color: cat.textColor }}
                    >
                      {item.title}
                    </p>
                    <p className="relative mt-0.5 text-[11px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
                      {item.time}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}

          {onOpenFullCalendar && (
            <button
              type="button"
              onClick={() => onOpenFullCalendar(selectedDate)}
              className="sg-btn-secondary mt-3 flex h-9 w-full items-center justify-center gap-1.5 text-[12.5px] font-semibold"
            >
              <span>Buka Kalender</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[var(--acc-dark)]" strokeWidth={1.65} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
