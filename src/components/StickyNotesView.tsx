import {
  Calendar,
  Check,
  CheckSquare,
  ListTodo,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote,
  Trash2,
  UploadCloud,
  X,
} from './icons/SolarIconFamily';
import { useMemo, useState } from 'react';
import { StickyNoteCheckItem, StickyNoteColor, StickyNoteRecord } from '../types';
import { formatShortDate, TODAY_ISO } from '../utils/date';

interface StickyNotesViewProps {
  notes: StickyNoteRecord[];
  onSaveNote: (note: StickyNoteRecord) => void;
  onTogglePin: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onConvertToTodo: (note: StickyNoteRecord) => void;
  onOpenCalendarDate: (iso: string) => void;
  onOpenScheduleImport?: () => void;
}

const COLOR_OPTIONS: Array<{
  id: StickyNoteColor;
  label: string;
  swatch: string;
  cardBg: string;
  cardBorder: string;
  accentText: string;
  divider: string;
}> = [
  {
    id: 'teal',
    label: 'Teal',
    swatch: 'bg-[#5CBCC6]',
    cardBg: 'bg-[#E6F6F7]/90 dark:bg-[#113137]/80',
    cardBorder: 'border-[var(--acc)]/18 dark:border-[var(--acc-dark)]/28',
    accentText: 'text-[#0B5E68] dark:text-[#7CE0EA]',
    divider: 'border-[var(--acc)]/12 dark:border-[var(--acc-dark)]/20',
  },
  {
    id: 'cyan',
    label: 'Langit',
    swatch: 'bg-[#5CC5E0]',
    cardBg: 'bg-[#E8F7FC]/90 dark:bg-[#102E3B]/80',
    cardBorder: 'border-cyan-700/16 dark:border-cyan-400/25',
    accentText: 'text-cyan-800 dark:text-cyan-200',
    divider: 'border-cyan-700/12 dark:border-cyan-400/20',
  },
  {
    id: 'indigo',
    label: 'Lavender',
    swatch: 'bg-[#8F98F8]',
    cardBg: 'bg-[#EEF1FF]/92 dark:bg-[#1D2040]/80',
    cardBorder: 'border-indigo-600/16 dark:border-indigo-400/28',
    accentText: 'text-indigo-700 dark:text-indigo-200',
    divider: 'border-indigo-600/12 dark:border-indigo-400/20',
  },
  {
    id: 'emerald',
    label: 'Mint',
    swatch: 'bg-[#56C596]',
    cardBg: 'bg-[#E9F9F1]/90 dark:bg-[#103025]/80',
    cardBorder: 'border-emerald-700/16 dark:border-emerald-400/26',
    accentText: 'text-emerald-800 dark:text-emerald-200',
    divider: 'border-emerald-700/12 dark:border-emerald-400/20',
  },
  {
    id: 'rose',
    label: 'Mawar',
    swatch: 'bg-[#F08DA2]',
    cardBg: 'bg-[#FDF0F3]/92 dark:bg-[#381A24]/80',
    cardBorder: 'border-rose-600/16 dark:border-rose-400/26',
    accentText: 'text-rose-700 dark:text-rose-200',
    divider: 'border-rose-600/12 dark:border-rose-400/20',
  },
  {
    id: 'slate',
    label: 'Netral',
    swatch: 'bg-[#94A8B0]',
    cardBg: 'bg-white/88 dark:bg-[#1A262B]/88',
    cardBorder: 'border-slate-300/70 dark:border-white/12',
    accentText: 'text-[#334A52] dark:text-[#C8DCE2]',
    divider: 'border-slate-200/80 dark:border-white/10',
  },
];

const COLOR_MAP = Object.fromEntries(COLOR_OPTIONS.map((c) => [c.id, c])) as Record<
  StickyNoteColor,
  (typeof COLOR_OPTIONS)[number]
>;

const TAG_SUGGESTIONS = ['Umum', 'Ide Mengajar', 'Pengingat', 'Kelas V', 'Kelas VI', 'Rapat'];

