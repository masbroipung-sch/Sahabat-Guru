import {
  BookOpenCheck,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FolderCheck,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from './icons/SolarIconFamily';
import { useMemo, useState } from 'react';
import { CATEGORY_LIST, EVENT_CATEGORIES } from '../constants/navigation';
import {
  ArchiveRecord,
  CalendarEvent,
  ClassRoom,
  EventCategory,
  LearningPlanRecord,
  Role,
  SchoolData,
  SchoolDocument,
  StudentAttendanceRecord,
  StudentRecord,
  TeacherAttendanceRecord,
  TeacherDutyRecord,
  TeacherRecord,
} from '../types';
import {
  formatDayMonth,
  formatShortDate,
  INDONESIAN_DAYS_SHORT,
  parseIsoDate,
  TODAY_ISO,
} from '../utils/date';
import { useDocumentPreview } from './DocumentExportPreviewModal';

// ---------------- AGENDA SEKOLAH ----------------
const AGENDA_CATEGORIES = CATEGORY_LIST.filter((c) => c.id !== 'jadwal-mengajar');

const AGENDA_STATUS_BADGE: Record<CalendarEvent['status'], string> = {
  Terjadwal: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/18 dark:text-indigo-200',
  Berlangsung: 'bg-cyan-50 text-[#0B5E68] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]',
  Selesai: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-200',
  Dibatalkan: 'bg-rose-50 text-rose-700 dark:bg-rose-500/18 dark:text-rose-200',
};

export function AgendaSekolahView({
  events,
  onOpenCalendarDate,
}: {
  events: CalendarEvent[];
  onOpenCalendarDate: (date?: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'all' | 'upcoming' | 'done'>('all');
  const [activeCategories, setActiveCategories] = useState<EventCategory[]>(
    AGENDA_CATEGORIES.map((c) => c.id)
  );

  const baseAgendas = useMemo(
    () =>
      events
        .filter((e) => e.category !== 'jadwal-mengajar')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [events]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ev of baseAgendas) {
      map[ev.category] = (map[ev.category] || 0) + 1;
    }
    return map;
  }, [baseAgendas]);

  const filteredAgendas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseAgendas.filter((ev) => {
      if (!activeCategories.includes(ev.category)) return false;
      if (scope === 'upcoming' && (ev.date < TODAY_ISO || ev.status === 'Selesai')) return false;
      if (scope === 'done' && ev.status !== 'Selesai' && ev.date >= TODAY_ISO) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        (ev.location?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [baseAgendas, activeCategories, scope, search]);

  const upcomingAgendas = useMemo(
    () =>
      baseAgendas
        .filter(
          (ev) =>
            activeCategories.includes(ev.category) &&
            ev.date >= TODAY_ISO &&
            ev.status !== 'Selesai'
        )
        .slice(0, 4),
    [baseAgendas, activeCategories]
  );

  const allSelected = activeCategories.length === AGENDA_CATEGORIES.length;

  const toggleCategory = (catId: EventCategory) => {
    setActiveCategories((prev) =>
      prev.includes(catId) ? prev.filter((c) => c !== catId) : [...prev, catId]
    );
  };

  const handleToggleAll = () => {
    setActiveCategories(allSelected ? [] : AGENDA_CATEGORIES.map((c) => c.id));
  };

  const handleReset = () => {
    setActiveCategories(AGENDA_CATEGORIES.map((c) => c.id));
    setSearch('');
    setScope('all');
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:gap-5">
      {/* LEFT PANEL: Reference-Style Date Badge Cards */}
      <div className="min-w-0 xl:col-span-8">
        <section className="sg-glass-card rounded-[22px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                Agenda Sekolah
              </h2>
              <p className="mt-0.5 text-[12.5px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
                Menampilkan {filteredAgendas.length} dari {baseAgendas.length} agenda
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenCalendarDate()}
              className="sg-glass-teal inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
            >
              <Calendar className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Kelola di Kalender</span>
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex w-fit shrink-0 items-center gap-0.5 rounded-full bg-slate-200/65 p-1 dark:bg-white/[0.07]">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'upcoming', label: 'Mendatang' },
                  { id: 'done', label: 'Selesai' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id)}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1 text-[12px] font-semibold transition-all ${
                    scope === item.id
                      ? 'bg-white text-[#1B2B31] shadow-xs dark:bg-[#1E2E35] dark:text-[#EAF2F4]'
                      : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="sg-input flex h-9 items-center gap-2 rounded-full px-3.5 sm:w-56">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.75} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari agenda atau lokasi..."
                className="w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
              />
            </div>
          </div>

          {filteredAgendas.length === 0 ? (
            <div className="mt-5 rounded-[16px] border border-dashed border-slate-300/80 bg-slate-50/70 px-6 py-12 text-center dark:border-white/15 dark:bg-white/[0.03]">
              <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                Belum ada agenda yang sesuai filter
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="sg-btn-soft mt-3 px-4 py-1.5 text-[12px] font-semibold"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {filteredAgendas.map((ev) => {
                const dt = parseIsoDate(ev.date);
                const dayNum = String(dt.getDate()).padStart(2, '0');
                const dayShort = INDONESIAN_DAYS_SHORT[dt.getDay()].toUpperCase();
                const cat = EVENT_CATEGORIES[ev.category];

                return (
                  <div
                    key={ev.id}
                    className="flex flex-col justify-between gap-3 rounded-[16px] border border-slate-200/80 bg-white/85 p-3.5 transition-all hover:border-[var(--acc)]/35 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-[var(--acc-dark)]/40 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-[12px] bg-slate-100/90 py-2 text-center dark:bg-white/[0.06]">
                        <span className="text-[19px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                          {dayNum}
                        </span>
                        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#587078] dark:text-[#98AEB6]">
                          {dayShort}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="text-[14.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                          {ev.title}
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                          <span
                            className={`rounded-[6px] px-2 py-0.5 text-[11px] font-semibold ${AGENDA_STATUS_BADGE[ev.status]}`}
                          >
                            {ev.status}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            {cat.label}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="h-3 w-3 opacity-75" strokeWidth={1.75} />
                            {formatDayMonth(ev.date)} ·{' '}
                            {ev.startTime === '00:00' ? 'Seharian' : `${ev.startTime}–${ev.endTime}`}
                          </span>
                          {ev.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 opacity-75" strokeWidth={1.75} />
                              {ev.location}
                            </span>
                          )}
                        </div>

                        {ev.description && (
                          <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                            {ev.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenCalendarDate(ev.date)}
                      className="sg-btn-soft ml-17 shrink-0 self-start px-3.5 py-1.5 text-[12px] font-semibold sm:ml-0 sm:self-center"
                    >
                      Lihat
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* RIGHT PANEL: Category Filter & Upcoming Feed */}
      <aside className="space-y-5 xl:col-span-4">
        <section className="sg-glass-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Kategori Agenda
            </h3>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-full px-2 py-0.5 text-[12px] font-semibold text-[var(--acc)] transition-colors hover:bg-[var(--acc)]/10 dark:text-[var(--acc-ink-dark)]"
            >
              Reset
            </button>
          </div>

          <div className="mt-3.5 space-y-1.5">
            <button
              type="button"
              onClick={handleToggleAll}
              className="flex w-full items-center justify-between rounded-[11px] px-2 py-1.5 text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-white/[0.05]"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                    allSelected
                      ? 'border-[var(--acc)] bg-[var(--acc)] text-white dark:border-[var(--acc-dark)] dark:bg-[var(--acc-dark)]'
                      : 'border-slate-300 bg-transparent text-transparent dark:border-white/25'
                  }`}
                >
                  <Check className="h-3 w-3" strokeWidth={2.5} />
                </span>
                <span className="text-[13px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Semua Kategori
                </span>
              </span>
              <span className="text-[11.5px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
                {baseAgendas.length}
              </span>
            </button>

            {AGENDA_CATEGORIES.map((cat) => {
              const checked = activeCategories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className="flex w-full items-center justify-between rounded-[11px] px-2 py-1.5 text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-white/[0.05]"
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                        checked
                          ? 'border-transparent text-white'
                          : 'border-slate-300 bg-transparent text-transparent dark:border-white/25'
                      }`}
                      style={checked ? { backgroundColor: cat.color } : undefined}
                    >
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                    </span>
                    <span className="text-[13px] font-medium text-[#1B2B31] dark:text-[#EAF2F4]">
                      {cat.label}
                    </span>
                  </span>
                  <span className="text-[11.5px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
                    {categoryCounts[cat.id] || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="sg-glass-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Agenda Terdekat
            </h3>
            <button
              type="button"
              onClick={() => onOpenCalendarDate()}
              className="rounded-full px-2 py-0.5 text-[12px] font-semibold text-[var(--acc)] transition-colors hover:bg-[var(--acc)]/10 dark:text-[var(--acc-ink-dark)]"
            >
              Kalender
            </button>
          </div>

          {upcomingAgendas.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Belum ada agenda mendatang.
            </p>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              {upcomingAgendas.map((ev) => {
                const dt = parseIsoDate(ev.date);
                const dayNum = String(dt.getDate()).padStart(2, '0');
                const dayShort = INDONESIAN_DAYS_SHORT[dt.getDay()].toUpperCase();
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onOpenCalendarDate(ev.date)}
                    className="group flex w-full items-center gap-3 rounded-[14px] border border-slate-200/75 bg-white/75 p-2.5 text-left transition-all hover:border-[var(--acc)]/35 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-[var(--acc-dark)]/40"
                  >
                    <div className="flex w-11 shrink-0 flex-col items-center justify-center rounded-[10px] bg-slate-100/90 py-1.5 text-center dark:bg-white/[0.06]">
                      <span className="text-[15px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                        {dayNum}
                      </span>
                      <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#587078] dark:text-[#98AEB6]">
                        {dayShort}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-[#1B2B31] group-hover:text-[var(--acc)] dark:text-[#EAF2F4] dark:group-hover:text-[var(--acc-ink-dark)]">
                        {ev.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] tabular-nums text-[#587078] dark:text-[#98AEB6]">
                        {formatShortDate(ev.date)} ·{' '}
                        {ev.startTime === '00:00' ? 'Seharian' : ev.startTime}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}

// ---------------- DATA SISWA ----------------
export function DataSiswaView({
  students,
  classes,
  onSaveStudent,
  onDeleteStudent,
}: {
  students: StudentRecord[];
  classes: ClassRoom[];
  onSaveStudent?: (student: StudentRecord) => void;
  onDeleteStudent?: (id: string) => void;
}) {
  const canEdit = Boolean(onSaveStudent);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('Semua');
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filtered = students.filter((s) => {
    if (classFilter !== 'Semua' && s.className !== classFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.nis.includes(q) ||
      s.nisn.includes(q)
    );
  });

  const openNew = () => {
    setIsNew(true);
    setConfirmDelete(false);
    setEditing({
      id: `st-${Date.now()}`,
      nis: '',
      nisn: '',
      name: '',
      className: classFilter !== 'Semua' ? classFilter : classes[0]?.name || 'Kelas V',
      gender: 'L',
      parentName: '',
      attendanceRate: null,
      status: 'Aktif',
    });
  };

  const openEdit = (student: StudentRecord) => {
    setIsNew(false);
    setConfirmDelete(false);
    setEditing({ ...student });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !onSaveStudent || !editing.name.trim()) return;
    onSaveStudent({
      ...editing,
      name: editing.name.trim(),
      nis: editing.nis.trim(),
      nisn: editing.nisn.trim(),
      parentName: editing.parentName.trim(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="sg-glass overflow-hidden rounded-[20px]">
        <div className="space-y-3.5 border-b border-slate-200/70 px-5 py-4 dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
                Data Siswa
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
                Menampilkan {filtered.length} dari {students.length} siswa terdaftar
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={openNew}
                className="sg-glass-teal inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Siswa</span>
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="sg-input flex h-9 items-center gap-2 rounded-[10px] px-3 sm:w-72">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.7} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIPD, atau NISN..."
                className="sg-bare-input w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="Filter kelas siswa"
              className="sg-input h-9 rounded-[10px] px-3 text-[12.5px] font-medium"
            >
              <option value="Semua">Semua kelas ({students.length})</option>
              {classes.map((c) => {
                const count = students.filter((s) => s.className === c.name).length;
                return (
                  <option key={c.id} value={c.name}>
                    {c.name} ({count})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[700px] text-left text-[13px]">
            <thead>
              <tr>
                <th className="w-12 px-3 py-2.5">No</th>
                <th className="px-4 py-2.5">Nama Siswa</th>
                <th className="px-4 py-2.5">NIPD</th>
                <th className="px-4 py-2.5">NISN</th>
                <th className="px-4 py-2.5">Kelas</th>
                <th className="px-4 py-2.5">L/P</th>
                <th className="px-4 py-2.5">Nama Wali</th>
                <th className="px-4 py-2.5 text-right">Kehadiran</th>
                <th className="px-4 py-2.5">Status</th>
                {canEdit && <th className="w-16 px-3 py-2.5 text-center">Edit</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, idx) => (
                <tr key={s.id}>
                  <td className="px-3 py-3 text-center font-mono text-[12px] tabular-nums text-[#587078] dark:text-[#98AEB6]">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{s.name}</td>
                  <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">
                    {s.nis}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">
                    {s.nisn}
                  </td>
                  <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{s.className}</td>
                  <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{s.gender}</td>
                  <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{s.parentName}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                    {s.attendanceRate !== null ? `${s.attendanceRate}%` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-[6px] border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {s.status}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        aria-label={`Edit ${s.name}`}
                        title="Edit data siswa"
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#DCE7EA] bg-white text-[var(--acc)] transition-colors hover:bg-[var(--acc)] hover:text-white dark:border-white/10 dark:bg-white/[0.06] dark:text-[#7CE0EA]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && canEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="sg-glass w-full max-w-lg space-y-4 rounded-[22px] border border-white/60 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#152228]"
          >
            <div className="flex items-center justify-between border-b border-[#E8F0F2] pb-3 dark:border-white/[0.08]">
              <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                {isNew ? 'Tambah Data Siswa' : 'Edit Data Siswa'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#587078] hover:bg-slate-100 dark:text-[#98AEB6] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  NIPD / NIS
                </label>
                <input
                  type="text"
                  value={editing.nis}
                  onChange={(e) => setEditing({ ...editing, nis: e.target.value })}
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  NISN
                </label>
                <input
                  type="text"
                  value={editing.nisn}
                  onChange={(e) => setEditing({ ...editing, nisn: e.target.value })}
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Kelas
                </label>
                <select
                  value={editing.className}
                  onChange={(e) => setEditing({ ...editing, className: e.target.value })}
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Jenis Kelamin
                </label>
                <select
                  value={editing.gender}
                  onChange={(e) =>
                    setEditing({ ...editing, gender: e.target.value as StudentRecord['gender'] })
                  }
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                  <option value="—">—</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Nama Wali
                </label>
                <input
                  type="text"
                  value={editing.parentName}
                  onChange={(e) => setEditing({ ...editing, parentName: e.target.value })}
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Status
                </label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as StudentRecord['status'] })
                  }
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pindahan">Pindahan</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F0F2] pt-3.5 dark:border-white/[0.08]">
              {!isNew && onDeleteStudent ? (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteStudent(editing.id);
                        setEditing(null);
                      }}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white hover:bg-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Ya, Hapus</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-9 cursor-pointer rounded-full px-3 text-[12.5px] font-semibold text-[#587078]"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                )
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 cursor-pointer rounded-full border border-[#DCE7EA] bg-white px-4 text-[12.5px] font-semibold text-[#334A52] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="sg-glass-teal h-9 cursor-pointer rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  Simpan
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- ADMINISTRASI KELAS ----------------
export function AdministrasiKelasView({
  classes,
  onSaveClass,
  onDeleteClass,
}: {
  classes: ClassRoom[];
  onSaveClass?: (cls: ClassRoom) => void;
  onDeleteClass?: (id: string) => void;
}) {
  const canEdit = Boolean(onSaveClass);
  const [editing, setEditing] = useState<ClassRoom | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const openNew = () => {
    setIsNew(true);
    setConfirmDelete(false);
    setEditing({
      id: `cls-${Date.now()}`,
      name: '',
      grade: 1,
      room: '',
      studentCount: 0,
      homeroomTeacher: '',
    });
  };

  const openEdit = (cls: ClassRoom) => {
    setIsNew(false);
    setConfirmDelete(false);
    setEditing({ ...cls });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !onSaveClass || !editing.name.trim()) return;
    onSaveClass({
      ...editing,
      name: editing.name.trim(),
      room: editing.room.trim(),
      homeroomTeacher: editing.homeroomTeacher.trim(),
      grade: Math.max(1, Math.min(6, Number(editing.grade) || 1)),
      studentCount: Math.max(0, Number(editing.studentCount) || 0),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="sg-glass overflow-hidden rounded-[20px]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-5 py-4 dark:border-white/[0.08]">
          <div>
            <h1 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Administrasi Kelas
            </h1>
            <p className="mt-0.5 text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              {classes.length} rombel terdaftar · Kelola ruang, jumlah siswa, dan wali kelas
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openNew}
              className="sg-glass-teal inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Kelas</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[600px] text-left text-[13px]">
            <thead className="bg-white/45 text-[12px] font-medium text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
              <tr>
                <th className="px-5 py-3">Kelas</th>
                <th className="px-4 py-3">Tingkat</th>
                <th className="px-4 py-3">Ruang</th>
                <th className="px-4 py-3 text-right">Jumlah Siswa</th>
                <th className="px-5 py-3">Wali Kelas</th>
                {canEdit && <th className="w-16 px-3 py-3 text-center">Edit</th>}
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5 font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{c.name}</td>
                  <td className="px-4 py-3.5 tabular-nums text-[#2B3D4E] dark:text-[#C8DCE2]">Tingkat {c.grade}</td>
                  <td className="px-4 py-3.5 text-[#587078] dark:text-[#98AEB6]">{c.room}</td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[var(--acc)] dark:text-[#52C6D2]">
                    {c.studentCount} siswa
                  </td>
                  <td className="px-5 py-3.5 text-[#1B2B31] dark:text-[#EAF2F4]">{c.homeroomTeacher}</td>
                  {canEdit && (
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        aria-label={`Edit ${c.name}`}
                        title="Edit data kelas"
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#DCE7EA] bg-white text-[var(--acc)] transition-colors hover:bg-[var(--acc)] hover:text-white dark:border-white/10 dark:bg-white/[0.06] dark:text-[#7CE0EA]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && canEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="sg-glass w-full max-w-md space-y-4 rounded-[22px] border border-white/60 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#152228]"
          >
            <div className="flex items-center justify-between border-b border-[#E8F0F2] pb-3 dark:border-white/[0.08]">
              <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                {isNew ? 'Tambah Kelas' : 'Edit Kelas'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#587078] hover:bg-slate-100 dark:text-[#98AEB6] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Nama Kelas
                </label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Kelas V"
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Tingkat
                </label>
                <select
                  value={editing.grade}
                  onChange={(e) => setEditing({ ...editing, grade: Number(e.target.value) })}
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                >
                  {[1, 2, 3, 4, 5, 6].map((g) => (
                    <option key={g} value={g}>
                      Tingkat {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Ruang
                </label>
                <input
                  type="text"
                  value={editing.room}
                  onChange={(e) => setEditing({ ...editing, room: e.target.value })}
                  placeholder="Ruang Kelas V"
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Jumlah Siswa
                </label>
                <input
                  type="number"
                  min={0}
                  value={editing.studentCount}
                  onChange={(e) =>
                    setEditing({ ...editing, studentCount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  Wali Kelas
                </label>
                <input
                  type="text"
                  value={editing.homeroomTeacher}
                  onChange={(e) => setEditing({ ...editing, homeroomTeacher: e.target.value })}
                  placeholder="Nama wali kelas"
                  className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F0F2] pt-3.5 dark:border-white/[0.08]">
              {!isNew && onDeleteClass ? (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteClass(editing.id);
                        setEditing(null);
                      }}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white hover:bg-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Ya, Hapus</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-9 cursor-pointer rounded-full px-3 text-[12.5px] font-semibold text-[#587078]"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                )
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 cursor-pointer rounded-full border border-[#DCE7EA] bg-white px-4 text-[12.5px] font-semibold text-[#334A52] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="sg-glass-teal h-9 cursor-pointer rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  Simpan
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- DATA GURU ----------------
export function DataGuruView({ teachers }: { teachers: TeacherRecord[] }) {
  const [search, setSearch] = useState('');
  const filtered = teachers.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.assignment.toLowerCase().includes(q) ||
      t.roleLabel.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="sg-glass overflow-hidden rounded-[20px]">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200/70 px-5 py-4 dark:border-white/[0.08] sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Data Guru
            </h1>
            <p className="mt-0.5 text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Informasi pendidik, status kepegawaian, penugasan, dan beban jam mengajar.
            </p>
          </div>
          <div className="sg-input flex h-9 items-center gap-2 rounded-[10px] px-3 sm:w-64">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.7} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau jabatan..."
              className="sg-bare-input w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[620px] text-left text-[13px]">
            <thead>
              <tr>
                <th className="px-4 py-2.5">Nama Pendidik</th>
                <th className="px-4 py-2.5">NIP</th>
                <th className="px-4 py-2.5">Jabatan</th>
                <th className="px-4 py-2.5">Penugasan</th>
                <th className="px-4 py-2.5 text-right">Beban Jam</th>
                <th className="px-4 py-2.5">Kepegawaian</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3.5 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{t.name}</td>
                  <td className="px-4 py-3.5 tabular-nums text-[#587078] dark:text-[#98AEB6]">{t.nip}</td>
                  <td className="px-4 py-3.5 text-[#2B3D4E] dark:text-[#C8DCE2]">{t.roleLabel}</td>
                  <td className="px-4 py-3.5 text-[#2B3D4E] dark:text-[#C8DCE2]">{t.assignment}</td>
                  <td className="px-4 py-3.5 text-right font-medium tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                    {t.teachingHours} JP
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center rounded-[6px] border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11.5px] font-semibold text-[#334A52] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2]">
                      {t.employmentStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- PRESENSI GURU ----------------
export function PresensiGuruView({
  records,
  onUpdateStatus,
}: {
  records: TeacherAttendanceRecord[];
  onUpdateStatus: (id: string, status: TeacherAttendanceRecord['status']) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
          Presensi Guru
        </h1>
        <p className="mt-1 text-[13.5px] text-[#587078] dark:text-[#98AEB6]">
          Ubah status kehadiran hari ini secara langsung untuk mencoba alur pencatatan operator.
        </p>
      </div>

      <div className="sg-glass overflow-hidden rounded-[20px]">
        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[620px] text-left text-[13px]">
            <thead className="bg-white/45 text-[12px] font-medium text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
              <tr>
                <th className="px-5 py-3">Nama Guru</th>
                <th className="px-4 py-3">Masuk</th>
                <th className="px-4 py-3">Pulang</th>
                <th className="px-4 py-3">Status Kehadiran</th>
                <th className="px-5 py-3">Catatan</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{r.teacherName}</td>
                  <td className="px-4 py-3.5 tabular-nums text-[#2B3D4E] dark:text-[#C8DCE2]">{r.checkIn}</td>
                  <td className="px-4 py-3.5 tabular-nums text-[#2B3D4E] dark:text-[#C8DCE2]">{r.checkOut}</td>
                  <td className="px-4 py-3.5">
                    <select
                      value={r.status}
                      onChange={(e) =>
                        onUpdateStatus(r.id, e.target.value as TeacherAttendanceRecord['status'])
                      }
                      className="sg-input rounded-[7px] px-2.5 py-1 text-[12.5px] font-medium"
                    >
                      <option value="Hadir">Hadir</option>
                      <option value="Izin">Izin</option>
                      <option value="Sakit">Sakit</option>
                      <option value="Dinas Luar">Dinas Luar</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-[#587078] dark:text-[#98AEB6]">{r.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- SURAT & DOKUMEN ----------------
export function SuratDokumenView({
  documents,
  role,
  onUpdateStatus,
}: {
  documents: SchoolDocument[];
  role: Role;
  onUpdateStatus: (id: string, status: SchoolDocument['status']) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
          Surat dan Dokumen
        </h1>
        <p className="mt-1 text-[13.5px] text-[#587078] dark:text-[#98AEB6]">
          Tata persuratan, disposisi, dan persetujuan dokumen sekolah.
        </p>
      </div>

      <div className="sg-glass overflow-hidden rounded-[20px]">
        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[780px] text-left text-[13px]">
            <thead className="bg-white/45 text-[12px] font-medium text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
              <tr>
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-4 py-3">Jenis &amp; Nomor</th>
                <th className="px-4 py-3">Perihal Dokumen</th>
                <th className="px-4 py-3">Tujuan / Pengirim</th>
                <th className="px-4 py-3">Status</th>
                {role === 'kepsek' && <th className="px-5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id} className="align-top transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-[#587078] dark:text-[#98AEB6]">
                    {formatShortDate(doc.date)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <p className="font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{doc.type}</p>
                    <p className="mt-0.5 text-[11.5px] tabular-nums text-[#587078] dark:text-[#98AEB6]">
                      No. {doc.number}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{doc.title}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                      {doc.summary}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-[#2B3D4E] dark:text-[#C8DCE2]">
                    <p>{doc.senderOrRecipient}</p>
                    <p className="mt-0.5 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                      Pengelola: {doc.owner}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11.5px] font-semibold ${
                        doc.status === 'Disetujui'
                          ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : doc.status === 'Menunggu Persetujuan'
                            ? 'border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-400/20 dark:bg-indigo-500/15 dark:text-indigo-300'
                            : doc.status === 'Perlu Revisi'
                              ? 'border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/15 dark:text-rose-300'
                              : 'border-slate-200/80 bg-slate-50 text-[#587078] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#98AEB6]'
                      }`}
                    >
                      {doc.status}
                    </span>
                  </td>
                  {role === 'kepsek' && (
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {doc.status === 'Menunggu Persetujuan' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(doc.id, 'Perlu Revisi')}
                            className="sg-btn-secondary h-8 px-3 text-[12px] font-semibold"
                          >
                            Revisi
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(doc.id, 'Disetujui')}
                            className="sg-btn-success h-8 px-3 text-[12px] font-semibold"
                          >
                            Setujui
                          </button>
                        </div>
                      ) : (
                        <span className="text-[12px] text-[#587078] dark:text-[#98AEB6]">—</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- ARSIP ----------------
export function ArsipView({
  archives,
  plans = [],
  school,
  duties = [],
}: {
  archives: ArchiveRecord[];
  plans?: LearningPlanRecord[];
  school?: SchoolData;
  duties?: TeacherDutyRecord[];
}) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('Semua');

  const schoolYear = school?.profile.academicYear || '2026/2027';

  const unifiedRows: ArchiveRecord[] = [
    ...archives,
    ...plans.map((p) => ({
      id: `arc-plan-${p.id}`,
      code: 'RPP/ATP',
      title: p.title,
      category: 'Perencanaan Pembelajaran',
      year: p.academicYear,
      location: `${p.className} · ${p.subject} (${p.status})`,
      format: 'Digital' as const,
      updatedAt: p.updatedAt,
    })),
    ...(school?.materials || []).map((m) => ({
      id: `arc-mat-${m.id}`,
      code: m.type.toUpperCase().slice(0, 6),
      title: m.title,
      category: 'Perangkat Ajar',
      year: schoolYear,
      location: `${m.className} · ${m.subject} (${m.status})`,
      format: 'Digital' as const,
      updatedAt: m.updatedAt,
    })),
    ...(school?.journals || []).map((j) => ({
      id: `arc-jrn-${j.id}`,
      code: 'JURNAL',
      title: `${j.subject} — ${j.topic}`,
      category: 'Jurnal Mengajar',
      year: schoolYear,
      location: `${j.className} · ${formatShortDate(j.date)} (${j.status})`,
      format: 'Digital' as const,
      updatedAt: j.date,
    })),
    ...duties.map((d) => ({
      id: `arc-dty-${d.id}`,
      code: 'TUGAS',
      title: d.title,
      category: 'Tugas & Kegiatan Guru',
      year: schoolYear,
      location: `${d.category} · ${d.status}`,
      format: 'Digital' as const,
      updatedAt: d.date,
    })),
  ];

  const categories = ['Semua', ...Array.from(new Set(unifiedRows.map((r) => r.category)))];

  const filtered = unifiedRows.filter((row) => {
    if (catFilter !== 'Semua' && row.category !== catFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      row.title.toLowerCase().includes(q) ||
      row.code.toLowerCase().includes(q) ||
      row.category.toLowerCase().includes(q) ||
      row.location.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="sg-glass overflow-hidden rounded-[20px]">
        <div className="space-y-3.5 border-b border-slate-200/70 px-5 py-4 dark:border-white/[0.08]">
          <div>
            <h1 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Arsip Dokumen Administrasi
            </h1>
            <p className="mt-0.5 text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Menampilkan {filtered.length} dokumen terarsip dari seluruh modul pembelajaran.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="sg-input flex h-9 items-center gap-2 rounded-[10px] px-3 sm:w-72">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.7} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari dokumen arsip..."
                className="sg-bare-input w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter kategori arsip"
              className="sg-input h-9 rounded-[10px] px-3 text-[12.5px] font-medium"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[660px] text-left text-[13px]">
            <thead>
              <tr>
                <th className="px-4 py-2.5">Kode</th>
                <th className="px-4 py-2.5">Judul Dokumen</th>
                <th className="px-4 py-2.5">Kategori</th>
                <th className="px-4 py-2.5">Tahun Ajaran</th>
                <th className="px-4 py-2.5">Lokasi / Keterangan</th>
                <th className="px-4 py-2.5">Format</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3.5 font-mono text-[12px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">{a.code}</td>
                  <td className="px-4 py-3.5 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{a.title}</td>
                  <td className="px-4 py-3.5 text-[#2B3D4E] dark:text-[#C8DCE2]">{a.category}</td>
                  <td className="px-4 py-3.5 tabular-nums text-[#587078] dark:text-[#98AEB6]">{a.year}</td>
                  <td className="px-4 py-3.5 text-[#2B3D4E] dark:text-[#C8DCE2]">{a.location}</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center rounded-[6px] border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11.5px] font-semibold text-[#334A52] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2]">
                      {a.format}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- LAPORAN & EVALUASI PEMBELAJARAN ----------------
export function LaporanView({
  school,
  plans = [],
  attendanceRecords = [],
}: {
  school: SchoolData;
  plans?: LearningPlanRecord[];
  attendanceRecords?: StudentAttendanceRecord[];
}) {
  const totalStudents = school.classes.reduce((acc, c) => acc + c.studentCount, 0);
  const completedJournals = school.journals.filter((j) => j.status === 'Selesai').length;
  const completedTodos = school.todos.filter((t) => t.completed).length;

  const formativeCount = school.assessments.filter(
    (a) => a.assessmentGroup === 'formatif' || a.type === 'Asesmen Awal' || a.type === 'Formatif'
  ).length;
  const summativeCount = school.assessments.filter(
    (a) => a.assessmentGroup === 'sumatif' || a.type === 'Sumatif' || a.type === 'Proyek'
  ).length;

  const attendanceTotals = attendanceRecords.reduce(
    (acc, rec) => {
      rec.entries.forEach((e) => {
        acc.total += 1;
        if (e.status === 'Hadir') acc.hadir += 1;
      });
      return acc;
    },
    { hadir: 0, total: 0 }
  );
  const attendancePct =
    attendanceTotals.total > 0
      ? Math.round((attendanceTotals.hadir / attendanceTotals.total) * 100)
      : null;

  const { openPreview } = useDocumentPreview();
  const approvedMaterials = school.materials.filter((m) => m.status === 'Disetujui').length;
  const approvedPlans = plans.filter((p) => p.status === 'Disetujui').length;

  const handlePrintSummary = () => {
    openPreview(
      {
        filename: `Ringkasan_Laporan_${school.profile.name.replace(/\s+/g, '_')}.pdf`,
        title: 'RINGKASAN LAPORAN & EVALUASI PEMBELAJARAN',
        subtitle: `Tahun Pelajaran ${school.profile.academicYear}`,
        orientation: 'portrait',
        kopTop: school.profile.kopHeaderTop,
        kopSub: school.profile.kopHeaderSub,
        logoLeftUrl: school.profile.cityLogoUrl,
        logoRightUrl: school.profile.schoolLogoUrl,
        schoolName: school.profile.name,
        schoolMeta: school.profile.address,
        author: school.profile.principalName || 'Kepala Sekolah',
        sections: [
          {
            heading: 'Ringkasan Capaian Operasional',
            body: `Total murid aktif tercatat sebanyak ${totalStudents} murid pada ${school.classes.length} rombongan belajar. Rata-rata kehadiran murid tercatat sebesar ${attendancePct !== null ? `${attendancePct}%` : 'belum tersedia'} dari ${attendanceRecords.length} sesi daftar hadir.`,
          },
        ],
        tables: [
          {
            caption: 'Indikator Utama Pembelajaran & Administrasi',
            headers: ['Indikator', 'Capaian', 'Keterangan'],
            rows: [
              ['Total Siswa', String(totalStudents), `${school.classes.length} kelas aktif`],
              ['Jurnal Selesai', `${completedJournals}/${school.journals.length}`, 'Jurnal mengajar'],
              ['Perangkat Disetujui', `${approvedMaterials}/${school.materials.length}`, 'Dokumen perangkat ajar'],
              ['Tugas Selesai', `${completedTodos}/${school.todos.length}`, 'Daftar tindak lanjut'],
              ['Cakupan Asesmen', String(formativeCount + summativeCount), `${formativeCount} Formatif · ${summativeCount} Sumatif`],
              ['Perencanaan Pembelajaran', String(plans.length), `${approvedPlans} disetujui`],
            ],
          },
        ],
        signature: {
          leftRole: 'Kepala Sekolah',
          leftName: school.profile.principalName || 'Kepala Sekolah',
          leftNip: school.profile.principalNip,
          rightPlaceDate: `${school.profile.city || 'Batu'}, ${formatShortDate(TODAY_ISO)}`,
          rightRole: 'Penyusun Laporan',
          rightName: school.teachers[0]?.name || school.profile.principalName || 'Wali Kelas',
          rightNip: school.teachers[0]?.nip,
        },
        regulationBasis: ['Evaluasi Internal Satuan Pendidikan'],
        requirementStatus: 'Ringkasan Siap Cetak',
      },
      'pdf'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            Laporan &amp; Evaluasi Pembelajaran
          </h1>
        </div>
        <button
          type="button"
          onClick={handlePrintSummary}
          className="sg-glass-teal inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
        >
          <Printer className="h-4 w-4" strokeWidth={1.65} />
          Cetak ringkasan
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <Users className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Total Siswa
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {totalStudents}
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-100/80 text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]">
            <BookOpenCheck className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Jurnal Selesai
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {completedJournals}
              <span className="ml-0.5 text-[13px] font-medium text-[#587078] dark:text-[#98AEB6]">
                /{school.journals.length}
              </span>
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
            <FolderCheck className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Perangkat Disetujui
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {school.materials.filter((m) => m.status === 'Disetujui').length}
              <span className="ml-0.5 text-[13px] font-medium text-[#587078] dark:text-[#98AEB6]">
                /{school.materials.length}
              </span>
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100/80 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Tugas Selesai
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {completedTodos}
              <span className="ml-0.5 text-[13px] font-medium text-[#587078] dark:text-[#98AEB6]">
                /{school.todos.length}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Evaluasi Pembelajaran Section */}
      <section className="sg-glass space-y-4 rounded-[18px] p-4 sm:p-5">
        <h2 className="text-[13.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
          Evaluasi Pembelajaran Terpadu
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-[14px] border border-[var(--acc)]/[0.08] bg-white/75 p-4 dark:border-white/10 dark:bg-white/[0.04]">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <UserCheck className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
                Kehadiran Murid Tercatat
              </p>
              <p className="mt-1 text-[20px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                {attendancePct !== null ? `${attendancePct}%` : '—'}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Dari {attendanceRecords.length} sesi daftar hadir
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[14px] border border-[var(--acc)]/[0.08] bg-white/75 p-4 dark:border-white/10 dark:bg-white/[0.04]">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-100/80 text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]">
              <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
                Cakupan Asesmen
              </p>
              <p className="mt-1 text-[20px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                {formativeCount + summativeCount}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
                {formativeCount} Formatif · {summativeCount} Sumatif
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[14px] border border-[var(--acc)]/[0.08] bg-white/75 p-4 dark:border-white/10 dark:bg-white/[0.04]">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              <CalendarCheck2 className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
                Perencanaan Pembelajaran
              </p>
              <p className="mt-1 text-[20px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                {plans.length}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                {plans.filter((p) => p.status === 'Disetujui').length} Disetujui
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
