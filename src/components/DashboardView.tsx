import { getDayHolidayInfo } from '../data/educationCalendar';
import {
  ArrowRight,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  HeartHandshake,
  ListChecks,
  Loader2,
  MapPin,
  Plus,
  Sun,
  TrendingUp,
  UploadCloud,
  Wand2,
  Wind,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useState } from 'react';
import {
  CalendarEvent,
  NavRoute,
  SchoolData,
  SchoolGuruExtensions,
  TeachingPrepRecord,
  TodoItem,
  UserProfile,
} from '../types';
import { formatShortDate, INDONESIAN_MONTHS, parseIsoDate, TODAY_ISO, TODAY_DAY, INDONESIAN_DAYS_FULL, INDONESIAN_DAYS_SHORT, formatLongDate } from '../utils/date';
import { CATEGORY_PASTEL } from './ScheduleShared';

interface DashboardViewProps {
  school: SchoolData;
  guruExt: SchoolGuruExtensions;
  user?: UserProfile;
  onNavigate: (route: NavRoute) => void;
  onOpenCalendarWithDate: (date?: string) => void;
  onToggleTodo: (todoId: string) => void;
  onStartJournalFromPrep?: (prep: TeachingPrepRecord) => void;
  onSaveEvent?: (ev: CalendarEvent) => void;
  onSaveTodo?: (todo: TodoItem) => void;
  onQuickAddAgenda?: () => void;
  onQuickAddTodo?: () => void;
  onOpenScheduleImport?: () => void;
}

