import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileImage,
  ListTodo,
  Loader2,
  StickyNote,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarEvent,
  EventCategory,
  Role,
  StickyNoteColor,
  StickyNoteRecord,
  TodoItem,
  TodoPriority,
} from '../types';
import { TODAY_ISO } from '../utils/date';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const EVENT_CATEGORY_OPTIONS: Array<{ value: EventCategory; label: string }> = [
  { value: 'agenda-sekolah', label: 'Agenda Sekolah' },
  { value: 'jadwal-mengajar', label: 'Jadwal Mengajar' },
  { value: 'tenggat-administrasi', label: 'Tenggat Administrasi' },
  { value: 'kegiatan-khusus', label: 'Kegiatan Khusus' },
  { value: 'tugas-pribadi', label: 'Tugas Pribadi' },
  { value: 'hari-libur', label: 'Hari Libur' },
];

const TODO_PRIORITY_OPTIONS: Array<{ value: TodoPriority; label: string }> = [
  { value: 'tinggi', label: 'Tinggi' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'rendah', label: 'Rendah' },
];

const NOTE_COLOR_OPTIONS: Array<{ value: StickyNoteColor; label: string; dot: string }> = [
  { value: 'teal', label: 'Teal', dot: 'bg-[var(--acc)]' },
  { value: 'cyan', label: 'Biru', dot: 'bg-sky-500' },
  { value: 'indigo', label: 'Indigo', dot: 'bg-indigo-500' },
  { value: 'emerald', label: 'Hijau', dot: 'bg-emerald-500' },
  { value: 'rose', label: 'Merah Muda', dot: 'bg-rose-500' },
  { value: 'slate', label: 'Netral', dot: 'bg-slate-500' },
];

interface DraftEvent {
  id: string;
  selected: boolean;
  title: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  description: string;
  reminder: string;
}

interface DraftTodo {
  id: string;
  selected: boolean;
  title: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  priority: TodoPriority;
  category: 'tugas-pribadi' | 'tenggat-administrasi';
  linkedModule: string;
  reminder: string;
}

interface DraftNote {
  id: string;
  selected: boolean;
  title: string;
  content: string;
  tag: string;
  dueDate: string;
  color: StickyNoteColor;
}

export interface ScheduleImportCounts {
  events: number;
  todos: number;
  notes: number;
}

