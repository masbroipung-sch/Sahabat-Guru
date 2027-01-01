import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  User,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORY_LIST, EVENT_CATEGORIES } from '../constants/navigation';
import {
  EducationCalendarEntry,
  ENTRY_TYPE_LABEL,
  formatEntryDateRange,
  getDayHolidayInfo,
  getMonthEducationEntries,
} from '../data/educationCalendar';
import { CalendarEvent, EventCategory, TodoItem } from '../types';
import {
  formatDayMonth,
  formatLongDate,
  formatShortDate,
  getMonthGridDays,
  getWeekDays,
  INDONESIAN_DAYS_MON_FIRST,
  INDONESIAN_DAYS_SHORT,
  INDONESIAN_MONTHS,
  parseIsoDate,
  shiftDate,
  shiftMonth,
  TODAY_ISO,
} from '../utils/date';

interface CalendarViewProps {
  events: CalendarEvent[];
  todos: TodoItem[];
  customCategories: string[];
  initialDate?: string;
  defaultUserName: string;
  autoOpenNewEvent?: boolean;
  onClearAutoOpen?: () => void;
  onSaveEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (eventId: string) => void;
  onAddCustomCategory: (name: string) => void;
  onNavigateToTodo: () => void;
  onOpenScheduleImport?: () => void;
}

type ViewMode = 'month' | 'week' | 'day' | 'year';
type EventListScope = 'upcoming' | 'selected' | 'all';

interface UnifiedItem {
  id: string;
  title: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  location?: string;
  description: string;
  reminder: string;
  owner: string;
  status: CalendarEvent['status'];
  isTodoSynced?: boolean;
  sourceEvent?: CalendarEvent;
}

const REMINDER_OPTIONS = [
  'Tidak ada',
  '15 menit sebelumnya',
  '30 menit sebelumnya',
  '1 jam sebelumnya',
  '1 hari sebelumnya',
];

const MINI_DAYS_MON_FIRST = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];

/** Harmonious solid event-bar colors matching the app's Oceanic Teal theme (zero orange/amber/yellow). */
const CATEGORY_BAR: Record<EventCategory, string> = {
  'agenda-sekolah': 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500/90 dark:hover:bg-emerald-500',
  'jadwal-mengajar': 'bg-[var(--acc)] text-white hover:bg-[var(--acc-strong)] dark:bg-[var(--acc-dark)] dark:text-[#081A1D] dark:hover:bg-[#37B7C5]',
  'tugas-pribadi': 'bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500/90 dark:hover:bg-indigo-500',
  'tenggat-administrasi': 'bg-sky-600 text-white hover:bg-sky-700 dark:bg-sky-500/90 dark:hover:bg-sky-500',
  'hari-libur': 'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500/90 dark:hover:bg-rose-500',
  'kegiatan-khusus': 'bg-violet-600 text-white hover:bg-violet-700 dark:bg-violet-500/90 dark:hover:bg-violet-500',
};

const HOLIDAY_PILL: Record<EducationCalendarEntry['type'], string> = {
  nasional: 'bg-rose-600 text-white dark:bg-rose-500/90',
  cuti: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
  'libur-sekolah': 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/80 dark:bg-rose-500/12 dark:text-rose-300 dark:ring-rose-400/25',
  akademik: 'bg-[#E0F2F4] text-[#0B5E68] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]',
};

const HOLIDAY_DOT_COLOR: Record<EducationCalendarEntry['type'], string> = {
  nasional: '#E11D48',
  cuti: '#F43F5E',
  'libur-sekolah': '#FB7185',
  akademik: '#0F7682',
};

const STATUS_BADGE: Record<CalendarEvent['status'], string> = {
  Terjadwal: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/18 dark:text-indigo-200',
  Berlangsung: 'bg-cyan-50 text-[#0B5E68] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]',
  Selesai: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-200',
  Dibatalkan: 'bg-rose-50 text-rose-700 dark:bg-rose-500/18 dark:text-rose-200',
};

const INPUT_CLASS = 'sg-input w-full rounded-[10px] px-3.5 py-2 text-[13px]';

function formatTimeRange(start: string, end: string) {
  if (start === '00:00' && end === '23:59') return 'Seharian';
  return `${start} – ${end}`;
}

function padDay(n: number) {
  return String(n).padStart(2, '0');
}