function addDaysIso(baseIso: string, days: number): string {
  const d = parseIsoDate(baseIso);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseQuickCommandFallback(raw: string): {
  kind: 'agenda' | 'todo';
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  priority: 'rendah' | 'sedang' | 'tinggi';
} {
  const lower = raw.toLowerCase();
  let date = TODAY_ISO;
  if (lower.includes('lusa')) date = addDaysIso(TODAY_ISO, 2);
  else if (lower.includes('besok')) date = addDaysIso(TODAY_ISO, 1);

  const timeMatch = raw.match(/\b(?:jam|pukul)?\s*(\d{1,2})[:.](\d{2})\b/i);
  const startTime = timeMatch
    ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`
    : '08:00';
  const startHour = parseInt(startTime.slice(0, 2), 10);
  const endHour = Math.min(startHour + 1, 23);
  const endTime = `${String(endHour).padStart(2, '0')}:${startTime.slice(3, 5)}`;

  const locMatch = raw.match(/\bdi\s+([A-Za-z0-9\s]+?)(?:\s+(?:jam|pukul|besok|lusa|hari)|$)/i);
  const location = locMatch ? locMatch[1].trim() : '';

  const isAgenda =
    /\b(rapat|agenda|upacara|kegiatan|kunjungan|sosialisasi|seminar|workshop|pertemuan|lomba|ujian|evaluasi|briefing)\b/i.test(
      raw
    ) || Boolean(timeMatch);

  const isHigh = /\b(penting|segera|urgent|mendesak|wajib)\b/i.test(raw);
  const cleanedTitle = raw
    .replace(/\b(tolong|bantu|buatkan|tambah|tambahkan|masukkan|catat|jadwalkan|ingatkan)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    kind: isAgenda ? 'agenda' : 'todo',
    title: cleanedTitle || raw.trim(),
    date,
    startTime,
    endTime,
    location,
    priority: isHigh ? 'tinggi' : 'sedang',
  };
}

export function DashboardView({
  school,
  guruExt,
  user: userProp,
  onNavigate,
  onOpenCalendarWithDate,
  onStartJournalFromPrep,
  onSaveEvent,
  onSaveTodo,
  onOpenScheduleImport,
}: DashboardViewProps) {
  const [quickText, setQuickText] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [quickModal, setQuickModal] = useState<'agenda' | 'todo' | null>(null);
  const [nowTime, setNowTime] = useState<Date>(() => new Date());
  const [weather, setWeather] = useState<{
    tempC: number;
    humidity: number;
    windKmh: number;
    code: number;
    label: string;
    loading: boolean;
  }>({
    tempC: 24,
    humidity: 72,
    windKmh: 9,
    code: 2,
    label: 'Cerah Berawan',
    loading: true,
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNowTime(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const describeWeather = (code: number): string => {
      if (code === 0) return 'Cerah';
      if (code <= 2) return 'Cerah Berawan';
      if (code === 3 || (code >= 45 && code <= 48)) return 'Berawan';
      if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'Hujan Ringan';
      if (code >= 95) return 'Hujan Petir';
      return 'Berawan';
    };

    const loadWeather = async (lat: number, lon: number) => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FJakarta`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('weather fetch failed');
        const json = (await res.json()) as {
          current?: {
            temperature_2m?: number;
            relative_humidity_2m?: number;
            weather_code?: number;
            wind_speed_10m?: number;
          };
        };
        if (json.current) {
          const code = Number(json.current.weather_code ?? 2);
          setWeather({
            tempC: Math.round(Number(json.current.temperature_2m ?? 24)),
            humidity: Math.round(Number(json.current.relative_humidity_2m ?? 72)),
            windKmh: Math.round(Number(json.current.wind_speed_10m ?? 9)),
            code,
            label: describeWeather(code),
            loading: false,
          });
          return;
        }
      } catch {
        // Fallback keeps calm Kota Batu weather summary
      }
      setWeather((prev) => ({ ...prev, loading: false }));
    };

    void loadWeather(-7.8671, 112.5239);
    return () => controller.abort();
  }, []);

  // Quick Agenda modal fields
  const [agTitle, setAgTitle] = useState('');
  const [agDate, setAgDate] = useState(TODAY_ISO);
  const [agStart, setAgStart] = useState('08:00');
  const [agEnd, setAgEnd] = useState('09:30');
  const [agLocation, setAgLocation] = useState('');

  // Quick To-do modal fields
  const [tdTitle, setTdTitle] = useState('');
  const [tdDate, setTdDate] = useState(TODAY_ISO);
  const [tdPriority, setTdPriority] = useState<'rendah' | 'sedang' | 'tinggi'>('sedang');

  const openAgendaModal = () => {
    setAgTitle('');
    setAgDate(TODAY_ISO);
    setAgStart('08:00');
    setAgEnd('09:30');
    setAgLocation('');
    setQuickModal('agenda');
  };

  const openTodoModal = () => {
    setTdTitle('');
    setTdDate(TODAY_ISO);
    setTdPriority('sedang');
    setQuickModal('todo');
  };

  const handleSaveAgendaModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agTitle.trim() || !onSaveEvent) return;
    onSaveEvent({
      id: `ev-${Date.now()}`,
      title: agTitle.trim(),
      category: 'agenda-sekolah',
      date: agDate,
      startTime: agStart,
      endTime: agEnd,
      location: agLocation.trim() || undefined,
      description: agTitle.trim(),
      reminder: '30 menit sebelumnya',
      owner: (userProp || school.users.guru).name,
      status: 'Terjadwal',
    });
    setQuickFeedback(`Agenda "${agTitle.trim()}" ditambahkan ke ${formatShortDate(agDate)}.`);
    setQuickModal(null);
    setTimeout(() => setQuickFeedback(null), 3500);
  };

  const handleSaveTodoModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tdTitle.trim() || !onSaveTodo) return;
    onSaveTodo({
      id: `td-${Date.now()}`,
      title: tdTitle.trim(),
      dueDate: tdDate,
      priority: tdPriority,
      category: 'tugas-pribadi',
      linkedModule: 'Beranda',
      reminder: 'Pada hari pelaksanaan',
      completed: false,
      createdByRole: 'guru',
    });
    setQuickFeedback(`To-do "${tdTitle.trim()}" ditambahkan untuk ${formatShortDate(tdDate)}.`);
    setQuickModal(null);
    setTimeout(() => setQuickFeedback(null), 3500);
  };

  const user = userProp || school.users.guru;
  const todaySchedules = school.schedules.filter((s) => s.day === TODAY_DAY);
  const preps = guruExt.teachingPreps || [];
  const [viewDate, setViewDate] = useState(TODAY_ISO);
  const viewDay = INDONESIAN_DAYS_FULL[parseIsoDate(viewDate).getDay()];
  const dayLessons = school.schedules.filter((x) => x.day === viewDay).sort((x, y) => x.startTime.localeCompare(y.startTime));
  const dayInfo = getDayHolidayInfo(viewDate);
  const holiday = dayInfo.isHoliday ? dayInfo.primaryEntry : school.events.find((e) => e.date === viewDate && e.category === 'hari-libur');
  const hhmm = `${String(nowTime.getHours()).padStart(2, '0')}:${String(nowTime.getMinutes()).padStart(2, '0')}`;
  const setTema = (t: string) => {
    document.documentElement.dataset.tema = t;
    window.localStorage.setItem('sahabat_guru_tema', t);
  };
  const attendanceRecords = guruExt.studentAttendance || [];

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickText.trim();
    if (!raw || quickBusy) return;
    setQuickBusy(true);
    setQuickFeedback(null);

    let parsed = parseQuickCommandFallback(raw);
    try {
      const response = await fetch('/api/gemini/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Ubah kalimat perintah guru ini menjadi JSON murni tanpa penjelasan atau markdown. Tanggal hari ini adalah ${TODAY_ISO}. Perintah: "${raw}". Format persis: {"kind":"agenda"|"todo","title":"string singkat","date":"YYYY-MM-DD","startTime":"HH:mm","endTime":"HH:mm","location":"string atau kosong","priority":"rendah"|"sedang"|"tinggi"}`,
          contextTitle: 'Tambah Cepat Agenda/To-do',
          schoolName: school.profile.name,
          schoolJenjang: school.profile.jenjang,
          activeRegulations: [],
        }),
      });
      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        const rawText = String(data?.text || '').trim();
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const obj = JSON.parse(jsonMatch[0]);
          if (obj && typeof obj.title === 'string' && obj.title.trim()) {
            parsed = {
              kind: obj.kind === 'agenda' ? 'agenda' : 'todo',
              title: obj.title.trim(),
              date: /^\d{4}-\d{2}-\d{2}$/.test(String(obj.date)) ? String(obj.date) : parsed.date,
              startTime: /^\d{2}:\d{2}$/.test(String(obj.startTime))
                ? String(obj.startTime)
                : parsed.startTime,
              endTime: /^\d{2}:\d{2}$/.test(String(obj.endTime))
                ? String(obj.endTime)
                : parsed.endTime,
              location: typeof obj.location === 'string' ? obj.location.trim() : parsed.location,
              priority:
                obj.priority === 'tinggi' || obj.priority === 'rendah' ? obj.priority : 'sedang',
            };
          }
        }
      }
    } catch {
      // Fallback parser handles it cleanly
    }

    if (parsed.kind === 'agenda' && onSaveEvent) {
      onSaveEvent({
        id: `ev-${Date.now()}`,
        title: parsed.title,
        category: 'agenda-sekolah',
        date: parsed.date,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        location: parsed.location || undefined,
        description: raw,
        reminder: '30 menit sebelumnya',
        owner: user.name,
        status: 'Terjadwal',
      });
      setQuickFeedback(`Agenda "${parsed.title}" ditambahkan ke ${formatShortDate(parsed.date)}.`);
    } else if (onSaveTodo) {
      onSaveTodo({
        id: `td-${Date.now()}`,
        title: parsed.title,
        dueDate: parsed.date,
        dueTime: parsed.startTime,
        priority: parsed.priority,
        category: 'tugas-pribadi',
        linkedModule: 'Beranda',
        reminder: 'Pada hari pelaksanaan',
        completed: false,
        createdByRole: 'guru',
      });
      setQuickFeedback(`To-do "${parsed.title}" ditambahkan untuk ${formatShortDate(parsed.date)}.`);
    }

    setQuickText('');
    setQuickBusy(false);
    setTimeout(() => setQuickFeedback(null), 3500);
  };

  const upcomingEvents = school.events
    .filter((e) => e.date >= TODAY_ISO && e.category !== 'jadwal-mengajar')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="min-w-0 space-y-4 xl:col-span-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="sg-title text-2xl">{formatLongDate(viewDate)}</h2>
            <p className="text-sm text-[#587078] dark:text-[#98AEB6]">
              {user.shortName}. {weather.loading ? 'Memuat cuaca' : `Kota Batu ${weather.tempC}°C, ${weather.label}, lembap ${weather.humidity}%, angin ${weather.windKmh} km/j`}. {nowTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          <div className="flex" role="group" aria-label="Tema warna">
            {['mint', 'langit', 'lavender'].map((t) => (
              <button key={t} type="button" aria-label={`Tema ${t}`} onClick={() => setTema(t)} className="flex h-11 w-11 items-center justify-center">
                <span data-tema={t} className="sg-swatch h-6 w-6 rounded-full" />
              </button>
            ))}
          </div>
        </div>

        <div className="sg-glass flex gap-1 overflow-x-auto p-1.5">
          {[-3, -2, -1, 0, 1, 2, 3].map((n) => {
            const iso = addDaysIso(TODAY_ISO, n);
            const dt = parseIsoDate(iso);
            return (
              <button key={iso} type="button" aria-pressed={iso === viewDate} onClick={() => setViewDate(iso)}
                className={`min-h-11 min-w-11 flex-1 rounded-xl text-sm font-semibold ${iso === viewDate ? 'sg-grad' : ''}`}>
                {INDONESIAN_DAYS_SHORT[dt.getDay()]}<br />{dt.getDate()}
              </button>
            );
          })}
        </div>

        <form onSubmit={(e) => void handleQuickSubmit(e)} className="space-y-1.5">
          <div className="sg-glass flex flex-wrap items-center gap-2.5 rounded-[16px] px-2.5 py-2 sm:flex-nowrap sm:rounded-full sm:pl-4 sm:pr-2">
            <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 sm:basis-auto">
              <Wand2 className="h-3.5 w-3.5 shrink-0 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={1.75} />
              <input
                type="text"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="Tulis agenda atau to-do, contoh: Rapat besok pukul 09:00"
                aria-label="Tambah cepat agenda atau to-do"
                className="sg-bare-input w-full min-w-0 bg-transparent text-[13px] leading-relaxed text-[#1B2B31] placeholder:text-[#587078]/75 focus:outline-none focus:ring-0 dark:text-[#EAF2F4] dark:placeholder:text-[#8CA3AC]"
              />
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {quickText.trim() ? (
                <button
                  type="submit"
                  disabled={quickBusy}
                  className="sg-glass-teal inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-white disabled:opacity-60"
                >
                  {quickBusy ? (
                    <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} />
                  ) : (
                    <Wand2 className="h-3 w-3" strokeWidth={1.8} />
                  )}
                  <span>{quickBusy ? 'Memproses...' : 'Tambahkan'}</span>
                </button>
              ) : (
                <>
                  {onOpenScheduleImport && (
                    <button
                      type="button"
                      onClick={onOpenScheduleImport}
                      title="Impor jadwal dari foto atau teks WA"
                      className="sg-btn-import inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap px-3 text-[12px] font-semibold"
                    >
                      <UploadCloud className="h-3 w-3" strokeWidth={1.9} />
                      <span>Impor</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openAgendaModal}
                    className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--acc)]/15 bg-white/75 px-3 text-[12px] font-semibold text-[var(--acc)] transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-[var(--acc-ink-dark)] dark:hover:bg-white/[0.12]"
                  >
                    <Plus className="h-3 w-3" strokeWidth={2} />
                    <span>Agenda</span>
                  </button>
                  <button
                    type="button"
                    onClick={openTodoModal}
                    className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--acc)]/15 bg-white/75 px-3 text-[12px] font-semibold text-[#334A52] transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2] dark:hover:bg-white/[0.12]"
                  >
                    <Plus className="h-3 w-3" strokeWidth={2} />
                    <span>To-do</span>
                  </button>
                </>
              )}
            </div>
          </div>
          {quickFeedback && (
            <p className="pl-3 text-[12px] font-medium leading-relaxed text-emerald-700 dark:text-emerald-300">
              {quickFeedback}
            </p>
          )}
        </form>

        <section className="sg-glass p-4">
          {holiday && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">Libur: {'label' in holiday ? holiday.label : holiday.title}</p>}
          {dayLessons.length === 0 && <p className="py-6 text-center text-sm">Tidak ada jadwal pada hari ini.</p>}
          <ol>
            {dayLessons.map((sc) => {
              const prep = preps.find((p) => p.scheduleId === sc.id || (p.date === viewDate && p.className === sc.className && p.subject === sc.subject));
              const now = !holiday && viewDate === TODAY_ISO && hhmm >= sc.startTime && hhmm < sc.endTime;
              return (
                <li key={sc.id} className="grid grid-cols-[3rem_1fr] gap-3" aria-current={now ? 'time' : undefined}>
                  <span className="pt-3 text-sm font-semibold tabular-nums">{sc.startTime}</span>
                  <div className={`mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-2 ${now ? 'sg-grad' : 'sg-soft'}`}>
                    <div className="min-w-0">
                      <p className="font-semibold">{sc.subject}</p>
                      <p className="text-[13px] opacity-80">{sc.className}, sampai {sc.endTime}{now ? ', sedang berlangsung' : ''}</p>
                    </div>
                    <div className="flex gap-1">
                      <button type="button" className="sg-act" onClick={() => onNavigate('persiapan-mengajar')}>{prep ? 'Lihat persiapan' : 'Siapkan'}</button>
                      <button type="button" className="sg-act" onClick={() => (prep && onStartJournalFromPrep ? onStartJournalFromPrep(prep) : onNavigate('jurnal-mengajar'))}>Isi jurnal</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <aside className="space-y-4 xl:col-span-4">
        <section className="sg-glass space-y-2 p-4">
          <h3 className="sg-title text-base">Perlu dikerjakan</h3>
          <button type="button" className="sg-row" onClick={() => onNavigate('daftar-hadir')}>
            <span>Presensi hari ini</span><span>{attendanceRecords.some((r) => r.date === TODAY_ISO) ? 'Tersimpan' : 'Belum disimpan'}</span>
          </button>
          <button type="button" className="sg-row" onClick={() => onNavigate('jurnal-mengajar')}>
            <span>Draf jurnal</span><span>{school.journals.filter((j) => j.status === 'Draf').length}</span>
          </button>
          <button type="button" className="sg-row" onClick={() => onNavigate('todo')}>
            <span>To-do aktif</span><span>{school.todos.filter((t) => !t.completed).length}</span>
          </button>
          <button type="button" className="sg-row" onClick={() => onNavigate('perkembangan-murid')}>
            <span>Catatan BK</span><span>{guruExt.studentProgress.length}</span>
          </button>
        </section>
        <section className="sg-glass space-y-2 p-4">
          <h3 className="sg-title text-base">Agenda terdekat</h3>
          {upcomingEvents.length === 0 && <p className="text-sm">Belum ada agenda.</p>}
          {upcomingEvents.map((ev) => (
            <button key={ev.id} type="button" className="sg-row" onClick={() => onOpenCalendarWithDate(ev.date)}>
              <span>{ev.title}</span><span className="shrink-0">{formatShortDate(ev.date)}</span>
            </button>
          ))}
          <button type="button" className="sg-act" onClick={() => onNavigate('kalender')}>Buka kalender</button>
        </section>
      </aside>

      {/* POPUP: TAMBAH AGENDA DI BERANDA */}
      {quickModal === 'agenda' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setQuickModal(null)}
          />
          <form
            onSubmit={handleSaveAgendaModal}
            className="sg-glass-modal relative z-10 w-full max-w-[420px] space-y-4 rounded-[22px] p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Tambah Agenda
              </h3>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                aria-label="Tutup popup"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] hover:bg-white/70 dark:text-[#98AEB6] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                  Judul agenda
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={agTitle}
                  onChange={(e) => setAgTitle(e.target.value)}
                  placeholder="Contoh: Rapat evaluasi bulanan"
                  className="sg-input w-full rounded-[11px] px-3.5 py-2 text-[13px]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={agDate}
                    onChange={(e) => setAgDate(e.target.value)}
                    className="sg-input w-full rounded-[11px] px-3.5 py-2 text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    Mulai
                  </label>
                  <input
                    type="time"
                    value={agStart}
                    onChange={(e) => setAgStart(e.target.value)}
                    className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    Selesai
                  </label>
                  <input
                    type="time"
                    value={agEnd}
                    onChange={(e) => setAgEnd(e.target.value)}
                    className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    value={agLocation}
                    onChange={(e) => setAgLocation(e.target.value)}
                    placeholder="Aula"
                    className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sg-glass-teal h-9 rounded-full px-5 text-[12.5px] font-semibold text-white"
              >
                Simpan Agenda
              </button>
            </div>
          </form>
        </div>
      )}

      {/* POPUP: TAMBAH TO-DO DI BERANDA */}
      {quickModal === 'todo' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setQuickModal(null)}
          />
          <form
            onSubmit={handleSaveTodoModal}
            className="sg-glass-modal relative z-10 w-full max-w-[400px] space-y-4 rounded-[22px] p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Tambah To-do
              </h3>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                aria-label="Tutup popup"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] hover:bg-white/70 dark:text-[#98AEB6] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                  Nama tugas
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={tdTitle}
                  onChange={(e) => setTdTitle(e.target.value)}
                  placeholder="Contoh: Koreksi latihan pecahan kelas 5"
                  className="sg-input w-full rounded-[11px] px-3.5 py-2 text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={tdDate}
                    onChange={(e) => setTdDate(e.target.value)}
                    className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    Prioritas
                  </label>
                  <select
                    value={tdPriority}
                    onChange={(e) =>
                      setTdPriority(e.target.value as 'rendah' | 'sedang' | 'tinggi')
                    }
                    className="sg-input w-full rounded-[11px] px-3 py-2 text-[13px]"
                  >
                    <option value="rendah">Rendah</option>
                    <option value="sedang">Sedang</option>
                    <option value="tinggi">Tinggi</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sg-glass-teal h-9 rounded-full px-5 text-[12.5px] font-semibold text-white"
              >
                Simpan To-do
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
