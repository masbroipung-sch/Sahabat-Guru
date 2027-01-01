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
import { formatShortDate, INDONESIAN_MONTHS, parseIsoDate, TODAY_ISO } from '../utils/date';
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

const WEEK_BARS = [
  { day: 'Sen', pct: 62, bar: 'bg-emerald-400/85 dark:bg-emerald-400/75' },
  { day: 'Sel', pct: 48, bar: 'bg-indigo-300/90 dark:bg-indigo-400/75' },
  { day: 'Rab', pct: 78, bar: 'bg-indigo-400/85 dark:bg-indigo-400/85' },
  { day: 'Kam', pct: 92, bar: 'bg-[#0F7682] dark:bg-[#25A4B2]' },
  { day: 'Jum', pct: 58, bar: 'bg-sky-400/85 dark:bg-sky-400/80' },
  { day: 'Sab', pct: 34, bar: 'bg-teal-300/85 dark:bg-[#25A4B2]/60' },
  { day: 'Min', pct: 20, bar: 'bg-slate-300/80 dark:bg-slate-500/60' },
];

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
  const todaySchedules = school.schedules.filter((s) => s.day === 'Kamis');
  const preps = guruExt.teachingPreps || [];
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

  const completedJournals = school.journals.filter((j) => j.status === 'Selesai').length;
  const draftJournals = school.journals.filter((j) => j.status === 'Draf').length;
  const completedTodos = school.todos.filter((t) => t.completed).length;
  const activeTodos = school.todos.filter((t) => !t.completed).length;
  const totalSessions = Math.max(todaySchedules.length, 1);

  const upcomingEvents = school.events
    .filter((e) => e.date >= TODAY_ISO && e.category !== 'jadwal-mengajar')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const kpiCards = [
    {
      label: 'Persiapan Siap',
      value: preps.length,
      sub: `${todaySchedules.length} jadwal hari ini`,
      icon: CalendarCheck2,
      badge: 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
      route: 'persiapan-mengajar' as NavRoute,
    },
    {
      label: 'Jurnal Selesai',
      value: completedJournals,
      sub: draftJournals > 0 ? `${draftJournals} draf menunggu` : 'Semua terisi',
      icon: BookOpenCheck,
      badge: 'bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
      route: 'jurnal-mengajar' as NavRoute,
    },
    {
      label: 'Daftar Hadir',
      value: attendanceRecords.length,
      sub: 'Sesi tercatat',
      icon: ListChecks,
      badge: 'bg-cyan-100/80 text-[#0F7682] dark:bg-[#25A4B2]/20 dark:text-[#67D4DF]',
      route: 'daftar-hadir' as NavRoute,
    },
    {
      label: 'Catatan BK',
      value: guruExt.studentProgress.length,
      sub: 'Observasi aktif',
      icon: HeartHandshake,
      badge: 'bg-sky-100/80 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
      route: 'perkembangan-murid' as NavRoute,
    },
  ];

  // SVG Donut segments (pure teal / indigo / emerald / sky — zero orange/amber/yellow)
  const totalProgressUnits = Math.max(
    preps.length + completedJournals + completedTodos + activeTodos,
    1
  );
  const progressSegments = [
    { label: 'Selesai', count: completedJournals + completedTodos, color: '#0F7682' },
    { label: 'Persiapan', count: preps.length, color: '#6366F1' },
    { label: 'Tugas Aktif', count: activeTodos, color: '#10B981' },
    { label: 'Draf Jurnal', count: draftJournals, color: '#38BDF8' },
  ];
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const recentActivity = [
    {
      id: 'act-1',
      title: 'Persiapan Mengajar',
      desc: preps[0]?.topic || 'Jadwal siap disusun dengan AI',
      time: 'Hari ini',
      icon: CalendarCheck2,
      iconBg: 'bg-emerald-100/90 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
      route: 'persiapan-mengajar' as NavRoute,
    },
    {
      id: 'act-2',
      title: 'Jurnal Mengajar',
      desc: school.journals[0]?.topic || 'Siap diisi setelah KBM',
      time: school.journals[0]?.date ? formatShortDate(school.journals[0].date) : 'Baru',
      icon: BookOpenCheck,
      iconBg: 'bg-indigo-100/90 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
      route: 'jurnal-mengajar' as NavRoute,
    },
    {
      id: 'act-3',
      title: 'Daftar Hadir',
      desc: attendanceRecords[0]?.className
        ? `Tercatat untuk ${attendanceRecords[0].className}`
        : 'Pilih kelas untuk presensi',
      time: attendanceRecords[0]?.date ? formatShortDate(attendanceRecords[0].date) : 'Siap',
      icon: CheckCircle2,
      iconBg: 'bg-cyan-100/90 text-[#0F7682] dark:bg-[#25A4B2]/20 dark:text-[#67D4DF]',
      route: 'daftar-hadir' as NavRoute,
    },
    {
      id: 'act-4',
      title: 'BK & Perilaku',
      desc: guruExt.studentProgress[0]
        ? `${guruExt.studentProgress[0].studentName} · ${guruExt.studentProgress[0].category}`
        : 'Belum ada observasi baru',
      time: guruExt.studentProgress[0]?.date ? formatShortDate(guruExt.studentProgress[0].date) : 'Terkini',
      icon: HeartHandshake,
      iconBg: 'bg-sky-100/90 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
      route: 'perkembangan-murid' as NavRoute,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* MAIN LEFT/CENTER WORKSPACE */}
      <div className="min-w-0 space-y-5 xl:col-span-8">
        {/* Compact Calm Greeting */}
        <div>
          <h2 className="text-[19px] font-bold leading-snug tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[21px]">
            Selamat pagi, {user.shortName}
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
            Ringkasan aktivitas mengajar dan agenda hari ini.
          </p>
        </div>

        {/* Minimalist Quick-Add Agenda / To-do & AI Bar (Popups only, no navigation) */}
        <form onSubmit={(e) => void handleQuickSubmit(e)} className="space-y-1.5">
          <div className="sg-glass flex flex-wrap items-center gap-2.5 rounded-[16px] px-2.5 py-2 sm:flex-nowrap sm:rounded-full sm:pl-4 sm:pr-2">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Wand2 className="h-3.5 w-3.5 shrink-0 text-[#0F7682] dark:text-[#67D4DF]" strokeWidth={1.75} />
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
                    className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-[#0F7682]/15 bg-white/75 px-3 text-[12px] font-semibold text-[#0F7682] transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-[#67D4DF] dark:hover:bg-white/[0.12]"
                  >
                    <Plus className="h-3 w-3" strokeWidth={2} />
                    <span>Agenda</span>
                  </button>
                  <button
                    type="button"
                    onClick={openTodoModal}
                    className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-[#0F7682]/15 bg-white/75 px-3 text-[12px] font-semibold text-[#334A52] transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2] dark:hover:bg-white/[0.12]"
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

        {/* 4 Compact Pastel-Icon KPI Cards */}
        <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {kpiCards.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <button
                key={kpi.label}
                type="button"
                onClick={() => onNavigate(kpi.route)}
                className="sg-glass-interactive flex items-center gap-3.5 rounded-[16px] p-4 text-left"
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${kpi.badge}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
                    {kpi.label}
                  </p>
                  <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                    {kpi.value}
                  </p>
                  <p className="mt-1.5 inline-flex items-start gap-1 text-[11px] font-medium leading-snug text-emerald-700 dark:text-emerald-300">
                    <TrendingUp className="mt-0.5 h-2.5 w-2.5 shrink-0" strokeWidth={2} />
                    <span className="break-words">{kpi.sub}</span>
                  </p>
                </div>
              </button>
            );
          })}
        </section>

        {/* 2-Column Compact Analytics Row (Fits cleanly above the fold) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Progres Mengajar (Donut) */}
          <section className="sg-glass flex flex-col rounded-[18px] p-4 sm:p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[13.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                  Progres Mengajar
                </h3>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                  Status persiapan, jurnal, dan tugas
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="text-[11.5px] font-semibold text-[#0F7682] hover:underline dark:text-[#67D4DF]"
              >
                Ringkasan
              </button>
            </div>

            <div className="mt-4 flex flex-1 flex-col items-center gap-6 sm:flex-row">
              <div className="relative h-[112px] w-[112px] shrink-0">
                <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="13"
                    className="text-[#0F7682]/[0.08] dark:text-white/[0.08]"
                  />
                  {progressSegments.map((seg) => {
                    const segLen = (seg.count / totalProgressUnits) * circumference;
                    const dashOffset = -runningOffset;
                    runningOffset += segLen;
                    if (seg.count <= 0) return null;
                    return (
                      <circle
                        key={seg.label}
                        cx="64"
                        cy="64"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="13"
                        strokeDasharray={`${Math.max(segLen - 2, 1)} ${circumference}`}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[19px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                    {completedJournals + preps.length}
                  </span>
                  <span className="mt-1 text-[10px] font-medium text-[#587078] dark:text-[#98AEB6]">
                    Aktivitas
                  </span>
                </div>
              </div>

              <ul className="w-full flex-1 space-y-2.5 text-[12px]">
                {progressSegments.map((seg) => {
                  const pct = Math.round((seg.count / totalProgressUnits) * 100);
                  return (
                    <li key={seg.label} className="flex items-center justify-between gap-2.5 py-0.5">
                      <span className="flex items-center gap-2 font-medium text-[#334A52] dark:text-[#C8DCE2]">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: seg.color }}
                        />
                        {seg.label}
                      </span>
                      <span className="flex items-center gap-2.5 tabular-nums">
                        <span className="font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                          {seg.count}
                        </span>
                        <span className="w-8 text-right text-[11px] text-[#587078] dark:text-[#98AEB6]">
                          {pct}%
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          {/* Aktivitas Mingguan (Pastel Bar Chart) */}
          <section className="sg-glass flex flex-col justify-between rounded-[18px] p-4 sm:p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                Aktivitas Mingguan
              </h3>
              <span className="text-[11px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
                {totalSessions} sesi per hari
              </span>
            </div>

            <div className="mt-4 flex h-[112px] items-end justify-between gap-2 px-1">
              {WEEK_BARS.map((b) => (
                <div key={b.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      className={`w-full max-w-[18px] rounded-full ${b.bar} transition-all`}
                      style={{ height: `${b.pct}%` }}
                    />
                  </div>
                  <span className="text-[10.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
                    {b.day}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Bottom Strip: Jadwal Mengajar Hari Ini */}
        <section className="sg-glass rounded-[18px] p-4 sm:p-5">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <h3 className="text-[13.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
              Jadwal Hari Ini
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('persiapan-mengajar')}
              className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#587078] hover:text-[#0F7682] dark:text-[#98AEB6] dark:hover:text-[#67D4DF]"
            >
              <span>Lihat semua</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {todaySchedules.slice(0, 3).map((sc) => {
              const prep = preps.find(
                (p) =>
                  p.scheduleId === sc.id ||
                  (p.date === TODAY_ISO && p.className === sc.className && p.subject === sc.subject)
              );
              return (
                <div
                  key={sc.id}
                  className="flex flex-col justify-between rounded-[16px] border border-slate-200/80 bg-white/85 p-4 transition-all hover:border-[#0F7682]/35 dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-[#25A4B2]/35"
                >
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tabular-nums text-[#0F7682] dark:text-[#67D4DF]">
                      <Clock className="h-3 w-3" strokeWidth={1.85} />
                      {sc.startTime}–{sc.endTime}
                    </p>
                    <p className="mt-1.5 break-words text-[13.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                      {sc.subject}
                    </p>
                    <p className="mt-1 break-words text-[12px] text-[#587078] dark:text-[#98AEB6]">
                      {sc.className} · {sc.room}
                    </p>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-900/[0.06] pt-3 dark:border-white/[0.07]">
                    <button
                      type="button"
                      onClick={() => onNavigate('persiapan-mengajar')}
                      className="sg-btn-secondary h-7 px-3 text-[11.5px] font-semibold"
                    >
                      {prep ? 'Persiapan' : 'Siapkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (prep && onStartJournalFromPrep) {
                          onStartJournalFromPrep(prep);
                        } else {
                          onNavigate('jurnal-mengajar');
                        }
                      }}
                      className="sg-btn-soft inline-flex h-7 items-center gap-1 px-3 text-[11.5px] font-semibold"
                    >
                      <span>Isi Jurnal</span>
                      <ArrowRight className="h-3 w-3" strokeWidth={2} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* RIGHT RAIL — Jam & Cuaca, Aktivitas Terbaru & Agenda Terdekat */}
      <aside className="space-y-5 xl:col-span-4">
        {/* Widget Jam & Cuaca */}
        {(() => {
          const timeStr = nowTime.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          });
          const dateStr = nowTime.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
          const WeatherIcon =
            weather.code === 0
              ? Sun
              : weather.code <= 2
                ? CloudSun
                : weather.code >= 95
                  ? CloudLightning
                  : weather.code >= 51
                    ? CloudRain
                    : Cloud;

          return (
            <section className="sg-glass rounded-[18px] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F7682] dark:text-[#67D4DF]">
                    <MapPin className="h-3 w-3 shrink-0" strokeWidth={1.85} />
                    <span className="truncate">{school.profile.city || 'Kota Batu'}</span>
                  </p>
                  <p className="mt-1 font-mono text-[26px] font-extrabold leading-none tracking-tight text-[#1B2B31] tabular-nums dark:text-[#EAF2F4]">
                    {timeStr}
                  </p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
                    {dateStr}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end text-right">
                  <div className="flex items-center gap-2 rounded-[14px] bg-[#0F7682]/10 px-3 py-2 dark:bg-[#25A4B2]/18">
                    <WeatherIcon className="h-5 w-5 text-[#0F7682] dark:text-[#67D4DF]" strokeWidth={1.8} />
                    <span className="font-mono text-[18px] font-bold leading-none text-[#1B2B31] tabular-nums dark:text-[#EAF2F4]">
                      {weather.tempC}°C
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    {weather.label}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[#0F7682]/10 pt-2.5 text-[11px] text-[#587078] dark:border-white/[0.08] dark:text-[#98AEB6]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Droplets className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" strokeWidth={1.8} />
                  Kelembapan {weather.humidity}%
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Wind className="h-3.5 w-3.5 text-[#0F7682] dark:text-[#67D4DF]" strokeWidth={1.8} />
                  Angin {weather.windKmh} km/j
                </span>
              </div>
            </section>
          );
        })()}

        {/* Aktivitas Terbaru */}
        <section className="sg-glass rounded-[18px] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-[13.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
              Aktivitas Terbaru
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('jurnal-mengajar')}
              className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#587078] hover:text-[#0F7682] dark:text-[#98AEB6] dark:hover:text-[#67D4DF]"
            >
              <span>Semua</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          <ul className="space-y-2">
            {recentActivity.map((act) => {
              const Icon = act.icon;
              return (
                <li key={act.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(act.route)}
                    className="flex w-full items-center gap-3 rounded-[12px] p-2 text-left transition-colors hover:bg-white/60 dark:hover:bg-white/[0.06]"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${act.iconBg}`}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[12.5px] font-semibold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                        {act.title}
                      </p>
                      <p className="mt-0.5 break-words text-[11.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                        {act.desc}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-medium tabular-nums text-[#587078]/80 dark:text-[#98AEB6]/80">
                      {act.time}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Agenda Terdekat */}
        <section className="sg-glass rounded-[18px] p-4 sm:p-5">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <h3 className="text-[13.5px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
              Agenda Terdekat
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('kalender')}
              className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#587078] hover:text-[#0F7682] dark:text-[#98AEB6] dark:hover:text-[#67D4DF]"
            >
              <span>Kalender</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
              Belum ada agenda mendatang.
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingEvents.map((ev) => {
                const dt = parseIsoDate(ev.date);
                const tone = CATEGORY_PASTEL[ev.category];
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onOpenCalendarWithDate(ev.date)}
                    className="flex w-full items-center gap-3 rounded-[14px] border border-slate-200/75 bg-white/75 p-2.5 text-left transition-all hover:border-[#0F7682]/35 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-[#25A4B2]/35"
                  >
                    <div className="flex w-11 shrink-0 flex-col items-center justify-center rounded-[10px] bg-slate-100/90 py-1.5 text-center dark:bg-white/[0.06]">
                      <span className="text-[16px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                        {String(dt.getDate()).padStart(2, '0')}
                      </span>
                      <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-wider text-[#587078] dark:text-[#98AEB6]">
                        {INDONESIAN_MONTHS[dt.getMonth()].slice(0, 3)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: tone.dot }}
                        />
                        <p className="truncate text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                          {ev.title}
                        </p>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] tabular-nums text-[#587078] dark:text-[#98AEB6]">
                        {ev.startTime === '00:00' ? 'Seharian' : `${ev.startTime}–${ev.endTime}`}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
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
