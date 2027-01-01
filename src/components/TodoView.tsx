import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import { LINKED_MODULES } from '../constants/navigation';
import { Role, TodoItem, TodoPriority, TodoSubtask } from '../types';
import {
  formatDayMonth,
  formatRelativeDue,
  formatShortDate,
  TODAY_ISO,
} from '../utils/date';

interface TodoViewProps {
  todos: TodoItem[];
  role: Role;
  autoOpenNew?: boolean;
  onClearAutoOpen?: () => void;
  onSaveTodo: (todo: TodoItem) => void;
  onToggleTodo: (todoId: string) => void;
  onDeleteTodo: (todoId: string) => void;
  onOpenCalendarDate: (date: string) => void;
  onOpenAi: () => void;
  onOpenScheduleImport?: () => void;
}

type TodoFilterTab = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';

const PRIORITY_META: Record<
  TodoPriority,
  { label: string; color: string; pillClass: string }
> = {
  tinggi: {
    label: 'Tinggi',
    color: '#E11D48',
    pillClass: 'bg-rose-50 text-rose-700 dark:bg-rose-500/18 dark:text-rose-200',
  },
  sedang: {
    label: 'Sedang',
    color: '#4F46E5',
    pillClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/18 dark:text-indigo-200',
  },
  rendah: {
    label: 'Rendah',
    color: '#059669',
    pillClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-200',
  },
};

const ALL_PRIORITIES: TodoPriority[] = ['tinggi', 'sedang', 'rendah'];

const INPUT_CLASS =
  'sg-input w-full rounded-[10px] px-3.5 py-2 text-[13px] placeholder:text-[#587078] backdrop-blur-md transition-colors focus:outline-none dark:placeholder:text-[#98AEB6]';

function formatUpperDateBadge(iso: string) {
  return formatDayMonth(iso).toUpperCase();
}

