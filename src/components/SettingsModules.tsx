import {
  Building2,
  Check,
  ChevronRight,
  FileImage,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  UserRound,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ROLE_LABELS } from '../constants/navigation';
import {
  ClassRoom,
  ModuleConfig,
  ModuleKey,
  Role,
  SchoolProfile,
  TeacherRecord,
  UserProfile,
} from '../types';
import {
  NameSourceMode,
  ResolvedIdentity,
  suggestGreetingFromTeacher,
  UserIdentityPrefs,
} from '../utils/identity';
import { Avatar } from './Avatar';
import { FontScale } from './TopBar';

const BRAND_COLORS = ['#0F7682', '#25A4B2', '#4F46E5', '#059669', '#1B2B31'];

const DEFAULT_YEAR_OPTIONS = ['2024/2025', '2025/2026', '2026/2027', '2027/2028'];

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const FONT_SCALE_OPTIONS: Array<{ value: FontScale; label: string; sample: string }> = [
  { value: 'normal', label: 'Normal', sample: 'A' },
  { value: 'lg', label: 'Besar', sample: 'A+' },
  { value: 'xl', label: 'Sangat Besar', sample: 'A++' },
];

const STUDIO_INPUT =
  'h-10 w-full rounded-[10px] border-0 bg-[#F4F6F9] px-3.5 text-[13px] text-[#1B2B31] placeholder:text-[#94A3B8] transition-all hover:bg-[#EEF2F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--acc)]/25 disabled:opacity-60 dark:bg-white/[0.06] dark:text-[#EAF2F4] dark:placeholder:text-[#64748B] dark:hover:bg-white/[0.09] dark:focus:bg-[#162228]';

const STUDIO_LABEL = 'mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]';