export function StickyNotesView({
  notes,
  onSaveNote,
  onTogglePin,
  onDeleteNote,
  onConvertToTodo,
  onOpenCalendarDate,
  onOpenScheduleImport,
}: StickyNotesViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'pinned' | StickyNoteColor>('all');
  const [search, setSearch] = useState('');

  // Quick composer bar state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickContent, setQuickContent] = useState('');
  const [quickColor, setQuickColor] = useState<StickyNoteColor>('teal');
  const [quickExpanded, setQuickExpanded] = useState(false);

  // Full editor modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fTitle, setFTitle] = useState('');
  const [fContent, setFContent] = useState('');
  const [fColor, setFColor] = useState<StickyNoteColor>('teal');
  const [fTag, setFTag] = useState('Umum');
  const [fPinned, setFPinned] = useState(false);
  const [fDueDate, setFDueDate] = useState('');
  const [fChecklist, setFChecklist] = useState<StickyNoteCheckItem[]>([]);
  const [newCheckText, setNewCheckText] = useState('');

  const pinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (filterMode === 'pinned' && !note.pinned) return false;
        if (filterMode !== 'all' && filterMode !== 'pinned' && note.color !== filterMode) {
          return false;
        }
        if (!q) return true;
        const inChecklist = (note.checklist || []).some((c) =>
          c.text.toLowerCase().includes(q)
        );
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tag.toLowerCase().includes(q) ||
          inChecklist
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, filterMode, search]);

  const pinnedNotes = filteredNotes.filter((n) => n.pinned);
  const regularNotes = filteredNotes.filter((n) => !n.pinned);

  const openCreateModal = () => {
    setEditingId(null);
    setFTitle('');
    setFContent('');
    setFColor('teal');
    setFTag('Umum');
    setFPinned(false);
    setFDueDate('');
    setFChecklist([]);
    setNewCheckText('');
    setModalOpen(true);
  };

  const openEditModal = (note: StickyNoteRecord) => {
    setEditingId(note.id);
    setFTitle(note.title);
    setFContent(note.content);
    setFColor(note.color);
    setFTag(note.tag || 'Umum');
    setFPinned(note.pinned);
    setFDueDate(note.dueDate || '');
    setFChecklist(note.checklist ? note.checklist.map((c) => ({ ...c })) : []);
    setNewCheckText('');
    setModalOpen(true);
  };

  const handleQuickSave = () => {
    const title = quickTitle.trim();
    const content = quickContent.trim();
    if (!title && !content) return;
    const record: StickyNoteRecord = {
      id: `note-${Date.now()}`,
      title,
      content,
      color: quickColor,
      tag: 'Umum',
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    onSaveNote(record);
    setQuickTitle('');
    setQuickContent('');
    setQuickExpanded(false);
  };

  const handleModalSave = () => {
    const title = fTitle.trim();
    const content = fContent.trim();
    const cleanedChecklist = fChecklist
      .map((item) => ({ ...item, text: item.text.trim() }))
      .filter((item) => item.text.length > 0);
    if (!title && !content && cleanedChecklist.length === 0) return;

    const record: StickyNoteRecord = {
      id: editingId || `note-${Date.now()}`,
      title,
      content,
      color: fColor,
      tag: fTag.trim() || 'Umum',
      pinned: fPinned,
      dueDate: fDueDate || undefined,
      checklist: cleanedChecklist.length > 0 ? cleanedChecklist : undefined,
      updatedAt: new Date().toISOString(),
    };
    onSaveNote(record);
    setModalOpen(false);
  };

  const handleAddChecklistItem = () => {
    const txt = newCheckText.trim();
    if (!txt) return;
    setFChecklist((prev) => [
      ...prev,
      { id: `chk-${Date.now()}-${prev.length}`, text: txt, done: false },
    ]);
    setNewCheckText('');
  };

  const handleToggleCardCheck = (note: StickyNoteRecord, itemId: string) => {
    const nextChecklist = (note.checklist || []).map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    onSaveNote({
      ...note,
      checklist: nextChecklist,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleChangeCardColor = (note: StickyNoteRecord, color: StickyNoteColor) => {
    if (note.color === color) return;
    onSaveNote({
      ...note,
      color,
      updatedAt: new Date().toISOString(),
    });
  };

  const renderNoteCard = (note: StickyNoteRecord) => {
    const theme = COLOR_MAP[note.color] || COLOR_MAP.teal;
    const checklist = note.checklist || [];
    const doneCount = checklist.filter((c) => c.done).length;

    return (
      <article
        key={note.id}
        className={`group flex flex-col rounded-[20px] border p-4 shadow-[0_8px_22px_-14px_rgba(15,52,60,0.2)] backdrop-blur-md transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(15,52,60,0.25)] ${theme.cardBg} ${theme.cardBorder}`}
      >
        {/* Top Meta & Pin */}
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className={`truncate text-[11px] font-bold tracking-[0.02em] ${theme.accentText}`}>
              {note.tag || 'Umum'}
            </span>
            {note.dueDate && (
              <button
                type="button"
                onClick={() => onOpenCalendarDate(note.dueDate!)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#587078] transition-colors hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:text-[var(--acc-ink-dark)]"
                title="Lihat tanggal di Kalender"
              >
                <Calendar className="h-3 w-3" strokeWidth={1.8} />
                <span className="tabular-nums">{formatShortDate(note.dueDate)}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onTogglePin(note.id)}
            aria-label={note.pinned ? 'Lepas sematan' : 'Sematkan catatan'}
            title={note.pinned ? 'Lepas sematan' : 'Sematkan catatan'}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
              note.pinned
                ? 'bg-[var(--acc)]/15 text-[var(--acc)] dark:bg-[var(--acc-dark)]/25 dark:text-[#7CE0EA]'
                : 'text-[#587078]/75 hover:bg-black/[0.06] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:bg-white/[0.1] dark:hover:text-[#EAF2F4]'
            }`}
          >
            {note.pinned ? (
              <PinOff className="h-3.5 w-3.5" strokeWidth={1.9} />
            ) : (
              <Pin className="h-3.5 w-3.5" strokeWidth={1.9} />
            )}
          </button>
        </div>

        {/* Body */}
        <button
          type="button"
          onClick={() => openEditModal(note)}
          className="flex-1 text-left focus:outline-none"
        >
          {note.title && (
            <h3 className="text-[14.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
              {note.title}
            </h3>
          )}
          {note.content && (
            <p
              className={`whitespace-pre-line text-[13px] leading-relaxed text-[#334A52] dark:text-[#C8DCE2] ${
                note.title ? 'mt-1.5' : ''
              }`}
            >
              {note.content}
            </p>
          )}
        </button>

        {/* Interactive Checklist */}
        {checklist.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {checklist.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleToggleCardCheck(note, item.id)}
                className="flex w-full items-start gap-2 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                    item.done
                      ? 'border-[var(--acc)] bg-[var(--acc)] text-white dark:border-[var(--acc-dark)] dark:bg-[var(--acc-dark)] dark:text-[#0E1619]'
                      : 'border-[#587078]/45 bg-white/70 dark:border-white/25 dark:bg-black/20'
                  }`}
                >
                  {item.done && <Check className="h-3 w-3" strokeWidth={2.5} />}
                </span>
                <span
                  className={`text-[12.5px] leading-snug ${
                    item.done
                      ? 'text-[#587078] line-through dark:text-[#7D959E]'
                      : 'text-[#1B2B31] dark:text-[#EAF2F4]'
                  }`}
                >
                  {item.text}
                </span>
              </button>
            ))}
            <p className="pt-0.5 text-[11px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
              {doneCount}/{checklist.length} selesai
            </p>
          </div>
        )}

        {/* Footer Actions & Quick Color Dots */}
        <div
          className={`mt-4 flex items-center justify-between gap-2 border-t pt-2.5 ${theme.divider}`}
        >
          <div className="flex items-center gap-1" role="group" aria-label="Ubah warna catatan">
            {COLOR_OPTIONS.map((c) => {
              const active = note.color === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleChangeCardColor(note, c.id)}
                  title={`Warna ${c.label}`}
                  aria-label={`Ubah warna ke ${c.label}`}
                  className={`h-3.5 w-3.5 rounded-full transition-transform hover:scale-115 ${c.swatch} ${
                    active ? 'ring-2 ring-[#1B2B31]/45 ring-offset-1 ring-offset-white/80 dark:ring-white/60 dark:ring-offset-transparent' : 'opacity-70 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onConvertToTodo(note)}
              title="Salin ke To-do & Pengingat"
              aria-label="Salin ke To-do & Pengingat"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-black/[0.06] hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/[0.1] dark:hover:text-[var(--acc-ink-dark)]"
            >
              <ListTodo className="h-3.5 w-3.5" strokeWidth={1.85} />
            </button>
            <button
              type="button"
              onClick={() => openEditModal(note)}
              title="Ubah catatan"
              aria-label="Ubah catatan"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-black/[0.06] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:bg-white/[0.1] dark:hover:text-[#EAF2F4]"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.85} />
            </button>
            <button
              type="button"
              onClick={() => onDeleteNote(note.id)}
              title="Hapus catatan"
              aria-label="Hapus catatan"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-rose-500/15 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="sg-glass-card rounded-[22px] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Catatan Tempel
            </h2>
            <p className="mt-0.5 text-[12.5px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
              {notes.length} catatan · {pinnedCount} disematkan
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="sg-input flex h-9 flex-1 items-center gap-2 rounded-full px-3.5 sm:w-56 sm:flex-none">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.75} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari catatan..."
                className="w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
              />
            </div>

            {onOpenScheduleImport && (
              <button
                type="button"
                onClick={onOpenScheduleImport}
                title="Impor catatan dari foto edaran atau teks WA"
                className="sg-btn-import inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold"
              >
                <UploadCloud className="h-3.5 w-3.5" strokeWidth={1.9} />
                <span>Impor</span>
              </button>
            )}

            <button
              type="button"
              onClick={openCreateModal}
              className="sg-glass-teal inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>Baru</span>
            </button>
          </div>
        </div>

        {/* Single-row scrollable filter bar */}
        <div className="sg-no-scrollbar mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5">
          <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-slate-200/65 p-1 dark:bg-white/[0.07]">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-semibold transition-all ${
                filterMode === 'all'
                  ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                  : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
              }`}
            >
              Semua ({notes.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('pinned')}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-semibold transition-all ${
                filterMode === 'pinned'
                  ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                  : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
              }`}
            >
              Disematkan ({pinnedCount})
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 pl-1">
            {COLOR_OPTIONS.map((c) => {
              const active = filterMode === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFilterMode(active ? 'all' : c.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-all ${
                    active
                      ? 'border-[var(--acc)]/35 bg-[var(--acc)]/[0.12] text-[#0B5E68] dark:border-[var(--acc-dark)]/45 dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]'
                      : 'border-white/80 bg-white/65 text-[#587078] hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-[#98AEB6] dark:hover:bg-white/10'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${c.swatch}`} />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Quick Capture Composer */}
        <div
          className={`mt-4 rounded-[18px] border p-3 transition-all ${
            COLOR_MAP[quickColor].cardBg
          } ${COLOR_MAP[quickColor].cardBorder}`}
        >
          {quickExpanded && (
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Judul singkat (opsional)..."
              className="mb-1.5 w-full bg-transparent px-1 text-[13.5px] font-bold text-[#1B2B31] placeholder:text-[#587078]/70 focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
            />
          )}
          <textarea
            rows={quickExpanded ? 2 : 1}
            value={quickContent}
            onFocus={() => setQuickExpanded(true)}
            onChange={(e) => setQuickContent(e.target.value)}
            placeholder="Tulis catatan cepat, ide mengajar, atau pengingat..."
            className="w-full resize-none bg-transparent px-1 text-[13px] text-[#1B2B31] placeholder:text-[#587078]/80 focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
          />
          {quickExpanded && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-2 dark:border-white/[0.08]">
              <div className="flex items-center gap-1.5">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setQuickColor(c.id)}
                    aria-label={`Pilih warna ${c.label}`}
                    className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${c.swatch} ${
                      quickColor === c.id
                        ? 'ring-2 ring-[var(--acc)] ring-offset-1 dark:ring-[#7CE0EA] dark:ring-offset-transparent'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuickExpanded(false);
                    setQuickTitle('');
                    setQuickContent('');
                  }}
                  className="sg-btn-secondary h-8 px-3 text-[12px] font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleQuickSave}
                  disabled={!quickTitle.trim() && !quickContent.trim()}
                  className="sg-glass-teal h-8 rounded-full px-4 text-[12px] font-semibold text-white disabled:opacity-45"
                >
                  Simpan
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="sg-glass-card rounded-[22px] px-6 py-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--acc)]/10 text-[var(--acc)] dark:bg-[var(--acc-dark)]/18 dark:text-[var(--acc-ink-dark)]">
            <StickyNote className="h-6 w-6" strokeWidth={1.7} />
          </div>
          <h3 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
            {notes.length === 0
              ? 'Belum ada catatan tempel'
              : 'Tidak ada catatan yang sesuai filter'}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
            {notes.length === 0
              ? 'Catat ide kegiatan belajar, pengingat kelas, atau daftar singkat tanpa perlu membuka agenda penuh.'
              : 'Ubah kata kunci pencarian atau pilih filter Semua untuk melihat seluruh catatan.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {notes.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setFilterMode('all');
                  setSearch('');
                }}
                className="sg-btn-soft h-9 px-4 text-[12.5px] font-semibold"
              >
                Tampilkan Semua
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Buat Catatan Pertama</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {pinnedNotes.length > 0 && (
            <section>
              <p className="mb-2.5 flex items-center gap-1.5 px-1 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#587078] dark:text-[#98AEB6]">
                <Pin className="h-3.5 w-3.5" strokeWidth={1.9} />
                <span>Disematkan</span>
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pinnedNotes.map(renderNoteCard)}
              </div>
            </section>
          )}

          {regularNotes.length > 0 && (
            <section>
              {pinnedNotes.length > 0 && (
                <p className="mb-2.5 px-1 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#587078] dark:text-[#98AEB6]">
                  Catatan Lainnya
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {regularNotes.map(renderNoteCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Full Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B1E24]/35 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="sg-glass-modal max-h-[90dvh] w-full overflow-y-auto rounded-t-[24px] p-5 sm:max-w-[520px] sm:rounded-[24px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-[17px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                {editingId ? 'Ubah Catatan Tempel' : 'Catatan Tempel Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-black/[0.06] dark:text-[#98AEB6] dark:hover:bg-white/[0.1]"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Judul
                </label>
                <input
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="Contoh: Ide Ice Breaking Kelas V"
                  className="sg-input h-10 w-full rounded-[11px] px-3.5 text-[13px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Isi Catatan
                </label>
                <textarea
                  rows={4}
                  value={fContent}
                  onChange={(e) => setFContent(e.target.value)}
                  placeholder="Tulis catatan singkat di sini..."
                  className="sg-input w-full rounded-[11px] px-3.5 py-2.5 text-[13px] leading-relaxed"
                />
              </div>

              {/* Optional Checklist Builder */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  <CheckSquare className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={1.85} />
                  <span>Daftar Centang (Opsional)</span>
                </label>
                {fChecklist.length > 0 && (
                  <div className="mb-2 space-y-1.5">
                    {fChecklist.map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() =>
                            setFChecklist((prev) =>
                              prev.map((p) => (p.id === item.id ? { ...p, done: !p.done } : p))
                            )
                          }
                          className="h-4 w-4 accent-[var(--acc)]"
                        />
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) =>
                            setFChecklist((prev) =>
                              prev.map((p) =>
                                p.id === item.id ? { ...p, text: e.target.value } : p
                              )
                            )
                          }
                          className="sg-input h-8 flex-1 rounded-[8px] px-2.5 text-[12.5px]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFChecklist((prev) => prev.filter((p) => p.id !== item.id))
                          }
                          aria-label="Hapus butir"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[#587078] hover:bg-rose-500/15 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklistItem();
                      }
                    }}
                    placeholder="Tambah poin ceklis lalu Enter..."
                    className="sg-input h-9 flex-1 rounded-[10px] px-3 text-[12.5px]"
                  />
                  <button
                    type="button"
                    onClick={handleAddChecklistItem}
                    className="sg-btn-soft h-9 shrink-0 px-3 text-[12px] font-semibold"
                  >
                    Tambah
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Label
                  </label>
                  <select
                    value={fTag}
                    onChange={(e) => setFTag(e.target.value)}
                    className="sg-input h-9 w-full rounded-[10px] px-3 text-[12.5px] font-medium"
                  >
                    {TAG_SUGGESTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Tautan Tanggal (Opsional)
                  </label>
                  <input
                    type="date"
                    value={fDueDate}
                    min={undefined}
                    onChange={(e) => setFDueDate(e.target.value)}
                    placeholder={TODAY_ISO}
                    className="sg-input h-9 w-full rounded-[10px] px-3 text-[12.5px] tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  <p className="mb-1.5 text-[11.5px] font-semibold text-[#587078] dark:text-[#98AEB6]">
                    Warna Catatan
                  </p>
                  <div className="flex items-center gap-2">
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setFColor(c.id)}
                        title={c.label}
                        aria-label={`Warna ${c.label}`}
                        className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${c.swatch} ${
                          fColor === c.id
                            ? 'ring-2 ring-[var(--acc)] ring-offset-2 dark:ring-[#7CE0EA] dark:ring-offset-[#162126]'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--acc)]/15 bg-[var(--acc)]/[0.06] px-3 py-1.5 text-[12px] font-semibold text-[#0B5E68] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#C8DCE2]">
                  <input
                    type="checkbox"
                    checked={fPinned}
                    onChange={(e) => setFPinned(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--acc)]"
                  />
                  <span>Sematkan di atas</span>
                </label>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--acc)]/10 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleModalSave}
                disabled={
                  !fTitle.trim() &&
                  !fContent.trim() &&
                  fChecklist.every((c) => !c.text.trim())
                }
                className="sg-glass-teal h-9 rounded-full px-5 text-[12.5px] font-semibold text-white disabled:opacity-45"
              >
                Simpan Catatan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