export function TodoView({
  todos,
  role,
  autoOpenNew,
  onClearAutoOpen,
  onSaveTodo,
  onToggleTodo,
  onDeleteTodo,
  onOpenCalendarDate,
  onOpenAi,
  onOpenScheduleImport,
}: TodoViewProps) {
  const [tab, setTab] = useState<TodoFilterTab>('all');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TodoPriority>('all');
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    const firstActive = todos.find((t) => !t.completed);
    return firstActive ? firstActive.id : null;
  });
  const [addingSubtaskForId, setAddingSubtaskForId] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TodoItem | null>(null);

  const [fTitle, setFTitle] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fDueDate, setFDueDate] = useState(TODAY_ISO);
  const [fDueTime, setFDueTime] = useState('15:00');
  const [fPriority, setFPriority] = useState<TodoPriority>('sedang');
  const [fCategory, setFCategory] = useState<TodoItem['category']>('tugas-pribadi');
  const [fModule, setFModule] = useState('Umum');
  const [fReminder, setFReminder] = useState('1 hari sebelumnya');

  useEffect(() => {
    if (autoOpenNew) {
      openCreate();
      onClearAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenNew]);

  const openCreate = () => {
    setEditing(null);
    setFTitle('');
    setFNotes('');
    setFDueDate(TODAY_ISO);
    setFDueTime('15:00');
    setFPriority('sedang');
    setFCategory('tugas-pribadi');
    setFModule('Umum');
    setFReminder('1 hari sebelumnya');
    setFormOpen(true);
  };

  const openEdit = (item: TodoItem) => {
    setEditing(item);
    setFTitle(item.title);
    setFNotes(item.notes || '');
    setFDueDate(item.dueDate);
    setFDueTime(item.dueTime || '15:00');
    setFPriority(item.priority);
    setFCategory(item.category);
    setFModule(item.linkedModule);
    setFReminder(item.reminder);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    const saved: TodoItem = {
      id: editing ? editing.id : `td-${Date.now()}`,
      title: fTitle.trim(),
      notes: fNotes.trim() || undefined,
      subtodos: editing?.subtodos,
      dueDate: fDueDate,
      dueTime: fDueTime,
      priority: fPriority,
      category: fCategory,
      linkedModule: fModule,
      reminder: fReminder,
      completed: editing ? editing.completed : false,
      createdByRole: editing ? editing.createdByRole : role,
    };
    onSaveTodo(saved);
    setExpandedId(saved.id);
    setFormOpen(false);
  };

  const handleToggleSubtask = (todo: TodoItem, subId: string) => {
    const nextSubs = (todo.subtodos || []).map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    onSaveTodo({ ...todo, subtodos: nextSubs });
  };

  const handleAddSubtask = (todo: TodoItem) => {
    const title = subtaskDraft.trim();
    if (!title) return;
    const newSub: TodoSubtask = {
      id: `sub-${Date.now()}`,
      title,
      done: false,
    };
    onSaveTodo({
      ...todo,
      subtodos: [...(todo.subtodos || []), newSub],
    });
    setSubtaskDraft('');
    setAddingSubtaskForId(null);
  };

  const handleDeleteSubtask = (todo: TodoItem, subId: string) => {
    const nextSubs = (todo.subtodos || []).filter((s) => s.id !== subId);
    onSaveTodo({ ...todo, subtodos: nextSubs });
  };

  const counts = useMemo(
    () => ({
      all: todos.length,
      today: todos.filter((t) => !t.completed && t.dueDate === TODAY_ISO).length,
      upcoming: todos.filter((t) => !t.completed && t.dueDate > TODAY_ISO).length,
      overdue: todos.filter((t) => !t.completed && t.dueDate < TODAY_ISO).length,
      completed: todos.filter((t) => t.completed).length,
    }),
    [todos]
  );

  const priorityCounts = useMemo(
    () => ({
      tinggi: todos.filter((t) => t.priority === 'tinggi').length,
      sedang: todos.filter((t) => t.priority === 'sedang').length,
      rendah: todos.filter((t) => t.priority === 'rendah').length,
    }),
    [todos]
  );

  const filteredTodos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todos
      .filter((t) => {
        if (tab === 'today' && (t.completed || t.dueDate !== TODAY_ISO)) return false;
        if (tab === 'upcoming' && (t.completed || t.dueDate <= TODAY_ISO)) return false;
        if (tab === 'overdue' && (t.completed || t.dueDate >= TODAY_ISO)) return false;
        if (tab === 'completed' && !t.completed) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          (t.notes?.toLowerCase().includes(q) ?? false) ||
          t.linkedModule.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [todos, tab, priorityFilter, search]);

  const upcomingDeadlines = useMemo(
    () =>
      todos
        .filter((t) => !t.completed)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [todos]
  );

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:gap-5">
      {/* MAIN LEFT PANEL: Reference-Style Todo List with Date Pills & Expandable Subtodo Card */}
      <div className="min-w-0 xl:col-span-8">
        <section className="sg-glass-card rounded-[22px] p-5 sm:p-6">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                Daftar Tugas
              </h2>
              <p className="mt-0.5 text-[12.5px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
                {counts.all - counts.completed} aktif · {counts.completed} selesai
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenScheduleImport && (
                <button
                  type="button"
                  onClick={onOpenScheduleImport}
                  title="Impor tugas dari foto jadwal atau teks WA"
                  className="sg-btn-import inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold"
                >
                  <UploadCloud className="h-3.5 w-3.5" strokeWidth={1.9} />
                  <span>Impor</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenAi}
                className="sg-btn-ai inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold"
              >
                <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Pecah AI</span>
              </button>

              <button
                type="button"
                onClick={openCreate}
                className="sg-glass-teal inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Tambah</span>
              </button>
            </div>
          </div>

          {/* Status Pill Tabs + Search */}
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="sg-no-scrollbar flex items-center gap-0.5 overflow-x-auto rounded-full bg-slate-200/65 p-1 dark:bg-white/[0.07]">
              {(
                [
                  { id: 'all', label: 'Semua', count: counts.all },
                  { id: 'today', label: 'Hari Ini', count: counts.today },
                  { id: 'upcoming', label: 'Mendatang', count: counts.upcoming },
                  { id: 'overdue', label: 'Terlambat', count: counts.overdue },
                  { id: 'completed', label: 'Selesai', count: counts.completed },
                ] as { id: TodoFilterTab; label: string; count: number }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-semibold transition-all ${
                    tab === t.id
                      ? 'bg-white text-[#1B2B31] shadow-xs dark:bg-[#1E2E35] dark:text-[#EAF2F4]'
                      : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="tabular-nums opacity-65">{t.count}</span>
                </button>
              ))}
            </div>

            <div className="sg-input flex h-9 items-center gap-2 rounded-full px-3.5 lg:w-52">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.75} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tugas..."
                className="w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
              />
            </div>
          </div>

          {/* Task Stack (Clean Rows + Expandable Subtodo Card matching reference screenshot) */}
          {filteredTodos.length === 0 ? (
            <div className="mt-5 rounded-[16px] border border-dashed border-slate-300/80 bg-slate-50/70 px-6 py-12 text-center dark:border-white/15 dark:bg-white/[0.03]">
              <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                Belum ada tugas yang sesuai filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setTab('all');
                  setPriorityFilter('all');
                  setSearch('');
                }}
                className="sg-btn-soft mt-3 px-4 py-1.5 text-[12px] font-semibold"
              >
                Tampilkan Semua
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {filteredTodos.map((item) => {
                const isExpanded = expandedId === item.id;
                const isOverdue = !item.completed && item.dueDate < TODAY_ISO;
                const pr = PRIORITY_META[item.priority];
                const subtasks = item.subtodos || [];
                const doneSubCount = subtasks.filter((s) => s.done).length;

                return (
                  <div
                    key={item.id}
                    className={`rounded-[16px] transition-all ${
                      isExpanded
                        ? 'border border-slate-200/85 bg-white/85 p-3.5 shadow-2xs dark:border-white/[0.09] dark:bg-white/[0.04]'
                        : 'border border-transparent px-2.5 py-2.5 hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                    } ${item.completed ? 'opacity-65' : ''}`}
                  >
                    {/* Main Todo Row */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleTodo(item.id)}
                          aria-label={`Tandai ${item.completed ? 'belum selesai' : 'selesai'}`}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
                            item.completed
                              ? 'border-[var(--acc)] bg-[var(--acc)] text-white dark:border-[var(--acc-dark)] dark:bg-[var(--acc-dark)]'
                              : 'border-slate-300 bg-white text-transparent hover:border-[var(--acc)] dark:border-white/25 dark:bg-white/[0.05] dark:hover:border-[var(--acc-ink-dark)]'
                          }`}
                        >
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span
                            className={`truncate text-[14px] font-semibold ${
                              item.completed
                                ? 'text-[#587078] line-through dark:text-[#98AEB6]'
                                : 'text-[#1B2B31] dark:text-[#EAF2F4]'
                            }`}
                          >
                            {item.title}
                          </span>
                          {subtasks.length > 0 && (
                            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-[#587078] dark:bg-white/[0.08] dark:text-[#98AEB6]">
                              {doneSubCount}/{subtasks.length}
                            </span>
                          )}
                          <span className="shrink-0 text-[#9FB2BA] dark:text-[#6B838B]">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
                            )}
                          </span>
                        </button>
                      </div>

                      {/* Clean Uppercase Date Badge Pill (strictly cool theme colors) */}
                      <button
                        type="button"
                        onClick={() => onOpenCalendarDate(item.dueDate)}
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide tabular-nums transition-opacity hover:opacity-80 ${
                          isOverdue
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200'
                            : item.completed
                              ? 'bg-slate-100 text-[#587078] dark:bg-white/[0.08] dark:text-[#98AEB6]'
                              : 'bg-sky-50 text-[#0B5E68] dark:bg-[var(--acc-dark)]/18 dark:text-[#7CE0EA]'
                        }`}
                      >
                        {formatUpperDateBadge(item.dueDate)}
                      </button>
                    </div>

                    {/* Expanded Subtodo + Actions Section (matches reference screenshot card) */}
                    {isExpanded && (
                      <div className="mt-3 pl-8">
                        {/* Subtasks Checklist */}
                        {subtasks.length > 0 && (
                          <div className="space-y-2 pb-2">
                            {subtasks.map((sub) => (
                              <div
                                key={sub.id}
                                className="group flex items-center justify-between gap-2"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleToggleSubtask(item, sub.id)}
                                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                                >
                                  <span
                                    className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                                      sub.done
                                        ? 'border-[#1B2B31] bg-[#1B2B31] text-white dark:border-[var(--acc-dark)] dark:bg-[var(--acc-dark)]'
                                        : 'border-slate-300 bg-white text-transparent hover:border-[var(--acc)] dark:border-white/25 dark:bg-white/[0.05]'
                                    }`}
                                  >
                                    <Check className="h-3 w-3" strokeWidth={2.5} />
                                  </span>
                                  <span
                                    className={`truncate text-[13px] ${
                                      sub.done
                                        ? 'font-medium text-[#587078] line-through dark:text-[#98AEB6]'
                                        : 'font-medium text-[#2B3D4E] dark:text-[#D5E4E9]'
                                    }`}
                                  >
                                    {sub.title}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSubtask(item, sub.id)}
                                  aria-label="Hapus subtugas"
                                  className="hidden h-6 w-6 items-center justify-center rounded-full text-[#98AEB6] hover:bg-rose-50 hover:text-rose-600 group-hover:flex dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                                >
                                  <X className="h-3 w-3" strokeWidth={2} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Inline Add Subtask Input */}
                        {addingSubtaskForId === item.id && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleAddSubtask(item);
                            }}
                            className="mb-2.5 flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={subtaskDraft}
                              onChange={(e) => setSubtaskDraft(e.target.value)}
                              placeholder="Tulis subtugas..."
                              className="sg-input h-8 flex-1 rounded-full px-3 text-[12.5px]"
                            />
                            <button
                              type="submit"
                              className="sg-glass-teal h-8 rounded-full px-3 text-[11.5px] font-semibold text-white"
                            >
                              Tambah
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingSubtaskForId(null);
                                setSubtaskDraft('');
                              }}
                              aria-label="Batal"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] hover:bg-slate-100 dark:text-[#98AEB6]"
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          </form>
                        )}

                        {/* Notes + Meta */}
                        {(item.notes || item.linkedModule) && (
                          <div className="mb-2.5 space-y-1 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                            {item.notes && <p className="leading-relaxed">{item.notes}</p>}
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pr.pillClass}`}
                              >
                                Prioritas {pr.label}
                              </span>
                              <span>· {item.linkedModule}</span>
                              {item.reminder !== 'Tidak ada' && (
                                <span className="inline-flex items-center gap-1">
                                  · <Bell className="h-3 w-3" strokeWidth={1.75} /> {item.reminder}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Reference-Style Subtodo Footer Toolbar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.06] pt-2.5 dark:border-white/[0.07]">
                          <button
                            type="button"
                            onClick={() => {
                              setAddingSubtaskForId(
                                addingSubtaskForId === item.id ? null : item.id
                              );
                              setSubtaskDraft('');
                            }}
                            className="sg-btn-secondary inline-flex h-7 items-center gap-1.5 px-3 text-[11.5px] font-semibold"
                          >
                            <Plus className="h-3 w-3" strokeWidth={2} />
                            <span>Subtugas</span>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenCalendarDate(item.dueDate)}
                              className="sg-btn-soft inline-flex h-7 items-center gap-1.5 px-3 text-[11.5px] font-semibold tabular-nums"
                            >
                              <Calendar className="h-3 w-3" strokeWidth={1.75} />
                              <span>{formatRelativeDue(item.dueDate)}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              aria-label="Edit tugas"
                              className="sg-btn-secondary flex h-7 w-7 items-center justify-center text-[#587078] hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:text-[var(--acc-ink-dark)]"
                            >
                              <Pencil className="h-3 w-3" strokeWidth={1.75} />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteTodo(item.id)}
                              aria-label="Hapus tugas"
                              className="sg-btn-danger flex h-7 w-7 items-center justify-center"
                            >
                              <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* RIGHT PANEL: Priority Filter + Quick Stats + Upcoming Deadlines */}
      <aside className="space-y-5 xl:col-span-4">
        <section className="sg-glass-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Filter Prioritas
            </h3>
            {priorityFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setPriorityFilter('all')}
                className="rounded-full px-2 py-0.5 text-[12px] font-semibold text-[var(--acc)] transition-colors hover:bg-[var(--acc)]/10 dark:text-[var(--acc-ink-dark)]"
              >
                Reset
              </button>
            )}
          </div>

          <div className="mt-3.5 space-y-1.5">
            <button
              type="button"
              onClick={() => setPriorityFilter('all')}
              className={`flex w-full items-center justify-between rounded-[11px] px-2.5 py-2 text-left text-[13px] transition-colors ${
                priorityFilter === 'all'
                  ? 'bg-[var(--acc)]/10 font-bold text-[#0B5E68] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]'
                  : 'font-medium text-[#1B2B31] hover:bg-slate-100/80 dark:text-[#EAF2F4] dark:hover:bg-white/[0.05]'
              }`}
            >
              <span>Semua Prioritas</span>
              <span className="tabular-nums text-[12px] opacity-75">{todos.length}</span>
            </button>

            {ALL_PRIORITIES.map((p) => {
              const meta = PRIORITY_META[p];
              const active = priorityFilter === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorityFilter(active ? 'all' : p)}
                  className={`flex w-full items-center justify-between rounded-[11px] px-2.5 py-2 text-left text-[13px] transition-colors ${
                    active
                      ? 'bg-slate-100 font-bold text-[#1B2B31] dark:bg-white/[0.09] dark:text-[#EAF2F4]'
                      : 'font-medium text-[#1B2B31] hover:bg-slate-100/80 dark:text-[#EAF2F4] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                    <span>Prioritas {meta.label}</span>
                  </span>
                  <span className="tabular-nums text-[12px] text-[#587078] dark:text-[#98AEB6]">
                    {priorityCounts[p]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-900/[0.06] pt-4 dark:border-white/[0.08]">
            <div className="rounded-[14px] bg-slate-100/85 p-3 dark:bg-white/[0.05]">
              <p className="text-[11px] font-semibold text-[#587078] dark:text-[#98AEB6]">Aktif</p>
              <p className="mt-1 text-[20px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                {counts.all - counts.completed}
              </p>
            </div>
            <div className="rounded-[14px] bg-[var(--acc)]/10 p-3 dark:bg-[var(--acc-dark)]/18">
              <p className="text-[11px] font-semibold text-[#0B5E68] dark:text-[#7CE0EA]">Selesai</p>
              <p className="mt-1 text-[20px] font-bold leading-none tabular-nums text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                {counts.completed}
              </p>
            </div>
          </div>

          {counts.overdue > 0 && (
            <div className="mt-3 flex items-center justify-between rounded-[14px] bg-rose-50/90 px-3.5 py-2.5 dark:bg-rose-500/15">
              <span className="text-[12px] font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                {counts.overdue} tugas lewat tenggat
              </span>
              <button
                type="button"
                onClick={() => setTab('overdue')}
                className="rounded-full px-2 py-0.5 text-[12px] font-bold text-rose-600 hover:underline dark:text-rose-400"
              >
                Tampilkan
              </button>
            </div>
          )}
        </section>

        <section className="sg-glass-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Tenggat Terdekat
            </h3>
            <button
              type="button"
              onClick={() => onOpenCalendarDate(TODAY_ISO)}
              className="rounded-full px-2 py-0.5 text-[12px] font-semibold text-[var(--acc)] transition-colors hover:bg-[var(--acc)]/10 dark:text-[var(--acc-ink-dark)]"
            >
              Kalender
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Semua tugas telah selesai.
            </p>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              {upcomingDeadlines.map((item) => {
                const isOverdue = item.dueDate < TODAY_ISO;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setExpandedId(item.id);
                      openEdit(item);
                    }}
                    className="group flex w-full items-center justify-between gap-3 rounded-[14px] border border-slate-200/75 bg-white/75 px-3 py-2.5 text-left transition-all hover:border-[var(--acc)]/35 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-[var(--acc-dark)]/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-[#1B2B31] group-hover:text-[var(--acc)] dark:text-[#EAF2F4] dark:group-hover:text-[var(--acc-ink-dark)]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                        {item.linkedModule} · {formatShortDate(item.dueDate)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-[7px] px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${
                        isOverdue
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200'
                          : 'bg-sky-50 text-[#0B5E68] dark:bg-[var(--acc-dark)]/18 dark:text-[#7CE0EA]'
                      }`}
                    >
                      {formatUpperDateBadge(item.dueDate)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </aside>

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setFormOpen(false)}
          />
          <form
            onSubmit={handleSubmit}
            className="sg-glass-modal relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[22px] p-5 sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                {editing ? 'Edit Tugas' : 'Tambah Tugas'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-slate-100 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>

            <div className="space-y-4 text-[13px]">
              <div>
                <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Nama tugas
                </label>
                <input
                  required
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="Contoh: Finalisasi rapor kelas 5"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Tenggat
                  </label>
                  <input
                    required
                    type="date"
                    value={fDueDate}
                    onChange={(e) => setFDueDate(e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Waktu
                  </label>
                  <input
                    type="time"
                    value={fDueTime}
                    onChange={(e) => setFDueTime(e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Prioritas
                  </label>
                  <select
                    value={fPriority}
                    onChange={(e) => setFPriority(e.target.value as TodoPriority)}
                    className={INPUT_CLASS}
                  >
                    <option value="tinggi">Tinggi</option>
                    <option value="sedang">Sedang</option>
                    <option value="rendah">Rendah</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Grup
                  </label>
                  <select
                    value={fCategory}
                    onChange={(e) =>
                      setFCategory(e.target.value as 'tugas-pribadi' | 'tenggat-administrasi')
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="tugas-pribadi">Tugas Pribadi</option>
                    <option value="tenggat-administrasi">Tenggat Administrasi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Modul
                  </label>
                  <select
                    value={fModule}
                    onChange={(e) => setFModule(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {LINKED_MODULES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Pengingat
                  </label>
                  <select
                    value={fReminder}
                    onChange={(e) => setFReminder(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="Tidak ada">Tidak ada</option>
                    <option value="1 jam sebelumnya">1 jam sebelumnya</option>
                    <option value="3 jam sebelumnya">3 jam sebelumnya</option>
                    <option value="1 hari sebelumnya">1 hari sebelumnya</option>
                    <option value="Hari H pagi">Hari H pagi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Catatan
                </label>
                <textarea
                  rows={2}
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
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