function LogoUploadDropzone({
  label,
  hint,
  value,
  disabled,
  onChange,
  onError,
  extraSlot,
}: {
  label: string;
  hint: string;
  value?: string;
  disabled?: boolean;
  onChange: (dataUrl?: string) => void;
  onError: (msg: string) => void;
  extraSlot?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const readLogoFile = (file: File | undefined) => {
    if (!file || disabled) return;
    if (!file.type.startsWith('image/')) {
      onError('Pilih file gambar (PNG, JPG, SVG, atau WEBP).');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      onError('Ukuran gambar maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
      }
    };
    reader.onerror = () => onError('Gagal membaca file gambar.');
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{label}</p>
          <p className="text-[11px] text-[#8B98A5] dark:text-[#7E959E]">{hint}</p>
        </div>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            aria-label={`Hapus ${label}`}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Hapus</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={(e) => {
          readLogoFile(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
        disabled={disabled}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          readLogoFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex w-full items-center gap-3.5 rounded-[14px] border border-dashed px-4 py-3.5 text-left transition-colors disabled:opacity-60 ${
          dragging
            ? 'border-[var(--acc)] bg-[var(--acc)]/[0.06]'
            : 'border-slate-300 bg-[#FAFBFC] hover:border-[var(--acc)]/50 hover:bg-[#F4F6F9] dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-[var(--acc-ink-dark)]/45'
        }`}
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-white shadow-xs dark:bg-[#162126]">
          {value ? (
            <img src={value} alt={label} className="h-full w-full object-contain p-1" />
          ) : (
            <UploadCloud className="h-5 w-5 text-[#64748B] dark:text-[#98AEB6]" strokeWidth={1.7} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
            {value ? 'Ganti gambar atau seret ke sini' : 'Pilih gambar atau seret & lepas di sini'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8B98A5] dark:text-[#7E959E]">
            PNG, JPG, WEBP, atau SVG, maks. 2 MB
          </p>
        </div>
      </button>

      {extraSlot}
    </div>
  );
}

type SettingsTabId = 'akun' | 'tampilan' | 'sekolah' | 'kop';

// ---------------- PENGATURAN & PROFIL (SPLIT-SCREEN STUDIO) ----------------
export function ProfilSekolahView({
  profile,
  canEdit,
  onSaveProfile,
  fontScale = 'normal',
  onChangeFontScale,
  theme = 'light',
  onToggleTheme,
  identity,
  identityPrefs,
  classes = [],
  teachers = [],
  onSaveIdentityPrefs,
  onResetIdentityPrefs,
}: {
  profile: SchoolProfile;
  canEdit: boolean;
  onSaveProfile: (updated: SchoolProfile) => void;
  fontScale?: FontScale;
  onChangeFontScale?: (scale: FontScale) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  identity?: ResolvedIdentity;
  identityPrefs?: UserIdentityPrefs | null;
  classes?: ClassRoom[];
  teachers?: TeacherRecord[];
  onSaveIdentityPrefs?: (next: UserIdentityPrefs) => void;
  onResetIdentityPrefs?: () => void;
}) {
  const [tab, setTab] = useState<SettingsTabId>('akun');
  const [form, setForm] = useState<SchoolProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [newYearInput, setNewYearInput] = useState('');
  const [addingYear, setAddingYear] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [prefsDraft, setPrefsDraft] = useState<UserIdentityPrefs>(() => ({
    nameSource: identityPrefs?.nameSource || 'account',
    customShortName: identityPrefs?.customShortName || identity?.accountShortName || '',
    customFullName: identityPrefs?.customFullName || identity?.accountDisplayName || '',
    customNip: identityPrefs?.customNip || identity?.user.nip || '',
    assignedClass: identityPrefs?.assignedClass || identity?.user.assignedClass || '',
    customAvatarUrl: identityPrefs?.customAvatarUrl,
    homeroomClassId: identityPrefs?.homeroomClassId || '',
  }));

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  useEffect(() => {
    setPrefsDraft({
      nameSource: identityPrefs?.nameSource || 'account',
      customShortName: identityPrefs?.customShortName || identity?.accountShortName || '',
      customFullName: identityPrefs?.customFullName || identity?.accountDisplayName || '',
      customNip: identityPrefs?.customNip || identity?.user.nip || '',
      assignedClass: identityPrefs?.assignedClass || identity?.user.assignedClass || '',
      customAvatarUrl: identityPrefs?.customAvatarUrl,
      homeroomClassId: identityPrefs?.homeroomClassId || '',
    });
  }, [
    identityPrefs,
    identity?.accountShortName,
    identity?.accountDisplayName,
    identity?.user.nip,
    identity?.user.assignedClass,
  ]);

  const yearOptions = useMemo(() => {
    const base =
      form.academicYearOptions && form.academicYearOptions.length > 0
        ? form.academicYearOptions
        : DEFAULT_YEAR_OPTIONS;
    const set = new Set([...base, form.academicYear]);
    return Array.from(set).filter(Boolean).sort();
  }, [form.academicYearOptions, form.academicYear]);

  const handleAddYearOption = () => {
    const cleaned = newYearInput.trim();
    if (!cleaned) return;
    const nextOptions = Array.from(new Set([...yearOptions, cleaned])).sort();
    setForm({ ...form, academicYear: cleaned, academicYearOptions: nextOptions });
    setNewYearInput('');
    setAddingYear(false);
  };

  const handleLogoChange = (
    field: 'cityLogoUrl' | 'schoolLogoUrl' | 'otherLogoUrl',
    dataUrl?: string
  ) => {
    setUploadError(null);
    const updated = { ...form, [field]: dataUrl };
    setForm(updated);
    onSaveProfile(updated);
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAvatarError('Pilih file gambar (PNG, JPG, atau WEBP).');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setAvatarError('Ukuran foto maksimal 2 MB.');
      return;
    }
    setAvatarError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const next = { ...prefsDraft, customAvatarUrl: reader.result };
        setPrefsDraft(next);
        onSaveIdentityPrefs?.(next);
      }
    };
    reader.onerror = () => setAvatarError('Gagal membaca file gambar.');
    reader.readAsDataURL(file);
  };

  const handleSelectHomeroom = (classId: string) => {
    const room = classes.find((c) => c.id === classId);
    if (!room) {
      setPrefsDraft({ ...prefsDraft, homeroomClassId: '' });
      return;
    }
    const teacherMatch = teachers.find(
      (t) => t.name.trim().toLowerCase() === room.homeroomTeacher.trim().toLowerCase()
    );
    const nip = teacherMatch?.nip || '';
    const greeting = suggestGreetingFromTeacher(room.homeroomTeacher, nip);
    setPrefsDraft({
      ...prefsDraft,
      nameSource: 'homeroom',
      homeroomClassId: room.id,
      assignedClass: room.name,
      customFullName: room.homeroomTeacher,
      customShortName: greeting,
      customNip: nip,
    });
  };

  const selectedHomeroom = useMemo(
    () => classes.find((c) => c.id === prefsDraft.homeroomClassId) || null,
    [classes, prefsDraft.homeroomClassId]
  );

  const previewAvatarUrl = (() => {
    if (prefsDraft.customAvatarUrl !== undefined) return prefsDraft.customAvatarUrl;
    if (prefsDraft.nameSource === 'homeroom' && selectedHomeroom && identity?.isSignedIn) {
      const samePerson = selectedHomeroom.homeroomTeacher
        .toLowerCase()
        .includes(identity.accountShortName.toLowerCase());
      return samePerson ? identity.accountPhotoUrl : '';
    }
    return identity?.isSignedIn ? identity.accountPhotoUrl : identity?.user.avatarUrl || '';
  })();

  const previewDisplayName =
    prefsDraft.nameSource === 'account'
      ? identity?.accountDisplayName || ''
      : prefsDraft.nameSource === 'homeroom' && selectedHomeroom
        ? selectedHomeroom.homeroomTeacher
        : prefsDraft.customFullName || identity?.accountDisplayName || '';

  const previewShortName =
    prefsDraft.nameSource === 'account'
      ? identity?.accountShortName || ''
      : prefsDraft.customShortName.trim() || identity?.accountShortName || '';

  const handleSaveActiveTab = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (tab === 'akun' && onSaveIdentityPrefs) {
      onSaveIdentityPrefs({
        ...prefsDraft,
        customShortName: prefsDraft.customShortName.trim(),
        customFullName: prefsDraft.customFullName.trim(),
        customNip: prefsDraft.customNip.trim(),
      });
    } else {
      onSaveProfile(form);
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const steps: Array<{
    id: SettingsTabId;
    num: number;
    label: string;
    heading: string;
    desc: string;
    previewHint: string;
  }> = [
    {
      id: 'akun',
      num: 1,
      label: 'Akun & Profil',
      heading: 'Informasi Akun & Profil',
      desc: 'Kelola foto profil, nama sapaan di Beranda, kelas yang diampu, dan NIP.',
      previewHint: 'Beginilah tampilan profil dan sapaan Anda di Beranda.',
    },
    {
      id: 'tampilan',
      num: 2,
      label: 'Tampilan',
      heading: 'Preferensi Tampilan',
      desc: 'Sesuaikan tema warna layar, ukuran huruf, dan warna aksen utama aplikasi.',
      previewHint: 'Beginilah tampilan antarmuka dengan pengaturan pilihan Anda.',
    },
    {
      id: 'sekolah',
      num: 3,
      label: 'Profil Sekolah',
      heading: 'Identitas Satuan Pendidikan',
      desc: 'Lengkapi tahun ajaran, semester aktif, alamat, serta kontak resmi sekolah.',
      previewHint: 'Beginilah ringkasan identitas sekolah pada kartu administrasi.',
    },
    {
      id: 'kop',
      num: 4,
      label: 'Logo & Kop',
      heading: 'Logo & Kop Surat Resmi',
      desc: 'Unggah logo daerah/sekolah dan atur pejabat penanda tangan dokumen cetak.',
      previewHint: 'Beginilah tampilan kop surat dan tanda tangan saat dicetak.',
    },
  ];

  const activeStep = steps.find((s) => s.id === tab) || steps[0];

  const sourceOptions: Array<{ id: NameSourceMode; title: string; desc: string }> = [
    {
      id: 'account',
      title: 'Dari Akun',
      desc: 'Ikuti akun login',
    },
    {
      id: 'custom',
      title: 'Nama Sendiri',
      desc: 'Tulis sapaan pribadi',
    },
    {
      id: 'homeroom',
      title: 'Wali Kelas',
      desc: 'Sinkron rombel',
    },
  ];

  return (
    <section className="w-full overflow-hidden rounded-[24px] border border-slate-200/75 bg-white shadow-[0_14px_40px_-20px_rgba(15,23,42,0.12)] dark:border-white/10 dark:bg-[#111B1F]">
      {/* Minimal Top Step Navigation Bar (Reference Layout) */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5 dark:border-white/[0.07] sm:px-7">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]">
            {tab === 'akun' ? (
              <UserRound className="h-4 w-4" strokeWidth={1.85} />
            ) : tab === 'tampilan' ? (
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.85} />
            ) : tab === 'sekolah' ? (
              <Building2 className="h-4 w-4" strokeWidth={1.85} />
            ) : (
              <FileImage className="h-4 w-4" strokeWidth={1.85} />
            )}
          </span>
          <span className="hidden text-[13px] font-bold tracking-[-0.01em] text-[#1B2B31] dark:text-[#EAF2F4] md:inline whitespace-nowrap">
            Pengaturan
          </span>
        </div>

        {/* Center Numbered Steps */}
        <nav
          role="tablist"
          aria-label="Langkah pengaturan"
          className="sg-no-scrollbar flex items-center gap-2 overflow-x-auto text-[12.5px] sm:gap-3"
        >
          {steps.map((step, idx) => {
            const active = tab === step.id;
            return (
              <div key={step.id} className="flex shrink-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(step.id);
                    setUploadError(null);
                    setAvatarError(null);
                  }}
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                      : 'font-medium text-[#8B98A5] hover:text-[#334A52] dark:text-[#7E959E] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      active
                        ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]'
                        : 'bg-[#EEF2F6] text-[#64748B] dark:bg-white/10 dark:text-[#98AEB6]'
                    }`}
                  >
                    {step.num}
                  </span>
                  <span>{step.label}</span>
                </button>
                {idx < steps.length - 1 && (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1] dark:text-white/20" />
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
              Tersimpan
            </span>
          )}
          <button
            type="button"
            onClick={() => handleSaveActiveTab()}
            className="sg-glass-teal inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] px-4 text-[12.5px] font-semibold text-white transition-all hover:brightness-105 whitespace-nowrap"
          >
            Simpan
          </button>
        </div>
      </header>

      {/* Split-Screen Body */}
      <div className="grid grid-cols-1 items-start lg:grid-cols-[1fr_420px] xl:grid-cols-[1fr_460px]">
        {/* Left Pure White Settings Form Pane */}
        <div className="px-6 py-7 sm:px-9">
          <div className="mx-auto max-w-[560px]">
            {/* Heading Lockup */}
            <div className="mb-6 border-b border-slate-100 pb-4 dark:border-white/[0.07]">
              <Pencil className="mb-2.5 h-4 w-4 text-[#1B2B31] dark:text-[#EAF2F4]" strokeWidth={1.8} />
              <h1 className="text-[21px] font-bold leading-snug tracking-[-0.025em] text-[#1B2B31] dark:text-[#EAF2F4]">
                {activeStep.heading}
              </h1>
              <p className="mt-1 text-[13px] leading-relaxed text-[#64748B] dark:text-[#90A6AF]">
                {activeStep.desc}
              </p>
            </div>

            {/* STEP 1: AKUN & PROFIL */}
            {tab === 'akun' && identity && onSaveIdentityPrefs && (
              <form onSubmit={handleSaveActiveTab} className="space-y-4">
                <div className="flex flex-wrap items-center gap-4 rounded-[14px] bg-[#F4F6F9] p-4 dark:bg-white/[0.05]">
                  <Avatar src={previewAvatarUrl} name={previewDisplayName || 'Guru'} size="lg" />
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarFile}
                    className="hidden"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                      {previewDisplayName || 'Guru'}
                    </p>
                    <p className="truncate text-[12px] text-[#64748B] dark:text-[#90A6AF]">
                      {identity.accountEmail}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
                      >
                        Perbarui Foto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarError(null);
                          const next = { ...prefsDraft, customAvatarUrl: '' };
                          setPrefsDraft(next);
                          onSaveIdentityPrefs(next);
                        }}
                        className="text-[#64748B] hover:text-rose-600 dark:text-[#90A6AF] dark:hover:text-rose-300"
                      >
                        Hapus
                      </button>
                      {prefsDraft.customAvatarUrl !== undefined && (
                        <button
                          type="button"
                          onClick={() => {
                            setAvatarError(null);
                            const next = { ...prefsDraft, customAvatarUrl: undefined };
                            setPrefsDraft(next);
                            onSaveIdentityPrefs(next);
                          }}
                          className="text-[#64748B] hover:text-[#1B2B31] dark:text-[#90A6AF]"
                        >
                          Foto Akun
                        </button>
                      )}
                    </div>
                  </div>
                  {avatarError && (
                    <p className="w-full text-[12px] font-medium text-rose-600 dark:text-rose-300">
                      {avatarError}
                    </p>
                  )}
                </div>

                <div>
                  <span className={STUDIO_LABEL}>Sumber Nama Sapaan</span>
                  <div className="grid grid-cols-3 gap-1.5 rounded-[12px] bg-[#F4F6F9] p-1 dark:bg-white/[0.06]">
                    {sourceOptions.map((opt) => {
                      const active = prefsDraft.nameSource === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (opt.id === 'homeroom' && !prefsDraft.homeroomClassId && classes[0]) {
                              handleSelectHomeroom(classes[0].id);
                              return;
                            }
                            setPrefsDraft({ ...prefsDraft, nameSource: opt.id });
                          }}
                          className={`rounded-[9px] px-2 py-2 text-center transition-all ${
                            active
                              ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                              : 'text-[#64748B] hover:text-[#1B2B31] dark:text-[#90A6AF]'
                          }`}
                        >
                          <span className="block text-[12px] font-semibold">{opt.title}</span>
                          <span className="block text-[10.5px] opacity-80">{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {prefsDraft.nameSource === 'homeroom' && classes.length > 0 && (
                  <div>
                    <label htmlFor="settings-homeroom" className={STUDIO_LABEL}>
                      Pilih Wali Kelas
                    </label>
                    <select
                      id="settings-homeroom"
                      value={prefsDraft.homeroomClassId || ''}
                      onChange={(e) => handleSelectHomeroom(e.target.value)}
                      className={STUDIO_INPUT}
                    >
                      <option value="">Pilih rombel...</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} — {c.homeroomTeacher}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="settings-short-name" className={STUDIO_LABEL}>
                      Nama Sapaan
                    </label>
                    <input
                      id="settings-short-name"
                      type="text"
                      disabled={prefsDraft.nameSource === 'account'}
                      value={
                        prefsDraft.nameSource === 'account'
                          ? identity.accountShortName
                          : prefsDraft.customShortName
                      }
                      onChange={(e) =>
                        setPrefsDraft({ ...prefsDraft, customShortName: e.target.value })
                      }
                      placeholder="Mis. Pak Ipung"
                      className={STUDIO_INPUT}
                    />
                  </div>

                  <div>
                    <label htmlFor="settings-assigned-class" className={STUDIO_LABEL}>
                      Kelas yang Diampu
                    </label>
                    <select
                      id="settings-assigned-class"
                      value={prefsDraft.assignedClass}
                      onChange={(e) =>
                        setPrefsDraft({ ...prefsDraft, assignedClass: e.target.value })
                      }
                      className={STUDIO_INPUT}
                    >
                      <option value="">Tidak ditentukan</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="settings-full-name" className={STUDIO_LABEL}>
                    Nama Lengkap
                  </label>
                  <input
                    id="settings-full-name"
                    type="text"
                    disabled={prefsDraft.nameSource !== 'custom'}
                    value={previewDisplayName}
                    onChange={(e) =>
                      setPrefsDraft({ ...prefsDraft, customFullName: e.target.value })
                    }
                    placeholder="Nama lengkap beserta gelar"
                    className={STUDIO_INPUT}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="settings-nip" className={STUDIO_LABEL}>
                      NIP (Opsional)
                    </label>
                    <input
                      id="settings-nip"
                      type="text"
                      value={prefsDraft.customNip}
                      onChange={(e) => setPrefsDraft({ ...prefsDraft, customNip: e.target.value })}
                      placeholder="1988..."
                      className={`${STUDIO_INPUT} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-email" className={STUDIO_LABEL}>
                      Email Akun
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      disabled
                      value={identity.accountEmail}
                      className={STUDIO_INPUT}
                    />
                  </div>
                </div>

                {identityPrefs && onResetIdentityPrefs && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-white/[0.07]">
                    <span className="text-[12px] text-[#64748B] dark:text-[#90A6AF]">
                      Sumber aktif: <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">{identity.activeSourceLabel}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={onResetIdentityPrefs}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-[#F4F6F9] px-3 text-[12px] font-semibold text-[#587078] hover:bg-[#E7ECF2] hover:text-[#1B2B31] dark:bg-white/[0.07] dark:text-[#98AEB6]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Reset Bawaan</span>
                    </button>
                  </div>
                )}
              </form>
            )}

            {/* STEP 2: TAMPILAN */}
            {tab === 'tampilan' && (
              <div className="space-y-5">
                {onToggleTheme && (
                  <div className="flex items-center justify-between rounded-[14px] bg-[#F4F6F9] px-4 py-3.5 dark:bg-white/[0.05]">
                    <div>
                      <p className="text-[13px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                        Mode Gelap
                      </p>
                      <p className="text-[12px] text-[#64748B] dark:text-[#90A6AF]">
                        Lebih nyaman saat digunakan di ruangan redup.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={theme === 'dark'}
                      onClick={onToggleTheme}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        theme === 'dark' ? 'bg-[var(--acc)] dark:bg-[var(--acc-dark)]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                          theme === 'dark' ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {onChangeFontScale && (
                  <div>
                    <span className={STUDIO_LABEL}>Ukuran Huruf Aplikasi</span>
                    <div
                      role="group"
                      aria-label="Ukuran huruf"
                      className="grid grid-cols-3 gap-1.5 rounded-[12px] bg-[#F4F6F9] p-1 dark:bg-white/[0.06]"
                    >
                      {FONT_SCALE_OPTIONS.map((opt) => {
                        const active = fontScale === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChangeFontScale(opt.value)}
                            className={`flex h-10 items-center justify-center gap-1.5 rounded-[9px] text-[12.5px] transition-all ${
                              active
                                ? 'bg-white font-semibold text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                                : 'font-medium text-[#64748B] hover:text-[#1B2B31] dark:text-[#90A6AF]'
                            }`}
                          >
                            <span className="font-bold">{opt.sample}</span>
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <span className={STUDIO_LABEL}>Warna Aksen Sekolah</span>
                  <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[#F4F6F9] px-4 py-3.5 dark:bg-white/[0.05]">
                    {BRAND_COLORS.map((color) => {
                      const active = form.accentColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setForm({ ...form, accentColor: color })}
                          aria-label={`Pilih warna aksen ${color}`}
                          className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-105 ${
                            active
                              ? 'ring-2 ring-[var(--acc)] ring-offset-2 dark:ring-[var(--acc-ink-dark)] dark:ring-offset-[#162126]'
                              : ''
                          }`}
                          style={{ backgroundColor: color }}
                        >
                          {active && <Check className="h-4 w-4 text-white" strokeWidth={2.5} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: PROFIL SEKOLAH */}
            {tab === 'sekolah' && (
              <form onSubmit={handleSaveActiveTab} className="space-y-4">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="school-year" className={STUDIO_LABEL}>
                      Tahun Ajaran
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        id="school-year"
                        disabled={!canEdit}
                        value={form.academicYear}
                        onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                        className={`${STUDIO_INPUT} font-mono tabular-nums`}
                      >
                        {yearOptions.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setAddingYear((v) => !v)}
                          aria-label="Tambah tahun ajaran"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F4F6F9] text-[#456069] hover:bg-[#E7ECF2] dark:bg-white/[0.06] dark:text-[#A4B9C1]"
                        >
                          <Plus className="h-4 w-4" strokeWidth={2} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="school-semester" className={STUDIO_LABEL}>
                      Semester Aktif
                    </label>
                    <select
                      id="school-semester"
                      disabled={!canEdit}
                      value={form.semester}
                      onChange={(e) => setForm({ ...form, semester: e.target.value })}
                      className={STUDIO_INPUT}
                    >
                      <option value="Ganjil">Ganjil (Semester I)</option>
                      <option value="Genap">Genap (Semester II)</option>
                    </select>
                  </div>
                </div>

                {addingYear && canEdit && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newYearInput}
                      onChange={(e) => setNewYearInput(e.target.value)}
                      placeholder="Mis. 2028/2029"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddYearOption();
                        }
                      }}
                      className={`${STUDIO_INPUT} font-mono tabular-nums`}
                    />
                    <button
                      type="button"
                      onClick={handleAddYearOption}
                      className="sg-glass-teal h-10 shrink-0 rounded-[10px] px-4 text-[12px] font-semibold text-white"
                    >
                      Pakai
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="school-name" className={STUDIO_LABEL}>
                    Nama Sekolah
                  </label>
                  <input
                    id="school-name"
                    type="text"
                    disabled={!canEdit}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={STUDIO_INPUT}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="school-short-name" className={STUDIO_LABEL}>
                      Nama Ringkas
                    </label>
                    <input
                      id="school-short-name"
                      type="text"
                      disabled={!canEdit}
                      value={form.shortName}
                      onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                      className={STUDIO_INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="school-initials" className={STUDIO_LABEL}>
                      Inisial
                    </label>
                    <input
                      id="school-initials"
                      type="text"
                      maxLength={3}
                      disabled={!canEdit}
                      value={form.initials}
                      onChange={(e) =>
                        setForm({ ...form, initials: e.target.value.toUpperCase() })
                      }
                      className={STUDIO_INPUT}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="school-npsn" className={STUDIO_LABEL}>
                      NPSN
                    </label>
                    <input
                      id="school-npsn"
                      type="text"
                      disabled={!canEdit}
                      value={form.npsn}
                      onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                      className={`${STUDIO_INPUT} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="school-curriculum" className={STUDIO_LABEL}>
                      Kurikulum Aktif
                    </label>
                    <input
                      id="school-curriculum"
                      type="text"
                      disabled={!canEdit}
                      value={form.activeCurriculum || ''}
                      onChange={(e) => setForm({ ...form, activeCurriculum: e.target.value })}
                      placeholder="Kurikulum Merdeka"
                      className={STUDIO_INPUT}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="school-address" className={STUDIO_LABEL}>
                    Alamat Sekolah
                  </label>
                  <input
                    id="school-address"
                    type="text"
                    disabled={!canEdit}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className={STUDIO_INPUT}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="school-city" className={STUDIO_LABEL}>
                      Kota / Kabupaten
                    </label>
                    <input
                      id="school-city"
                      type="text"
                      disabled={!canEdit}
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className={STUDIO_INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="school-postal" className={STUDIO_LABEL}>
                      Kode Pos
                    </label>
                    <input
                      id="school-postal"
                      type="text"
                      disabled={!canEdit}
                      value={form.postalCode || ''}
                      onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                      className={`${STUDIO_INPUT} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="school-phone" className={STUDIO_LABEL}>
                      Telepon
                    </label>
                    <input
                      id="school-phone"
                      type="text"
                      disabled={!canEdit}
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className={`${STUDIO_INPUT} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="school-email" className={STUDIO_LABEL}>
                      Email Resmi
                    </label>
                    <input
                      id="school-email"
                      type="email"
                      disabled={!canEdit}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className={STUDIO_INPUT}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="school-website" className={STUDIO_LABEL}>
                      Website
                    </label>
                    <input
                      id="school-website"
                      type="text"
                      disabled={!canEdit}
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      className={STUDIO_INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="school-authority" className={STUDIO_LABEL}>
                      Dinas Pembina
                    </label>
                    <input
                      id="school-authority"
                      type="text"
                      disabled={!canEdit}
                      value={form.regionalAuthority || ''}
                      onChange={(e) => setForm({ ...form, regionalAuthority: e.target.value })}
                      className={STUDIO_INPUT}
                    />
                  </div>
                </div>
              </form>
            )}

            {/* STEP 4: LOGO & KOP */}
            {tab === 'kop' && (
              <form onSubmit={handleSaveActiveTab} className="space-y-5">
                {uploadError && (
                  <p className="rounded-[10px] bg-rose-50 px-3.5 py-2 text-[12.5px] font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">
                    {uploadError}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="kop-top" className={STUDIO_LABEL}>
                      Kop Baris 1
                    </label>
                    <input
                      id="kop-top"
                      type="text"
                      disabled={!canEdit}
                      value={form.kopHeaderTop || ''}
                      onChange={(e) => setForm({ ...form, kopHeaderTop: e.target.value })}
                      placeholder="PEMERINTAH KOTA BATU"
                      className={STUDIO_INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="kop-sub" className={STUDIO_LABEL}>
                      Kop Baris 2
                    </label>
                    <input
                      id="kop-sub"
                      type="text"
                      disabled={!canEdit}
                      value={form.kopHeaderSub || ''}
                      onChange={(e) => setForm({ ...form, kopHeaderSub: e.target.value })}
                      placeholder="DINAS PENDIDIKAN"
                      className={STUDIO_INPUT}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="kop-principal" className={STUDIO_LABEL}>
                      Kepala Sekolah
                    </label>
                    <input
                      id="kop-principal"
                      type="text"
                      disabled={!canEdit}
                      value={form.principalName}
                      onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                      className={STUDIO_INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="kop-principal-nip" className={STUDIO_LABEL}>
                      NIP Kepala Sekolah
                    </label>
                    <input
                      id="kop-principal-nip"
                      type="text"
                      disabled={!canEdit}
                      value={form.principalNip || ''}
                      onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
                      className={`${STUDIO_INPUT} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="kop-supervisor" className={STUDIO_LABEL}>
                      Pengawas Pembina
                    </label>
                    <input
                      id="kop-supervisor"
                      type="text"
                      disabled={!canEdit}
                      value={form.supervisorName || ''}
                      onChange={(e) => setForm({ ...form, supervisorName: e.target.value })}
                      placeholder="Opsional"
                      className={STUDIO_INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="kop-supervisor-nip" className={STUDIO_LABEL}>
                      NIP Pengawas Pembina
                    </label>
                    <input
                      id="kop-supervisor-nip"
                      type="text"
                      disabled={!canEdit}
                      value={form.supervisorNip || ''}
                      onChange={(e) => setForm({ ...form, supervisorNip: e.target.value })}
                      className={`${STUDIO_INPUT} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="space-y-4 border-t border-slate-100 pt-4 dark:border-white/[0.07]">
                  <LogoUploadDropzone
                    label="Logo Kota / Daerah"
                    hint="Posisi kiri pada kop surat resmi"
                    value={form.cityLogoUrl}
                    disabled={!canEdit}
                    onChange={(url) => handleLogoChange('cityLogoUrl', url)}
                    onError={setUploadError}
                  />
                  <LogoUploadDropzone
                    label="Logo Sekolah"
                    hint="Posisi kanan kop & watermark rapor"
                    value={form.schoolLogoUrl}
                    disabled={!canEdit}
                    onChange={(url) => handleLogoChange('schoolLogoUrl', url)}
                    onError={setUploadError}
                  />
                  <LogoUploadDropzone
                    label={form.otherLogoLabel?.trim() || 'Logo Lainnya'}
                    hint="Tut Wuri / instansi / arsip"
                    value={form.otherLogoUrl}
                    disabled={!canEdit}
                    onChange={(url) => handleLogoChange('otherLogoUrl', url)}
                    onError={setUploadError}
                    extraSlot={
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={form.otherLogoLabel || ''}
                        onChange={(e) => setForm({ ...form, otherLogoLabel: e.target.value })}
                        placeholder="Nama logo tambahan (opsional)"
                        className="h-9 w-full rounded-[9px] border-0 bg-[#F4F6F9] px-3 text-[12px] text-[#1B2B31] dark:bg-white/[0.06] dark:text-[#EAF2F4]"
                      />
                    }
                  />
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right Sticky Soft-Gray PREVIEW Canvas (Matching Reference) */}
        <aside className="bg-[#F5F7FA] p-5 dark:bg-[#0B1215] sm:p-7 lg:sticky lg:top-0 lg:min-h-[620px]">
          <div className="mb-5">
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#1B2B31] dark:text-[#EAF2F4]">
              PREVIEW
            </p>
            <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#8CA3AC]">
              {activeStep.previewHint}
            </p>
          </div>

          {/* LIVE PREVIEW CARD — AKUN & PROFIL */}
          {tab === 'akun' && identity && (
            <div className="rounded-[18px] bg-white p-6 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.14)] dark:bg-[#141F24] space-y-5">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                  Sapaan Beranda
                </p>
                <p className="text-[20px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  Selamat pagi, {previewShortName || 'Guru'}
                </p>
              </div>

              <div className="flex items-center gap-3.5 rounded-[14px] bg-[#F5F7FA] p-4 dark:bg-white/[0.04]">
                <Avatar src={previewAvatarUrl} name={previewDisplayName || 'Guru'} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    {previewDisplayName || 'Guru'}
                  </p>
                  <p className="truncate text-[12px] text-[#64748B] dark:text-[#90A6AF]">
                    {prefsDraft.assignedClass || 'Belum pilih kelas'}
                  </p>
                  {prefsDraft.customNip && (
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#8B98A5] dark:text-[#7E959E]">
                      NIP {prefsDraft.customNip}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-[12px] text-[#64748B] dark:border-white/[0.07] dark:text-[#90A6AF]">
                <span>{identity.accountEmail}</span>
                <span className="font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                  {identity.activeSourceLabel}
                </span>
              </div>
            </div>
          )}

          {/* LIVE PREVIEW CARD — TAMPILAN */}
          {tab === 'tampilan' && (
            <div className="rounded-[18px] bg-white p-6 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.14)] dark:bg-[#141F24] space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Kartu Contoh
                </p>
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: form.accentColor || '#0F7682' }}
                />
              </div>

              <div className="rounded-[14px] bg-[#F5F7FA] p-4 space-y-2 dark:bg-white/[0.04]">
                <p className="font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  {form.name || 'SDN Contoh Nusantara'}
                </p>
                <p className="text-[12.5px] leading-relaxed text-[#64748B] dark:text-[#90A6AF]">
                  Tema: <strong>{theme === 'dark' ? 'Gelap' : 'Terang'}</strong> · Skala huruf:{' '}
                  <strong>
                    {fontScale === 'xl' ? 'Sangat Besar' : fontScale === 'lg' ? 'Besar' : 'Normal'}
                  </strong>
                </p>
              </div>

              <button
                type="button"
                disabled
                style={{ backgroundColor: form.accentColor || '#0F7682' }}
                className="h-10 w-full rounded-[10px] text-[12.5px] font-semibold text-white opacity-95"
              >
                Contoh Tombol Utama
              </button>
            </div>
          )}

          {/* LIVE PREVIEW CARD — PROFIL SEKOLAH */}
          {tab === 'sekolah' && (
            <div className="rounded-[18px] bg-white p-6 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.14)] dark:bg-[#141F24] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                    {form.academicYear} · Semester {form.semester}
                  </p>
                  <p className="mt-1 text-[17px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                    {form.name || 'Nama Sekolah'}
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#F4F6F9] font-bold text-[var(--acc)] dark:bg-white/[0.08] dark:text-[var(--acc-ink-dark)]">
                  {form.initials || 'SG'}
                </div>
              </div>

              <div className="space-y-2 rounded-[14px] bg-[#F5F7FA] p-4 text-[12.5px] text-[#334A52] dark:bg-white/[0.04] dark:text-[#C8DCE2]">
                <p className="flex justify-between gap-3">
                  <span className="text-[#8B98A5]">NPSN</span>
                  <span className="font-mono font-semibold tabular-nums">{form.npsn || '—'}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-[#8B98A5]">Kurikulum</span>
                  <span className="font-semibold text-right">{form.activeCurriculum || 'Kurikulum Merdeka'}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-[#8B98A5]">Alamat</span>
                  <span className="text-right">{form.address || '—'}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-[#8B98A5]">Kota</span>
                  <span className="font-medium text-right">{form.city || '—'}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-[#8B98A5]">Kontak</span>
                  <span className="font-mono text-[11.5px] text-right">{form.phone || form.email || '—'}</span>
                </p>
              </div>
            </div>
          )}

          {/* LIVE PREVIEW CARD — LOGO & KOP SURAT RESMI */}
          {tab === 'kop' && (
            <div className="rounded-[18px] bg-white p-6 text-[#102D29] shadow-[0_14px_38px_-18px_rgba(15,23,42,0.14)] space-y-6">
              <div className="flex items-center gap-3 border-b-[3px] border-double border-[#102D29] pb-3">
                {form.cityLogoUrl ? (
                  <img
                    src={form.cityLogoUrl}
                    alt="Logo Daerah"
                    className="h-11 w-11 shrink-0 object-contain"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[9px] text-slate-400">
                    Kiri
                  </div>
                )}
                <div className="min-w-0 flex-1 text-center">
                  <p className="text-[10px] font-bold tracking-[0.04em]">
                    {form.kopHeaderTop || 'PEMERINTAH KOTA / KABUPATEN'}
                  </p>
                  <p className="text-[10px] font-bold tracking-[0.04em]">
                    {form.kopHeaderSub || 'DINAS PENDIDIKAN'}
                  </p>
                  <p className="mt-0.5 text-[13px] font-extrabold uppercase">
                    {form.name || 'NAMA SEKOLAH'}
                  </p>
                  <p className="mt-0.5 truncate text-[9px] text-[#354E4B]">
                    {form.address || 'Alamat Sekolah'} · {form.city || 'Kota'}
                  </p>
                </div>
                {form.schoolLogoUrl ? (
                  <img
                    src={form.schoolLogoUrl}
                    alt="Logo Sekolah"
                    className="h-11 w-11 shrink-0 object-contain"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[9px] text-slate-400">
                    Kanan
                  </div>
                )}
              </div>

              <div className="space-y-1.5 text-center text-[11px] text-slate-400">
                <div className="mx-auto h-2.5 w-36 rounded bg-slate-100" />
                <div className="mx-auto h-2 w-full rounded bg-slate-100" />
                <div className="mx-auto h-2 w-5/6 rounded bg-slate-100" />
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 text-[10.5px]">
                <div>
                  <p className="text-slate-500">Kepala Sekolah,</p>
                  <div className="h-10" />
                  <p className="font-bold underline">{form.principalName || '—'}</p>
                  {form.principalNip && <p className="text-[9.5px]">NIP {form.principalNip}</p>}
                </div>
                <div>
                  <p className="text-slate-500">Pengawas Pembina,</p>
                  <div className="h-10" />
                  <p className="font-bold underline">{form.supervisorName || '—'}</p>
                  {form.supervisorNip && <p className="text-[9.5px]">NIP {form.supervisorNip}</p>}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

// ---------------- PENGATURAN MODUL ----------------
export function PengaturanModulView({
  schoolName,
  modules,
  onToggleModule,
}: {
  schoolName: string;
  modules: ModuleConfig[];
  onToggleModule: (key: ModuleKey) => void;
}) {
  const activeCount = modules.filter((m) => m.enabled).length;

  return (
    <section className="overflow-hidden rounded-[24px] border border-slate-200/75 bg-white shadow-[0_14px_40px_-20px_rgba(15,23,42,0.12)] dark:border-white/10 dark:bg-[#111B1F]">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px]">
        <div className="p-6 sm:p-8">
          <div className="mb-6 border-b border-slate-100 pb-4 dark:border-white/[0.07]">
            <h1 className="text-[21px] font-bold tracking-[-0.025em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Pengaturan Modul
            </h1>
            <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#90A6AF]">
              Aktifkan hanya modul yang dibutuhkan oleh{' '}
              <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">{schoolName}</strong>.
            </p>
          </div>

          <div className="space-y-2.5">
            {modules.map((mod) => (
              <div
                key={mod.key}
                className="flex items-center justify-between gap-4 rounded-[14px] bg-[#F4F6F9] px-4 py-3.5 dark:bg-white/[0.05]"
              >
                <div>
                  <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    {mod.name}
                    {mod.core && (
                      <span className="ml-2 text-[11.5px] font-normal text-[#64748B] dark:text-[#90A6AF]">
                        · Inti
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#90A6AF]">
                    {mod.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={mod.enabled}
                  disabled={mod.core}
                  onClick={() => onToggleModule(mod.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                    mod.enabled ? 'bg-[var(--acc)] dark:bg-[var(--acc-dark)]' : 'bg-slate-300 dark:bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                      mod.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>

        <aside className="bg-[#F5F7FA] p-6 dark:bg-[#0B1215] sm:p-7">
          <p className="text-[11px] font-bold tracking-[0.08em] text-[#1B2B31] dark:text-[#EAF2F4]">
            PREVIEW
          </p>
          <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#8CA3AC]">
            Daftar modul aktif di sidebar kiri ({activeCount}/{modules.length}).
          </p>

          <div className="mt-5 rounded-[16px] bg-white p-5 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.14)] dark:bg-[#141F24] space-y-2">
            {modules
              .filter((m) => m.enabled)
              .map((m) => (
                <div
                  key={m.key}
                  className="flex items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3 py-2 text-[12.5px] font-medium text-[#1B2B31] dark:bg-white/[0.05] dark:text-[#EAF2F4]"
                >
                  <span>{m.name}</span>
                  <Check className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={2.2} />
                </div>
              ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

// ---------------- PENGGUNA & HAK AKSES ----------------
export function PenggunaAksesView({
  users,
  activeRole,
  onSwitchRole,
}: {
  users: Record<Role, UserProfile>;
  activeRole: Role;
  onSwitchRole: (role: Role) => void;
}) {
  const list = Object.values(users);
  const currentUser = users[activeRole];

  return (
    <section className="overflow-hidden rounded-[24px] border border-slate-200/75 bg-white shadow-[0_14px_40px_-20px_rgba(15,23,42,0.12)] dark:border-white/10 dark:bg-[#111B1F]">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6 p-6 sm:p-8">
          <div className="border-b border-slate-100 pb-4 dark:border-white/[0.07]">
            <h1 className="text-[21px] font-bold tracking-[-0.025em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Pengguna dan Hak Akses
            </h1>
            <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#90A6AF]">
              Menu dan tindakan menyesuaikan peran masing-masing pengguna.
            </p>
          </div>

          <div className="space-y-2.5">
            {list.map((u) => {
              const isCurrent = u.role === activeRole;
              return (
                <div
                  key={u.id}
                  className="flex flex-col justify-between gap-3 rounded-[14px] bg-[#F4F6F9] px-4 py-3.5 dark:bg-white/[0.05] sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <Avatar src={u.avatarUrl} name={u.name} size="md" />
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                        {u.name}
                      </p>
                      <p className="text-[12px] text-[#64748B] dark:text-[#90A6AF]">
                        {ROLE_LABELS[u.role]} · {u.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => onSwitchRole(u.role)}
                    className={`h-8.5 self-start rounded-[9px] px-3.5 text-[12px] font-semibold transition-all sm:self-center whitespace-nowrap ${
                      isCurrent
                        ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]'
                        : 'bg-white text-[#1B2B31] hover:bg-slate-50 dark:bg-white/10 dark:text-[#EAF2F4]'
                    }`}
                  >
                    {isCurrent ? 'Aktif' : 'Pratinjau Peran'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-[14px] bg-[#F4F6F9] p-1 dark:bg-white/[0.04]">
            <table className="w-full min-w-[480px] text-left text-[12.5px]">
              <thead>
                <tr className="text-[#64748B] dark:text-[#90A6AF]">
                  <th className="px-4 py-2.5 font-semibold">Grup Menu</th>
                  <th className="px-3 py-2.5 font-semibold">Guru</th>
                  <th className="px-3 py-2.5 font-semibold">Kepala Sekolah</th>
                  <th className="px-4 py-2.5 font-semibold">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 text-[#2B3D4E] dark:divide-white/[0.06] dark:text-[#C8DCE2]">
                <tr>
                  <td className="px-4 py-2.5 font-medium">Akademik</td>
                  <td className="px-3 py-2.5 font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">Penuh</td>
                  <td className="px-3 py-2.5">Pantau</td>
                  <td className="px-4 py-2.5 text-[#8B98A5]">Jadwal</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">Kalender &amp; To-do</td>
                  <td className="px-3 py-2.5 font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">Penuh</td>
                  <td className="px-3 py-2.5 font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">Penuh</td>
                  <td className="px-4 py-2.5 font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">Penuh</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">Kepegawaian &amp; Surat</td>
                  <td className="px-3 py-2.5 text-[#8B98A5]">Sembunyi</td>
                  <td className="px-3 py-2.5">Monitoring</td>
                  <td className="px-4 py-2.5 font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">Penuh</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">Pengaturan Modul</td>
                  <td className="px-3 py-2.5 text-[#8B98A5]">Sembunyi</td>
                  <td className="px-3 py-2.5 text-[#8B98A5]">Sembunyi</td>
                  <td className="px-4 py-2.5 font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">Penuh</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <aside className="bg-[#F5F7FA] p-6 dark:bg-[#0B1215] sm:p-7">
          <p className="text-[11px] font-bold tracking-[0.08em] text-[#1B2B31] dark:text-[#EAF2F4]">
            PREVIEW
          </p>
          <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#8CA3AC]">
            Peran yang sedang Anda tinjau saat ini.
          </p>
          {currentUser && (
            <div className="mt-5 rounded-[16px] bg-white p-5 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.14)] dark:bg-[#141F24] space-y-3">
              <div className="flex items-center gap-3">
                <Avatar src={currentUser.avatarUrl} name={currentUser.name} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    {currentUser.name}
                  </p>
                  <p className="text-[12px] font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                    {ROLE_LABELS[activeRole]}
                  </p>
                </div>
              </div>
              <p className="text-[12px] text-[#64748B] dark:text-[#90A6AF]">
                {currentUser.email}
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