export function CalendarView({
  events,
  todos,
  customCategories,
  initialDate,
  defaultUserName,
  autoOpenNewEvent,
  onClearAutoOpen,
  onSaveEvent,
  onDeleteEvent,
  onAddCustomCategory,
  onNavigateToTodo,
  onOpenScheduleImport,
}: CalendarViewProps) {
  const initialIso = initialDate || TODAY_ISO;
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [listScope, setListScope] = useState<EventListScope>('upcoming');
  const [selectedDate, setSelectedDate] = useState(initialIso);
  const [viewYear, setViewYear] = useState(parseIsoDate(initialIso).getFullYear());
  const [viewMonth, setViewMonth] = useState(parseIsoDate(initialIso).getMonth());
  const [activeCategories, setActiveCategories] = useState<EventCategory[]>(
    CATEGORY_LIST.map((c) => c.id)
  );
  const [includeTodos, setIncludeTodos] = useState(false);
  const [search, setSearch] = useState('');
  const [detailItem, setDetailItem] = useState<UnifiedItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  // Form states
  const [fTitle, setFTitle] = useState('');
  const [fCategory, setFCategory] = useState<EventCategory>('agenda-sekolah');
  const [fDate, setFDate] = useState(selectedDate);
  const [fStart, setFStart] = useState('08:00');
  const [fEnd, setFEnd] = useState('09:30');
  const [fLocation, setFLocation] = useState('');
  const [fDescription, setFDescription] = useState('');
  const [fReminder, setFReminder] = useState('30 menit sebelumnya');
  const [fOwner, setFOwner] = useState(defaultUserName);
  const [fStatus, setFStatus] = useState<CalendarEvent['status']>('Terjadwal');

  useEffect(() => {
    if (initialDate) {
      const dt = parseIsoDate(initialDate);
      setSelectedDate(initialDate);
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
      setListScope('selected');
    }
  }, [initialDate]);

  useEffect(() => {
    if (autoOpenNewEvent) {
      openCreateModal(selectedDate);
      onClearAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenNewEvent]);

  const openCreateModal = (dateIso: string) => {
    setEditingEvent(null);
    setFTitle('');
    setFCategory('agenda-sekolah');
    setFDate(dateIso);
    setFStart('08:00');
    setFEnd('09:30');
    setFLocation('');
    setFDescription('');
    setFReminder('30 menit sebelumnya');
    setFOwner(defaultUserName);
    setFStatus('Terjadwal');
    setFormOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setFTitle(ev.title);
    setFCategory(ev.category);
    setFDate(ev.date);
    setFStart(ev.startTime);
    setFEnd(ev.endTime);
    setFLocation(ev.location || '');
    setFDescription(ev.description);
    setFReminder(ev.reminder);
    setFOwner(ev.owner);
    setFStatus(ev.status);
    setDetailItem(null);
    setFormOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    const saved: CalendarEvent = {
      id: editingEvent ? editingEvent.id : `ev-${Date.now()}`,
      title: fTitle.trim(),
      category: fCategory,
      date: fDate,
      startTime: fStart,
      endTime: fEnd,
      location: fLocation.trim() || undefined,
      description: fDescription.trim(),
      reminder: fReminder,
      owner: fOwner.trim() || defaultUserName,
      status: fStatus,
      linkedTodoId: editingEvent?.linkedTodoId,
    };
    onSaveEvent(saved);
    const dt = parseIsoDate(fDate);
    setSelectedDate(fDate);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    setFormOpen(false);
  };

  const allUnifiedItems = useMemo<UnifiedItem[]>(() => {
    const linkedTodoIds = new Set(events.map((e) => e.linkedTodoId).filter(Boolean));
    const fromEvents: UnifiedItem[] = events.map((ev) => ({
      id: ev.id,
      title: ev.title,
      category: ev.category,
      date: ev.date,
      startTime: ev.startTime,
      endTime: ev.endTime,
      location: ev.location,
      description: ev.description,
      reminder: ev.reminder,
      owner: ev.owner,
      status: ev.status,
      sourceEvent: ev,
    }));

    const fromTodos: UnifiedItem[] = includeTodos
      ? todos
          .filter((t) => !linkedTodoIds.has(t.id))
          .map((t) => ({
            id: `todo-cal-${t.id}`,
            title: t.title,
            category: t.category,
            date: t.dueDate,
            startTime: t.dueTime || '09:00',
            endTime: t.dueTime || '10:00',
            location: t.linkedModule,
            description: t.notes || `Tenggat tugas dari modul ${t.linkedModule}.`,
            reminder: t.reminder,
            owner: defaultUserName,
            status: t.completed ? 'Selesai' : 'Terjadwal',
            isTodoSynced: true,
          }))
      : [];

    return [...fromEvents, ...fromTodos].sort((a, b) =>
      `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
    );
  }, [events, todos, includeTodos, defaultUserName]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUnifiedItems.filter((item) => {
      if (!activeCategories.includes(item.category)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.location?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allUnifiedItems, activeCategories, search]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, UnifiedItem[]>();
    for (const item of filteredItems) {
      const list = map.get(item.date);
      if (list) list.push(item);
      else map.set(item.date, [item]);
    }
    return map;
  }, [filteredItems]);

  const toggleCategory = (catId: EventCategory) => {
    setActiveCategories((prev) =>
      prev.includes(catId) ? prev.filter((c) => c !== catId) : [...prev, catId]
    );
  };

  const monthDays = getMonthGridDays(viewYear, viewMonth);
  const visibleMonthDays = useMemo(() => {
    const hasCurrentMonthInLastRow = monthDays.slice(35).some((d) => d.inCurrentMonth);
    return hasCurrentMonthInLastRow ? monthDays : monthDays.slice(0, 35);
  }, [monthDays]);

  const weekDays = getWeekDays(selectedDate);
  const selectedDayItems = itemsByDate.get(selectedDate) ?? [];
  const selectedDayHoliday = useMemo(() => getDayHolidayInfo(selectedDate), [selectedDate]);
  const monthEduEntries = useMemo(
    () => getMonthEducationEntries(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const rightPanelItems = useMemo(() => {
    if (listScope === 'selected') {
      return selectedDayItems;
    }
    if (listScope === 'upcoming') {
      return filteredItems.filter((i) => i.date >= selectedDate);
    }
    return filteredItems;
  }, [filteredItems, selectedDayItems, listScope, selectedDate]);

  const selectedWeekdayMonFirst = (parseIsoDate(selectedDate).getDay() + 6) % 7;

  const handleSelectDate = (iso: string) => {
    const dt = parseIsoDate(iso);
    setSelectedDate(iso);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const handlePrevPeriod = () => {
    if (viewMode === 'year') {
      setViewYear((y) => y - 1);
    } else if (viewMode === 'month') {
      const next = shiftMonth(viewYear, viewMonth, -1);
      setViewYear(next.year);
      setViewMonth(next.month);
    } else if (viewMode === 'week') {
      handleSelectDate(shiftDate(selectedDate, -7));
    } else {
      handleSelectDate(shiftDate(selectedDate, -1));
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'year') {
      setViewYear((y) => y + 1);
    } else if (viewMode === 'month') {
      const next = shiftMonth(viewYear, viewMonth, 1);
      setViewYear(next.year);
      setViewMonth(next.month);
    } else if (viewMode === 'week') {
      handleSelectDate(shiftDate(selectedDate, 7));
    } else {
      handleSelectDate(shiftDate(selectedDate, 1));
    }
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCategoryInput.trim();
    if (!cleaned) return;
    onAddCustomCategory(cleaned);
    setNewCategoryInput('');
    setShowCustomForm(false);
  };

  return (
    <div className="space-y-5">
      {/* App's Two-Panel Bento Layout styled with Reference Crispness */}
      <section className="sg-glass-card rounded-[22px] p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:gap-7">
          {/* LEFT PANEL: Clean Reference-Styled Calendar (Month / Week / Day / Year) */}
          <div className="min-w-0 xl:col-span-7 xl:border-r xl:border-slate-900/[0.07] xl:pr-7 dark:xl:border-white/[0.08]">
            {/* Calendar Header Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  {viewMode === 'year' ? (
                    <>
                      Kalender{' '}
                      <span className="font-semibold text-[#6B838B] dark:text-[#7D959E] tabular-nums">
                        {viewYear}
                      </span>
                    </>
                  ) : viewMode === 'month' ? (
                    <>
                      {INDONESIAN_MONTHS[viewMonth]}{' '}
                      <span className="font-semibold text-[#6B838B] dark:text-[#7D959E] tabular-nums">
                        {viewYear}
                      </span>
                    </>
                  ) : viewMode === 'week' ? (
                    `${formatShortDate(weekDays[0].iso)} – ${formatShortDate(weekDays[6].iso)}`
                  ) : (
                    formatLongDate(selectedDate)
                  )}
                </h2>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={handlePrevPeriod}
                    aria-label="Periode sebelumnya"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-slate-200/75 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/[0.1] dark:hover:text-[var(--acc-ink-dark)]"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextPeriod}
                    aria-label="Periode berikutnya"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-slate-200/75 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/[0.1] dark:hover:text-[var(--acc-ink-dark)]"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={2} />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedDate !== TODAY_ISO && (
                  <button
                    type="button"
                    onClick={() => handleSelectDate(TODAY_ISO)}
                    className="sg-btn-soft h-8 px-3 text-[11.5px] font-semibold whitespace-nowrap shrink-0"
                  >
                    Hari Ini
                  </button>
                )}

                <div className="sg-no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full bg-slate-100/90 p-1 dark:bg-white/[0.06]">
                  {(
                    [
                      { id: 'month', label: 'Bulan' },
                      { id: 'week', label: 'Minggu' },
                      { id: 'day', label: 'Hari' },
                      { id: 'year', label: 'Tahun' },
                    ] as { id: ViewMode; label: string }[]
                  ).map((m) => {
                    const active = viewMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setViewMode(m.id)}
                        className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11.5px] font-semibold transition-all ${
                          active
                            ? 'sg-glass-teal text-white'
                            : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ================= MONTH VIEW ================= */}
            {viewMode === 'month' && (
              <div className="mt-5">
                {/* Weekday Header Strip */}
                <div className="grid grid-cols-7 border-b border-slate-200/80 dark:border-white/[0.08]">
                  {INDONESIAN_DAYS_MON_FIRST.map((day, idx) => {
                    const isSundayCol = idx === 6;
                    const isSelectedCol = idx === selectedWeekdayMonFirst;
                    return (
                      <div
                        key={day}
                        className={`py-2 text-center text-[11.5px] font-semibold ${
                          isSundayCol
                            ? 'text-rose-600 dark:text-rose-400'
                            : isSelectedCol
                              ? 'text-[var(--acc)] dark:text-[var(--acc-ink-dark)]'
                              : 'text-[#587078] dark:text-[#98AEB6]'
                        }`}
                      >
                        {day}
                      </div>
                    );
                  })}
                </div>

                {/* Hairline Grid with 2-Digit Centered Dates + Holiday Labels + Event Bars */}
                <div className="grid grid-cols-7 border-l border-slate-200/70 dark:border-white/[0.07]">
                  {visibleMonthDays.map((d) => {
                    const dayItems = itemsByDate.get(d.iso) ?? [];
                    const holidayInfo = getDayHolidayInfo(d.iso);
                    const isToday = d.iso === TODAY_ISO;
                    const isSelected = d.iso === selectedDate;
                    const primaryHoliday = holidayInfo.primaryEntry;

                    const combinedSlotCount = (primaryHoliday ? 1 : 0) + dayItems.length;
                    const maxEventsShown = primaryHoliday ? 1 : 2;
                    const visibleEvents = dayItems.slice(0, maxEventsShown);
                    const overflowCount = dayItems.length - visibleEvents.length;

                    const tooltipParts = [formatShortDate(d.iso)];
                    for (const entry of holidayInfo.entries) tooltipParts.push(entry.label);
                    if (dayItems.length > 0) tooltipParts.push(`${dayItems.length} agenda`);

                    return (
                      <div
                        key={d.iso}
                        role="button"
                        tabIndex={0}
                        title={tooltipParts.join(' · ')}
                        onClick={() => handleSelectDate(d.iso)}
                        onDoubleClick={() => openCreateModal(d.iso)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectDate(d.iso);
                          }
                        }}
                        className={`relative flex min-h-[72px] cursor-pointer flex-col items-center border-b border-r border-slate-200/70 px-1 py-2 transition-colors sm:min-h-[88px] sm:px-1.5 sm:py-2.5 dark:border-white/[0.07] ${
                          isSelected
                            ? 'bg-[var(--acc)]/[0.05] shadow-[inset_0_2.5px_0_0_#0F7682] dark:bg-[var(--acc-dark)]/[0.1] dark:shadow-[inset_0_2.5px_0_0_#25A4B2]'
                            : holidayInfo.isRedDate && d.inCurrentMonth && !holidayInfo.isSunday
                              ? 'bg-rose-50/70 hover:bg-rose-50 dark:bg-rose-500/[0.08] dark:hover:bg-rose-500/[0.12]'
                              : holidayInfo.isHoliday && d.inCurrentMonth
                                ? 'bg-rose-50/40 hover:bg-rose-50/75 dark:bg-rose-500/[0.045] dark:hover:bg-rose-500/[0.08]'
                                : isToday
                                  ? 'bg-[var(--acc)]/[0.03] hover:bg-[var(--acc)]/[0.06] dark:bg-[var(--acc-dark)]/[0.05]'
                                  : d.inCurrentMonth
                                    ? 'bg-white/35 hover:bg-slate-50/90 dark:bg-transparent dark:hover:bg-white/[0.03]'
                                    : 'bg-slate-50/50 hover:bg-slate-100/60 dark:bg-white/[0.015]'
                        }`}
                      >
                        <span
                          className={`text-[14px] leading-none tabular-nums sm:text-[15.5px] ${
                            !d.inCurrentMonth
                              ? holidayInfo.isRedDate
                                ? 'font-normal text-rose-300 dark:text-rose-500/40'
                                : 'font-normal text-[#B6C5CB] dark:text-[#4C626B]'
                              : holidayInfo.isRedDate
                                ? 'font-bold text-rose-600 dark:text-rose-400'
                                : isSelected || isToday
                                  ? 'font-bold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]'
                                  : 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                          }`}
                        >
                          {padDay(d.date.getDate())}
                        </span>

                        {/* Desktop Holiday + Agenda Bars */}
                        {d.inCurrentMonth && combinedSlotCount > 0 && (
                          <div className="mt-1.5 hidden w-full space-y-1 sm:block">
                            {primaryHoliday && (
                              <span
                                className={`block w-full truncate rounded-[4px] px-1 py-0.5 text-center text-[9.5px] font-semibold leading-tight ${HOLIDAY_PILL[primaryHoliday.type]}`}
                              >
                                {primaryHoliday.shortLabel || primaryHoliday.label}
                              </span>
                            )}
                            {visibleEvents.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectDate(item.date);
                                  setDetailItem(item);
                                }}
                                className={`block w-full truncate rounded-[4px] px-1 py-0.5 text-center text-[9.5px] font-semibold leading-tight transition-colors ${CATEGORY_BAR[item.category]}`}
                              >
                                {item.title}
                              </button>
                            ))}
                            {overflowCount > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectDate(d.iso);
                                  setViewMode('day');
                                }}
                                className="block w-full text-center text-[9.5px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
                              >
                                +{overflowCount} lagi
                              </button>
                            )}
                          </div>
                        )}

                        {/* Mobile compact dot markers */}
                        {d.inCurrentMonth && (primaryHoliday || dayItems.length > 0) && (
                          <div className="mt-1.5 flex items-center justify-center gap-0.5 sm:hidden">
                            {primaryHoliday && (
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: HOLIDAY_DOT_COLOR[primaryHoliday.type] }}
                              />
                            )}
                            {dayItems.slice(0, 2).map((item) => (
                              <span
                                key={`md-${item.id}`}
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: EVENT_CATEGORIES[item.category].color }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Keterangan Libur & Kalender Pendidikan Bulan Ini */}
                <div className="mt-4 border-t border-slate-900/[0.06] pt-3.5 dark:border-white/[0.08]">
                  <p className="text-[11.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Keterangan Libur & Kalender Pendidikan — {INDONESIAN_MONTHS[viewMonth]} {viewYear}
                  </p>
                  {monthEduEntries.length === 0 ? (
                    <p className="mt-1.5 text-[12px] text-[#6B838B] dark:text-[#7D959E]">
                      Tidak ada hari libur nasional atau agenda libur sekolah pada bulan ini (hari Minggu ditandai merah).
                    </p>
                  ) : (
                    <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
                      {monthEduEntries.map((entry) => (
                        <li
                          key={`${entry.startDate}-${entry.label}`}
                          className="flex items-baseline gap-2 text-[12px] leading-snug"
                        >
                          <span
                            className={`shrink-0 font-semibold tabular-nums ${
                              entry.type === 'nasional'
                                ? 'text-rose-600 dark:text-rose-400'
                                : entry.type === 'akademik'
                                  ? 'text-[var(--acc)] dark:text-[var(--acc-ink-dark)]'
                                  : 'text-rose-500 dark:text-rose-300'
                            }`}
                          >
                            {formatEntryDateRange(entry, INDONESIAN_MONTHS)}
                          </span>
                          <span className="text-[#334A52] dark:text-[#C8DCE2]">{entry.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* ================= WEEK VIEW ================= */}
            {viewMode === 'week' && (
              <div className="mt-5 overflow-x-auto">
                <div className="grid min-w-[600px] grid-cols-7 border-l border-t border-slate-200/75 dark:border-white/[0.08]">
                  {weekDays.map((wd, idx) => {
                    const dayItems = itemsByDate.get(wd.iso) ?? [];
                    const holidayInfo = getDayHolidayInfo(wd.iso);
                    const isSelected = wd.iso === selectedDate;
                    const isToday = wd.iso === TODAY_ISO;
                    return (
                      <div
                        key={wd.iso}
                        className={`group flex min-h-[300px] flex-col border-b border-r border-slate-200/75 dark:border-white/[0.08] ${
                          isSelected
                            ? 'bg-[var(--acc)]/[0.045] shadow-[inset_0_2.5px_0_0_#0F7682] dark:bg-[var(--acc-dark)]/[0.08] dark:shadow-[inset_0_2.5px_0_0_#25A4B2]'
                            : holidayInfo.isRedDate && !holidayInfo.isSunday
                              ? 'bg-rose-50/55 dark:bg-rose-500/[0.07]'
                              : holidayInfo.isHoliday
                                ? 'bg-rose-50/30 dark:bg-rose-500/[0.04]'
                                : 'bg-white/30 dark:bg-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectDate(wd.iso)}
                          className="flex flex-col items-center gap-1 border-b border-slate-200/60 py-2.5 transition-colors hover:bg-slate-100/60 dark:border-white/[0.06] dark:hover:bg-white/[0.04]"
                        >
                          <span
                            className={`text-[11px] font-semibold ${
                              holidayInfo.isRedDate
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[#587078] dark:text-[#98AEB6]'
                            }`}
                          >
                            {INDONESIAN_DAYS_MON_FIRST[idx]}
                          </span>
                          <span
                            className={`text-[16px] leading-none tabular-nums ${
                              holidayInfo.isRedDate
                                ? 'font-bold text-rose-600 dark:text-rose-400'
                                : isSelected || isToday
                                  ? 'font-bold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]'
                                  : 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                            }`}
                          >
                            {padDay(wd.date.getDate())}
                          </span>
                        </button>

                        <div className="flex flex-1 flex-col gap-1.5 p-1.5">
                          {holidayInfo.entries.map((entry) => (
                            <div
                              key={`${wd.iso}-${entry.label}`}
                              title={entry.label}
                              className={`rounded-[5px] px-1.5 py-1 text-[10px] font-semibold leading-tight ${HOLIDAY_PILL[entry.type]}`}
                            >
                              {entry.shortLabel || entry.label}
                            </div>
                          ))}

                          {dayItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                handleSelectDate(item.date);
                                setDetailItem(item);
                              }}
                              className={`block w-full rounded-[6px] px-1.5 py-1.5 text-left transition-colors ${CATEGORY_BAR[item.category]}`}
                            >
                              <p className="text-[10px] font-medium tabular-nums opacity-90">
                                {item.startTime === '00:00' ? 'Seharian' : item.startTime}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug">
                                {item.title}
                              </p>
                            </button>
                          ))}

                          <button
                            type="button"
                            onClick={() => openCreateModal(wd.iso)}
                            className="mt-auto flex h-7 items-center justify-center rounded-[6px] text-[10.5px] font-medium text-[#7B949D] opacity-0 transition-opacity hover:bg-slate-100 hover:text-[var(--acc)] focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/[0.06] dark:hover:text-[var(--acc-ink-dark)]"
                          >
                            + Tambah
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ================= DAY VIEW ================= */}
            {viewMode === 'day' && (
              <div className="mt-5">
                {/* 7-Day Quick Switcher Strip */}
                <div className="grid grid-cols-7 gap-1 border-b border-slate-200/80 pb-3 dark:border-white/[0.08]">
                  {weekDays.map((wd, idx) => {
                    const isSelected = wd.iso === selectedDate;
                    const hInfo = getDayHolidayInfo(wd.iso);
                    const hasItems = (itemsByDate.get(wd.iso)?.length ?? 0) > 0;
                    return (
                      <button
                        key={`dstrip-${wd.iso}`}
                        type="button"
                        onClick={() => handleSelectDate(wd.iso)}
                        className={`flex flex-col items-center gap-1 rounded-[10px] py-2 transition-colors ${
                          isSelected
                            ? hInfo.isRedDate
                              ? 'bg-rose-600 text-white dark:bg-rose-500'
                              : 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)] dark:text-[#081A1D]'
                            : hInfo.isRedDate
                              ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                              : 'text-[#587078] hover:bg-slate-100/80 dark:text-[#98AEB6] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="text-[10.5px] font-semibold">
                          {INDONESIAN_DAYS_MON_FIRST[idx]}
                        </span>
                        <span className="text-[14.5px] font-bold leading-none tabular-nums">
                          {padDay(wd.date.getDate())}
                        </span>
                        {(hasItems || hInfo.primaryEntry) && (
                          <span
                            className={`h-1 w-1 rounded-full ${
                              isSelected
                                ? 'bg-white'
                                : hInfo.primaryEntry
                                  ? 'bg-rose-500'
                                  : 'bg-[var(--acc)] dark:bg-[var(--acc-ink-dark)]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Holiday Note on Selected Day */}
                {selectedDayHoliday.entries.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    {selectedDayHoliday.entries.map((entry) => (
                      <div
                        key={`day-hol-${entry.label}`}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-[10px] px-3.5 py-2.5 text-[12.5px] font-semibold ${
                          entry.type === 'akademik'
                            ? 'bg-[#E0F2F4]/80 text-[#0B5E68] dark:bg-[var(--acc-dark)]/16 dark:text-[#7CE0EA]'
                            : 'bg-rose-50/90 text-rose-700 dark:bg-rose-500/14 dark:text-rose-300'
                        }`}
                      >
                        <span>{entry.label}</span>
                        <span className="text-[11px] font-medium opacity-85">
                          {ENTRY_TYPE_LABEL[entry.type]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Day Agenda Timeline */}
                {selectedDayItems.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                      Belum ada agenda pada tanggal ini
                    </p>
                    <button
                      type="button"
                      onClick={() => openCreateModal(selectedDate)}
                      className="sg-glass-teal mt-3.5 inline-flex h-8.5 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span>Tambah Agenda</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 divide-y divide-slate-200/75 dark:divide-white/[0.08]">
                    {selectedDayItems.map((item) => {
                      const cat = EVENT_CATEGORIES[item.category];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="group flex w-full items-start gap-3.5 px-1 py-3.5 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.03]"
                        >
                          <div className="w-15 shrink-0 tabular-nums">
                            <p className="text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                              {item.startTime === '00:00' ? 'Seharian' : item.startTime}
                            </p>
                            {item.startTime !== '00:00' && (
                              <p className="mt-0.5 text-[11px] text-[#6B838B] dark:text-[#7B949D]">
                                {item.endTime}
                              </p>
                            )}
                          </div>
                          <span
                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-bold text-[#1B2B31] group-hover:text-[var(--acc)] dark:text-[#EAF2F4] dark:group-hover:text-[var(--acc-ink-dark)]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                              {cat.label}
                              {item.location ? ` · ${item.location}` : ''}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-[6px] px-2 py-0.5 text-[10.5px] font-semibold ${STATUS_BADGE[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ================= YEAR VIEW ================= */}
            {viewMode === 'year' && (
              <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-3">
                {INDONESIAN_MONTHS.map((mName, mIdx) => {
                  const days = getMonthGridDays(viewYear, mIdx);
                  const monthEntries = getMonthEducationEntries(viewYear, mIdx);
                  const hasHoliday = monthEntries.some((e) => e.type === 'nasional');

                  return (
                    <div key={mName} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setViewMonth(mIdx);
                          setViewMode('month');
                        }}
                        className="mb-2 flex w-full items-baseline justify-between gap-1 text-left transition-colors hover:text-[var(--acc)] dark:hover:text-[var(--acc-ink-dark)]"
                      >
                        <span className="text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                          {mName}
                        </span>
                        {hasHoliday && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" title="Ada tanggal merah" />
                        )}
                      </button>

                      <div className="grid grid-cols-7 gap-y-0.5 text-center">
                        {MINI_DAYS_MON_FIRST.map((day, idx) => (
                          <span
                            key={`${mName}-${day}-${idx}`}
                            className={`pb-0.5 text-[9.5px] font-semibold ${
                              idx === 6
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[#7B949D] dark:text-[#6E868F]'
                            }`}
                          >
                            {day}
                          </span>
                        ))}
                        {days.map((d) => {
                          if (!d.inCurrentMonth) {
                            return <span key={`yr-empty-${d.iso}`} className="h-5" />;
                          }
                          const hInfo = getDayHolidayInfo(d.iso);
                          const hasItems = (itemsByDate.get(d.iso)?.length ?? 0) > 0;
                          const isSelected = d.iso === selectedDate;
                          const isToday = d.iso === TODAY_ISO;
                          const tooltip = [
                            formatShortDate(d.iso),
                            ...hInfo.entries.map((e) => e.label),
                          ].join(' · ');

                          return (
                            <button
                              key={`yr-${d.iso}`}
                              type="button"
                              title={tooltip}
                              onClick={() => {
                                handleSelectDate(d.iso);
                                setViewMode('month');
                              }}
                              className={`relative mx-auto flex h-5.5 w-5.5 items-center justify-center rounded-full text-[10.5px] tabular-nums transition-colors ${
                                isSelected
                                  ? 'bg-[var(--acc)] font-bold text-white dark:bg-[var(--acc-dark)] dark:text-[#081A1D]'
                                  : hInfo.isRedDate
                                    ? hInfo.entries.some((e) => e.type === 'nasional')
                                      ? 'bg-rose-100/90 font-bold text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
                                      : 'font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                                    : hInfo.isHoliday
                                      ? 'bg-rose-50/90 font-medium text-rose-600 dark:bg-rose-500/12 dark:text-rose-300'
                                      : isToday
                                        ? 'bg-[var(--acc)]/14 font-bold text-[var(--acc)] dark:bg-[var(--acc-dark)]/22 dark:text-[var(--acc-ink-dark)]'
                                        : 'font-medium text-[#2A3F47] hover:bg-slate-100 dark:text-[#C8DCE2] dark:hover:bg-white/[0.08]'
                              }`}
                            >
                              {d.date.getDate()}
                              {hasItems && !isSelected && (
                                <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-[var(--acc)] dark:bg-[var(--acc-ink-dark)]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Category Filter Row */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-900/[0.06] pt-3.5 dark:border-white/[0.08]">
              {CATEGORY_LIST.map((cat) => {
                const checked = activeCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      checked
                        ? 'bg-slate-100/90 text-[#1B2B31] dark:bg-white/[0.08] dark:text-[#EAF2F4]'
                        : 'text-[#9FB2BA] opacity-60 hover:opacity-100 dark:text-[#556D75]'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: checked ? cat.color : '#94A3B8' }}
                    />
                    <span>{cat.label}</span>
                  </button>
                );
              })}

              {customCategories.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100/90 px-2.5 py-1 text-[11px] font-medium text-[#334A52] dark:bg-white/[0.08] dark:text-[#C8DCE2]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--acc)] dark:bg-[var(--acc-dark)]" />
                  {c}
                </span>
              ))}

              <button
                type="button"
                onClick={() => setIncludeTodos((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  includeTodos
                    ? 'bg-[var(--acc)]/14 text-[#0B5E68] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]'
                    : 'text-[#6B838B] hover:bg-slate-100 dark:text-[#7D959E] dark:hover:bg-white/[0.06]'
                }`}
              >
                {includeTodos ? 'To-do ditampilkan' : 'Tampilkan To-do'}
              </button>

              {!showCustomForm ? (
                <button
                  type="button"
                  onClick={() => setShowCustomForm(true)}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--acc)] transition-colors hover:bg-[var(--acc)]/10 dark:text-[var(--acc-ink-dark)] dark:hover:bg-[var(--acc-dark)]/15"
                >
                  <Plus className="h-3 w-3" strokeWidth={2} />
                  Grup
                </button>
              ) : (
                <form onSubmit={handleAddCustom} className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                    placeholder="Nama grup..."
                    className="sg-input h-6 w-28 rounded-full px-2.5 text-[11px]"
                  />
                  <button
                    type="submit"
                    className="sg-glass-teal h-6 rounded-full px-2.5 text-[11px] font-semibold text-white"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCustomForm(false)}
                    aria-label="Batal"
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[#587078] hover:bg-slate-100 dark:text-[#98AEB6]"
                  >
                    <X className="h-3 w-3" strokeWidth={1.75} />
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Agenda Kegiatan (Preserves App Layout) */}
          <div className="min-w-0 xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h3 className="text-[19px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  Agenda Kegiatan
                </h3>
                <p className="mt-0.5 text-[12px] font-medium text-[#587078] dark:text-[#98AEB6]">
                  {listScope === 'selected'
                    ? formatLongDate(selectedDate)
                    : listScope === 'upcoming'
                      ? `Mulai ${formatShortDate(selectedDate)}`
                      : 'Seluruh agenda tersimpan'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={listScope}
                  onChange={(e) => setListScope(e.target.value as EventListScope)}
                  aria-label="Filter tampilan kegiatan"
                  className="sg-input h-9 rounded-full px-3 text-[12px] font-semibold focus:outline-none"
                >
                  <option value="upcoming">Mendatang</option>
                  <option value="selected">Tanggal Dipilih</option>
                  <option value="all">Semua</option>
                </select>

                {onOpenScheduleImport && (
                  <button
                    type="button"
                    onClick={onOpenScheduleImport}
                    title="Impor jadwal dari foto atau teks WA"
                    className="sg-btn-import inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold"
                  >
                    <UploadCloud className="h-3.5 w-3.5" strokeWidth={1.9} />
                    <span>Impor</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openCreateModal(selectedDate)}
                  className="sg-glass-teal inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>Tambah</span>
                </button>
              </div>
            </div>

            {/* Search bar */}
            <div className="sg-input mt-4 flex h-9 items-center gap-2 rounded-full px-3.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.75} />
              <input
                id="cal-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari agenda, lokasi, atau catatan..."
                className="sg-bare-input w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#6B838B] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Bersihkan pencarian"
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[#587078] hover:bg-slate-200/70"
                >
                  <X className="h-3 w-3" strokeWidth={2} />
                </button>
              )}
            </div>

            {/* Selected Date Holiday/Education Calendar Info */}
            {selectedDayHoliday.entries.length > 0 && (
              <div className="mt-4 space-y-1.5">
                {selectedDayHoliday.entries.map((entry) => (
                  <div
                    key={`side-hol-${entry.label}`}
                    className={`flex items-center justify-between gap-2 rounded-[12px] px-3.5 py-2.5 text-[12px] ${
                      entry.type === 'akademik'
                        ? 'bg-[#E0F2F4]/70 text-[#0B5E68] dark:bg-[var(--acc-dark)]/15 dark:text-[#7CE0EA]'
                        : 'bg-rose-50/90 text-rose-700 dark:bg-rose-500/14 dark:text-rose-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold leading-snug">{entry.label}</p>
                      <p className="mt-0.5 text-[11px] opacity-85">
                        {formatLongDate(selectedDate)} · {ENTRY_TYPE_LABEL[entry.type]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Event List */}
            <div className="mt-4 max-h-[430px] divide-y divide-slate-200/70 overflow-y-auto pr-0.5 dark:divide-white/[0.08]">
              {rightPanelItems.length === 0 ? (
                <div className="rounded-[16px] border border-dashed border-slate-300/80 bg-slate-50/60 px-5 py-11 text-center dark:border-white/15 dark:bg-white/[0.025]">
                  <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Belum ada agenda
                  </p>
                  <p className="mt-1 text-[12px] text-[#6B838B] dark:text-[#7D959E]">
                    Agenda masih kosong. Klik tombol di bawah untuk mengisi jadwal Anda sendiri.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreateModal(selectedDate)}
                    className="sg-btn-soft mt-3.5 inline-flex h-8.5 items-center gap-1.5 px-3.5 text-[12px] font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    Tambah Agenda
                  </button>
                </div>
              ) : (
                rightPanelItems.map((item) => {
                  const dt = parseIsoDate(item.date);
                  const dayNum = padDay(dt.getDate());
                  const dayShort = INDONESIAN_DAYS_SHORT[dt.getDay()].toUpperCase();
                  const cat = EVENT_CATEGORIES[item.category];
                  const itemHoliday = getDayHolidayInfo(item.date);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleSelectDate(item.date);
                        setDetailItem(item);
                      }}
                      className="group flex w-full items-center gap-3.5 py-3 text-left transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.025]"
                    >
                      <div
                        className={`flex w-12 shrink-0 flex-col items-center justify-center rounded-[10px] py-2 text-center ${
                          itemHoliday.isRedDate
                            ? 'bg-rose-50/90 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                            : 'bg-slate-100/90 text-[#1B2B31] dark:bg-white/[0.06] dark:text-[#EAF2F4]'
                        }`}
                      >
                        <span className="text-[16px] font-bold leading-none tabular-nums">
                          {dayNum}
                        </span>
                        <span className="mt-1 text-[9.5px] font-semibold tracking-wider opacity-75">
                          {dayShort}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[13.5px] font-bold text-[#1B2B31] group-hover:text-[var(--acc)] dark:text-[#EAF2F4] dark:group-hover:text-[var(--acc-ink-dark)]">
                            {item.title}
                          </p>
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.color }}
                            title={cat.label}
                          />
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                          <span
                            className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-semibold ${STATUS_BADGE[item.status]}`}
                          >
                            {item.status}
                          </span>
                          <span className="tabular-nums">
                            {formatDayMonth(item.date)} ·{' '}
                            {item.startTime === '00:00' ? 'Seharian' : item.startTime}
                          </span>
                          {item.location && <span className="truncate">{item.location}</span>}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Event Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setDetailItem(null)}
          />
          <div className="sg-glass-modal relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[20px] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[12px] font-semibold text-[#587078] dark:text-[#98AEB6]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: EVENT_CATEGORIES[detailItem.category].color }}
                  />
                  <span>{EVENT_CATEGORIES[detailItem.category].label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{detailItem.status}</span>
                </p>
                <h3 className="mt-2 text-[18px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  {detailItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label="Tutup detail"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-slate-100 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 border-y border-slate-900/[0.08] py-4 text-[13px] text-[#2B3D4E] dark:border-white/10 dark:text-[#C8DCE2]">
              <p className="flex items-center gap-2.5 tabular-nums">
                <Clock className="h-4 w-4 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.65} />
                <span>
                  {formatLongDate(detailItem.date)} ·{' '}
                  {formatTimeRange(detailItem.startTime, detailItem.endTime)}
                </span>
              </p>
              {detailItem.location && (
                <p className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.65} />
                  <span>{detailItem.location}</span>
                </p>
              )}
              <p className="flex items-center gap-2.5">
                <User className="h-4 w-4 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.65} />
                <span>{detailItem.owner}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Bell className="h-4 w-4 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.65} />
                <span>{detailItem.reminder}</span>
              </p>
            </div>

            {detailItem.description && (
              <p className="mt-4 text-[13px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                {detailItem.description}
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2">
              {detailItem.isTodoSynced ? (
                <button
                  type="button"
                  onClick={() => {
                    setDetailItem(null);
                    onNavigateToTodo();
                  }}
                  className="sg-glass-teal h-9 rounded-full px-4.5 text-[13px] font-semibold text-white"
                >
                  Buka To-do
                </button>
              ) : (
                detailItem.sourceEvent && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEvent(detailItem.sourceEvent!.id);
                        setDetailItem(null);
                      }}
                      className="sg-btn-danger inline-flex h-9 items-center gap-1.5 px-3.5 text-[13px] font-semibold"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.65} />
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(detailItem.sourceEvent!)}
                      className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4.5 text-[13px] font-semibold text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.65} />
                      Edit
                    </button>
                  </>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setFormOpen(false)}
          />
          <form
            onSubmit={handleSubmitForm}
            className="sg-glass-modal relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[20px] p-5 sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
                {editingEvent ? 'Edit Kegiatan' : 'Tambah Kegiatan'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-slate-100 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>

            <div className="space-y-4 text-[13px]">
              <div>
                <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Judul
                </label>
                <input
                  required
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="Contoh: Rapat evaluasi semester"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Grup Kegiatan
                  </label>
                  <select
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value as EventCategory)}
                    className={INPUT_CLASS}
                  >
                    {CATEGORY_LIST.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Tanggal
                  </label>
                  <input
                    required
                    type="date"
                    value={fDate}
                    onChange={(e) => setFDate(e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Mulai
                  </label>
                  <input
                    type="time"
                    value={fStart}
                    onChange={(e) => setFStart(e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Selesai
                  </label>
                  <input
                    type="time"
                    value={fEnd}
                    onChange={(e) => setFEnd(e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    value={fLocation}
                    onChange={(e) => setFLocation(e.target.value)}
                    placeholder="Ruang Guru / Aula"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Pengingat
                  </label>
                  <select
                    value={fReminder}
                    onChange={(e) => setFReminder(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {REMINDER_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Penanggung Jawab
                  </label>
                  <input
                    type="text"
                    value={fOwner}
                    onChange={(e) => setFOwner(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Status
                  </label>
                  <select
                    value={fStatus}
                    onChange={(e) => setFStatus(e.target.value as CalendarEvent['status'])}
                    className={INPUT_CLASS}
                  >
                    <option value="Terjadwal">Terjadwal</option>
                    <option value="Berlangsung">Berlangsung</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Dibatalkan">Dibatalkan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Catatan
                </label>
                <textarea
                  rows={2}
                  value={fDescription}
                  onChange={(e) => setFDescription(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-900/[0.08] pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[13px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sg-glass-teal h-9 rounded-full px-5 text-[13px] font-semibold text-white"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