interface ScheduleImportModalProps {
  open: boolean;
  onClose: () => void;
  defaultOwner: string;
  defaultRole: Role;
  onSaveEvent: (event: CalendarEvent) => void;
  onSaveTodo: (todo: TodoItem) => void;
  onSaveStickyNote: (note: StickyNoteRecord) => void;
  onSaved?: (counts: ScheduleImportCounts) => void;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

export function ScheduleImportModal({
  open,
  onClose,
  defaultOwner,
  defaultRole,
  onSaveEvent,
  onSaveTodo,
  onSaveStickyNote,
  onSaved,
}: ScheduleImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageMime, setImageMime] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [events, setEvents] = useState<DraftEvent[]>([]);
  const [todos, setTodos] = useState<DraftTodo[]>([]);
  const [notes, setNotes] = useState<DraftNote[]>([]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
  }, [open]);

  const selectedCount = useMemo(() => {
    return (
      events.filter((e) => e.selected && e.title.trim()).length +
      todos.filter((t) => t.selected && t.title.trim()).length +
      notes.filter((n) => n.selected && (n.title.trim() || n.content.trim())).length
    );
  }, [events, todos, notes]);

  const hasResults = events.length > 0 || todos.length > 0 || notes.length > 0;

  if (!open) return null;

  const resetAll = () => {
    setRawText('');
    setImageName('');
    setImageMime('');
    setImageDataUrl('');
    setSummary(null);
    setErrorMsg(null);
    setEvents([]);
    setTodos([]);
    setNotes([]);
  };

  const handleClose = () => {
    if (extracting) return;
    onClose();
  };

  const handleImagePicked = async (file: File | undefined) => {
    if (!file) return;
    const mime = file.type.toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(mime)) {
      setErrorMsg('Format gambar harus JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      setErrorMsg('Ukuran gambar maksimal 7 MB.');
      return;
    }
    setErrorMsg(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      setImageName(file.name);
      setImageMime(mime);
      setImageDataUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat gambar.');
    }
  };

  const handleExtract = async () => {
    if (!imageDataUrl && !rawText.trim()) {
      setErrorMsg('Unggah gambar jadwal/edaran atau tempel teks pesan WA terlebih dahulu.');
      return;
    }
    setExtracting(true);
    setErrorMsg(null);
    setSummary(null);

    try {
      const response = await fetch('/api/gemini/extract-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageDataUrl || undefined,
          mimeType: imageMime || undefined,
          rawText: rawText.trim() || undefined,
          referenceDate: TODAY_ISO,
        }),
      });
      const json = (await response.json()) as {
        error?: string;
        summary?: string;
        events?: Array<Omit<DraftEvent, 'id' | 'selected'>>;
        todos?: Array<Omit<DraftTodo, 'id' | 'selected'>>;
        notes?: Array<Omit<DraftNote, 'id' | 'selected'>>;
      };

      if (!response.ok) {
        throw new Error(json.error || 'Gagal membaca jadwal dari gambar atau teks.');
      }

      const stamp = Date.now();
      setEvents(
        (json.events || []).map((ev, idx) => ({
          ...ev,
          id: `imp-ev-${stamp}-${idx}`,
          selected: true,
        }))
      );
      setTodos(
        (json.todos || []).map((td, idx) => ({
          ...td,
          id: `imp-td-${stamp}-${idx}`,
          selected: true,
        }))
      );
      setNotes(
        (json.notes || []).map((nt, idx) => ({
          ...nt,
          id: `imp-nt-${stamp}-${idx}`,
          selected: true,
        }))
      );
      setSummary(
        json.summary ||
          `Ditemukan ${(json.events || []).length} agenda, ${(json.todos || []).length} to-do, dan ${(json.notes || []).length} catatan tempel.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membaca jadwal dari gambar atau teks.'
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveSelected = () => {
    const pickedEvents = events.filter((e) => e.selected && e.title.trim());
    const pickedTodos = todos.filter((t) => t.selected && t.title.trim());
    const pickedNotes = notes.filter(
      (n) => n.selected && (n.title.trim() || n.content.trim())
    );

    if (pickedEvents.length === 0 && pickedTodos.length === 0 && pickedNotes.length === 0) {
      setErrorMsg('Pilih minimal satu item untuk disimpan.');
      return;
    }

    const stamp = Date.now();
    pickedEvents.forEach((ev, idx) => {
      const record: CalendarEvent = {
        id: `ev-imp-${stamp}-${idx}`,
        title: ev.title.trim().slice(0, 200),
        category: ev.category,
        date: /^\d{4}-\d{2}-\d{2}$/.test(ev.date) ? ev.date : TODAY_ISO,
        startTime: /^\d{2}:\d{2}$/.test(ev.startTime) ? ev.startTime : '08:00',
        endTime: /^\d{2}:\d{2}$/.test(ev.endTime) ? ev.endTime : '09:00',
        location: ev.location.trim().slice(0, 160) || undefined,
        description: ev.description.trim().slice(0, 1500),
        reminder: ev.reminder.trim().slice(0, 80) || '30 menit sebelumnya',
        owner: (defaultOwner || 'Guru Kelas').slice(0, 120),
        status: 'Terjadwal',
      };
      onSaveEvent(record);
    });

    pickedTodos.forEach((td, idx) => {
      const record: TodoItem = {
        id: `td-imp-${stamp}-${idx}`,
        title: td.title.trim().slice(0, 200),
        notes: td.notes.trim().slice(0, 2000) || undefined,
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(td.dueDate) ? td.dueDate : TODAY_ISO,
        dueTime: /^\d{2}:\d{2}$/.test(td.dueTime) ? td.dueTime : '08:00',
        priority: td.priority,
        category: td.category,
        linkedModule: td.linkedModule.trim().slice(0, 80) || 'Umum',
        reminder: td.reminder.trim().slice(0, 80) || '1 hari sebelumnya',
        completed: false,
        createdByRole: defaultRole,
      };
      onSaveTodo(record);
    });

    const nowIso = new Date().toISOString();
    pickedNotes.forEach((nt, idx) => {
      const record: StickyNoteRecord = {
        id: `note-imp-${stamp}-${idx}`,
        title: (nt.title.trim() || nt.content.trim().split('\n')[0] || 'Catatan').slice(0, 200),
        content: nt.content.trim().slice(0, 4000),
        color: nt.color,
        tag: nt.tag.trim().slice(0, 60) || 'Pengumuman',
        pinned: false,
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(nt.dueDate) ? nt.dueDate : undefined,
        updatedAt: nowIso,
      };
      onSaveStickyNote(record);
    });

    onSaved?.({
      events: pickedEvents.length,
      todos: pickedTodos.length,
      notes: pickedNotes.length,
    });
    resetAll();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5">
      <div className="sg-modal-backdrop absolute inset-0" onClick={handleClose} />
      <div className="sg-glass-modal relative z-10 flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[22px]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--acc)]/12 px-5 py-4 dark:border-white/10">
          <div>
            <h3 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Impor Jadwal dari Gambar &amp; Teks WA
            </h3>
            <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
              Unggah foto jadwal/edaran atau tempel pesan WhatsApp — tinjau hasilnya sebelum disimpan ke Kalender, To-do, atau Catatan.
            </p>
          </div>
          <button
            type="button"
            disabled={extracting}
            onClick={handleClose}
            aria-label="Tutup dialog impor jadwal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-[#587078] hover:text-[#1B2B31] dark:border-white/12 dark:bg-white/10 dark:text-[#EAF2F4]"
          >
            <X className="h-4 w-4" strokeWidth={1.9} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Input Source */}
          <div className="grid gap-3.5 sm:grid-cols-12">
            {/* Image Upload Drop Zone */}
            <div className="sm:col-span-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleImagePicked(file);
                }}
              />
              {imageDataUrl ? (
                <div className="relative flex h-full min-h-[144px] flex-col overflow-hidden rounded-[14px] border border-[var(--acc)]/22 bg-white/80 dark:border-white/12 dark:bg-[#162730]">
                  <img
                    src={imageDataUrl}
                    alt={imageName || 'Pratinjau gambar jadwal'}
                    className="h-28 w-full object-cover object-top"
                  />
                  <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                    <span className="truncate font-medium text-[#1B2B31] dark:text-[#EAF2F4]">
                      {imageName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={extracting}
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-md px-2 py-1 text-[11px] font-semibold text-[var(--acc)] hover:bg-[var(--acc)]/10 dark:text-[var(--acc-ink-dark)]"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        disabled={extracting}
                        onClick={() => {
                          setImageName('');
                          setImageMime('');
                          setImageDataUrl('');
                        }}
                        aria-label="Hapus gambar"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-full min-h-[144px] w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[var(--acc)]/32 bg-white/60 px-4 py-5 text-center transition-colors hover:border-[var(--acc)]/55 hover:bg-white/90 dark:border-white/18 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/12 text-sky-700 dark:bg-sky-400/18 dark:text-sky-300">
                    <FileImage className="h-5 w-5" strokeWidth={1.85} />
                  </span>
                  <div>
                    <p className="text-[12.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                      Unggah Foto / Tangkapan Layar
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#587078] dark:text-[#98AEB6]">
                      JPG, PNG, atau WebP · maks. 7 MB
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Raw WhatsApp / Announcement Text */}
            <div className="flex flex-col sm:col-span-7">
              <label
                htmlFor="schedule-raw-text"
                className="mb-1.5 text-[11.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]"
              >
                Tempel Teks Pesan WA / Edaran (Opsional)
              </label>
              <textarea
                id="schedule-raw-text"
                rows={4}
                maxLength={8000}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'Contoh:\nAssalamu’alaikum Bapak/Ibu guru, besok Selasa pukul 09.00 rapat koordinasi di Ruang Guru. Mohon siapkan rekap nilai kelas 5 paling lambat Kamis. Seragam batik.'}
                className="sg-input min-h-[104px] flex-1 resize-none rounded-[12px] px-3 py-2.5 text-[12.5px] leading-relaxed"
              />
            </div>
          </div>

          {/* Extract Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
              Bisa mengisi gambar saja, teks saja, atau keduanya sekaligus.
            </span>
            <div className="flex items-center gap-2">
              {(hasResults || imageDataUrl || rawText.trim()) && (
                <button
                  type="button"
                  disabled={extracting}
                  onClick={resetAll}
                  className="sg-btn-secondary h-9 px-3.5 text-[12px] font-semibold disabled:opacity-50"
                >
                  Bersihkan
                </button>
              )}
              <button
                type="button"
                disabled={extracting || (!imageDataUrl && !rawText.trim())}
                onClick={() => void handleExtract()}
                className="sg-btn-ai inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-4 text-[12.5px] font-semibold disabled:opacity-50"
              >
                {extracting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                    <span>Membaca...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                    <span>{hasResults ? 'Baca Ulang' : 'Baca & Jadwalkan'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-[12px] border border-rose-500/25 bg-rose-50 px-3.5 py-2.5 text-[12px] font-medium text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
              <span>{errorMsg}</span>
            </div>
          )}

          {summary && (
            <div className="flex items-start gap-2 rounded-[12px] border border-sky-500/25 bg-sky-50 px-3.5 py-2.5 text-[12px] font-medium text-sky-900 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-100">
              <UploadCloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" strokeWidth={1.85} />
              <span>{summary}</span>
            </div>
          )}

          {/* Review Results */}
          {events.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                <Calendar className="h-4 w-4 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={1.85} />
                <span>Agenda Kalender ({events.filter((e) => e.selected).length}/{events.length})</span>
              </div>
              <div className="space-y-2">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className={`space-y-2 rounded-[14px] border p-3 transition-colors ${
                      ev.selected
                        ? 'border-[var(--acc)]/22 bg-white dark:border-[var(--acc-dark)]/30 dark:bg-[#162730]'
                        : 'border-slate-200/70 bg-slate-50/70 opacity-65 dark:border-white/10 dark:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={ev.selected}
                        onChange={(e) =>
                          setEvents((prev) =>
                            prev.map((item) =>
                              item.id === ev.id ? { ...item, selected: e.target.checked } : item
                            )
                          )
                        }
                        aria-label={`Pilih agenda ${ev.title}`}
                        className="h-4 w-4 accent-[var(--acc)]"
                      />
                      <input
                        type="text"
                        value={ev.title}
                        onChange={(e) =>
                          setEvents((prev) =>
                            prev.map((item) =>
                              item.id === ev.id ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Judul agenda"
                        className="sg-input h-8 flex-1 rounded-[9px] px-2.5 text-[12.5px] font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setEvents((prev) => prev.filter((i) => i.id !== ev.id))}
                        aria-label="Hapus draf agenda"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                      </button>
                    </div>
                    <div className="grid gap-2 pl-6 sm:grid-cols-4">
                      <input
                        type="date"
                        value={ev.date}
                        onChange={(e) =>
                          setEvents((prev) =>
                            prev.map((item) =>
                              item.id === ev.id ? { ...item, date: e.target.value } : item
                            )
                          )
                        }
                        className="sg-input h-8 rounded-[8px] px-2 text-[11.5px]"
                      />
                      <div className="flex items-center gap-1">
                        <input
                          type="time"
                          value={ev.startTime}
                          onChange={(e) =>
                            setEvents((prev) =>
                              prev.map((item) =>
                                item.id === ev.id ? { ...item, startTime: e.target.value } : item
                              )
                            )
                          }
                          className="sg-input h-8 w-full rounded-[8px] px-2 text-[11.5px]"
                        />
                        <span className="text-[11px] text-[#587078]">-</span>
                        <input
                          type="time"
                          value={ev.endTime}
                          onChange={(e) =>
                            setEvents((prev) =>
                              prev.map((item) =>
                                item.id === ev.id ? { ...item, endTime: e.target.value } : item
                              )
                            )
                          }
                          className="sg-input h-8 w-full rounded-[8px] px-2 text-[11.5px]"
                        />
                      </div>
                      <select
                        value={ev.category}
                        onChange={(e) =>
                          setEvents((prev) =>
                            prev.map((item) =>
                              item.id === ev.id
                                ? { ...item, category: e.target.value as EventCategory }
                                : item
                            )
                          )
                        }
                        className="sg-input h-8 rounded-[8px] px-2 text-[11.5px]"
                      >
                        {EVENT_CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={ev.location}
                        onChange={(e) =>
                          setEvents((prev) =>
                            prev.map((item) =>
                              item.id === ev.id ? { ...item, location: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Lokasi (opsional)"
                        className="sg-input h-8 rounded-[8px] px-2 text-[11.5px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {todos.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                <ListTodo className="h-4 w-4 text-indigo-600 dark:text-indigo-300" strokeWidth={1.85} />
                <span>To-do &amp; Pengingat ({todos.filter((t) => t.selected).length}/{todos.length})</span>
              </div>
              <div className="space-y-2">
                {todos.map((td) => (
                  <div
                    key={td.id}
                    className={`space-y-2 rounded-[14px] border p-3 transition-colors ${
                      td.selected
                        ? 'border-indigo-500/22 bg-white dark:border-indigo-400/30 dark:bg-[#162730]'
                        : 'border-slate-200/70 bg-slate-50/70 opacity-65 dark:border-white/10 dark:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={td.selected}
                        onChange={(e) =>
                          setTodos((prev) =>
                            prev.map((item) =>
                              item.id === td.id ? { ...item, selected: e.target.checked } : item
                            )
                          )
                        }
                        aria-label={`Pilih tugas ${td.title}`}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <input
                        type="text"
                        value={td.title}
                        onChange={(e) =>
                          setTodos((prev) =>
                            prev.map((item) =>
                              item.id === td.id ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Judul tugas"
                        className="sg-input h-8 flex-1 rounded-[9px] px-2.5 text-[12.5px] font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setTodos((prev) => prev.filter((i) => i.id !== td.id))}
                        aria-label="Hapus draf tugas"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                      </button>
                    </div>
                    <div className="grid gap-2 pl-6 sm:grid-cols-3">
                      <input
                        type="date"
                        value={td.dueDate}
                        onChange={(e) =>
                          setTodos((prev) =>
                            prev.map((item) =>
                              item.id === td.id ? { ...item, dueDate: e.target.value } : item
                            )
                          )
                        }
                        className="sg-input h-8 rounded-[8px] px-2 text-[11.5px]"
                      />
                      <select
                        value={td.priority}
                        onChange={(e) =>
                          setTodos((prev) =>
                            prev.map((item) =>
                              item.id === td.id
                                ? { ...item, priority: e.target.value as TodoPriority }
                                : item
                            )
                          )
                        }
                        className="sg-input h-8 rounded-[8px] px-2 text-[11.5px]"
                      >
                        {TODO_PRIORITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            Prioritas {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={td.notes}
                        onChange={(e) =>
                          setTodos((prev) =>
                            prev.map((item) =>
                              item.id === td.id ? { ...item, notes: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Catatan tambahan (opsional)"
                        className="sg-input h-8 rounded-[8px] px-2 text-[11.5px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {notes.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                <StickyNote className="h-4 w-4 text-emerald-600 dark:text-emerald-300" strokeWidth={1.85} />
                <span>Catatan Tempel ({notes.filter((n) => n.selected).length}/{notes.length})</span>
              </div>
              <div className="space-y-2">
                {notes.map((nt) => (
                  <div
                    key={nt.id}
                    className={`space-y-2 rounded-[14px] border p-3 transition-colors ${
                      nt.selected
                        ? 'border-emerald-500/22 bg-white dark:border-emerald-400/30 dark:bg-[#162730]'
                        : 'border-slate-200/70 bg-slate-50/70 opacity-65 dark:border-white/10 dark:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={nt.selected}
                        onChange={(e) =>
                          setNotes((prev) =>
                            prev.map((item) =>
                              item.id === nt.id ? { ...item, selected: e.target.checked } : item
                            )
                          )
                        }
                        aria-label={`Pilih catatan ${nt.title}`}
                        className="h-4 w-4 accent-emerald-600"
                      />
                      <input
                        type="text"
                        value={nt.title}
                        onChange={(e) =>
                          setNotes((prev) =>
                            prev.map((item) =>
                              item.id === nt.id ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Judul catatan"
                        className="sg-input h-8 flex-1 rounded-[9px] px-2.5 text-[12.5px] font-semibold"
                      />
                      <select
                        value={nt.color}
                        onChange={(e) =>
                          setNotes((prev) =>
                            prev.map((item) =>
                              item.id === nt.id
                                ? { ...item, color: e.target.value as StickyNoteColor }
                                : item
                            )
                          )
                        }
                        className="sg-input h-8 rounded-[8px] px-2 text-[11.5px]"
                      >
                        {NOTE_COLOR_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setNotes((prev) => prev.filter((i) => i.id !== nt.id))}
                        aria-label="Hapus draf catatan"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                      </button>
                    </div>
                    <div className="grid gap-2 pl-6 sm:grid-cols-4">
                      <textarea
                        rows={2}
                        value={nt.content}
                        onChange={(e) =>
                          setNotes((prev) =>
                            prev.map((item) =>
                              item.id === nt.id ? { ...item, content: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Isi catatan..."
                        className="sg-input rounded-[8px] px-2.5 py-1.5 text-[12px] sm:col-span-3"
                      />
                      <input
                        type="text"
                        value={nt.tag}
                        onChange={(e) =>
                          setNotes((prev) =>
                            prev.map((item) =>
                              item.id === nt.id ? { ...item, tag: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Label"
                        className="sg-input h-8 self-start rounded-[8px] px-2 text-[11.5px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--acc)]/12 px-5 py-3.5 dark:border-white/10">
          <span className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
            Data yang disimpan langsung tersinkron ke perangkat lain Anda.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={extracting}
              onClick={handleClose}
              className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={extracting || selectedCount === 0}
              onClick={handleSaveSelected}
              className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-5 text-[12.5px] font-bold text-white whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Simpan Terpilih ({selectedCount})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
