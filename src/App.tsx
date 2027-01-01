/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, User } from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { auth, signOutTeacher } from './lib/firebase';
import {
  deleteCloudEvent,
  deleteCloudStickyNote,
  deleteCloudTodo,
  migrateLocalPlannerToCloud,
  subscribePlannerCollections,
  upsertCloudEvent,
  upsertCloudStickyNote,
  upsertCloudTodo,
} from './services/plannerSyncService';
import {
  AsesmenView,
  JadwalMengajarView,
  JurnalMengajarView,
  MaterialFilterGroup,
  PerangkatAjarView,
} from './components/AcademicModules';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { CalendarView } from './components/CalendarView';
import { DaftarHadirView } from './components/DaftarHadirView';
import { DaftarNilaiView } from './components/DaftarNilaiView';
import { DashboardView } from './components/DashboardView';
import { DocumentPreviewProvider } from './components/DocumentExportPreviewModal';
import { LoginView } from './components/LoginView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PerencanaanView } from './components/PerencanaanView';
import { PerkembanganHasilView } from './components/PerkembanganHasilView';
import { PerkembanganMuridView } from './components/PerkembanganMuridView';
import { PersiapanMengajarView } from './components/PersiapanMengajarView';
import { PusatRegulasiView } from './components/PusatRegulasiView';
import {
  AdministrasiKelasView,
  AgendaSekolahView,
  ArsipView,
  DataSiswaView,
  LaporanView,
} from './components/SchoolOperationsModules';
import { ScheduleImportModal } from './components/ScheduleImportModal';
import { ProfilSekolahView } from './components/SettingsModules';
import { Sidebar } from './components/Sidebar';
import { StickyNotesView } from './components/StickyNotesView';
import { StudentExamPortal } from './components/StudentExamPortal';
import { TodoView } from './components/TodoView';
import { FontScale, TopBar } from './components/TopBar';
import { TugasGuruView } from './components/TugasGuruView';
import { UjianOnlineView } from './components/UjianOnlineView';
import { NAV_GROUPS } from './constants/navigation';
import { getDefaultGuruExtensions, INITIAL_GURU_EXTENSIONS } from './data/guruDefaults';
import { INITIAL_SCHOOLS } from './data/mockSchools';
import { INITIAL_REGULATIONS } from './data/regulatoryKnowledgeBase';
import {
  AssessmentRecord,
  CalendarEvent,
  ClassRoom,
  LearningPlanRecord,
  NavRoute,
  NotificationItem,
  RegulationModuleKey,
  RegulationRecord,
  RegulationStatus,
  Role,
  SchoolData,
  SchoolGuruExtensions,
  SchoolProfile,
  StickyNoteRecord,
  StudentAttendanceRecord,
  StudentProgressNote,
  StudentRecord,
  SubjectMaster,
  TeacherDutyRecord,
  TeachingJournal,
  TeachingMaterial,
  TeachingPrepRecord,
  TeachingScheduleItem,
  TodoItem,
} from './types';
import { TODAY_ISO } from './utils/date';
import {
  clearIdentityPrefs,
  loadIdentityPrefs,
  resolveUserIdentity,
  saveIdentityPrefs,
  UserIdentityPrefs,
} from './utils/identity';

const REGULATIONS_STORAGE_KEY = 'sahabat_guru_regulations_v3_batu_sk';
const GURU_EXT_STORAGE_KEY = 'sahabat_guru_ext_v4_clean';
const SCHOOLS_STORAGE_KEY = 'sahabat_guru_schools_v4_clean';

function loadInitialSchools(): SchoolData[] {
  try {
    const raw = window.localStorage.getItem(SCHOOLS_STORAGE_KEY);
    if (!raw) return INITIAL_SCHOOLS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((saved: SchoolData) => {
        const def = INITIAL_SCHOOLS.find((s) => s.profile.id === saved?.profile?.id);
        if (!def) return saved;
        return {
          ...def,
          ...saved,
          profile: { ...def.profile, ...(saved.profile || {}) },
          users: saved.users ?? def.users,
          modules: saved.modules ?? def.modules,
          classes: saved.classes ?? def.classes,
          students: saved.students ?? def.students,
          teachers: saved.teachers ?? def.teachers,
          schedules: saved.schedules ?? def.schedules,
          documents: saved.documents ?? def.documents,
          events: Array.isArray(saved.events) ? saved.events : def.events,
          todos: Array.isArray(saved.todos) ? saved.todos : def.todos,
          journals: Array.isArray(saved.journals) ? saved.journals : def.journals,
          materials: Array.isArray(saved.materials) ? saved.materials : def.materials,
          assessments: Array.isArray(saved.assessments) ? saved.assessments : def.assessments,
          teacherAttendance: Array.isArray(saved.teacherAttendance) ? saved.teacherAttendance : def.teacherAttendance,
          archives: Array.isArray(saved.archives) ? saved.archives : def.archives,
          notifications: Array.isArray(saved.notifications) ? saved.notifications : def.notifications,
        };
      });
    }
  } catch {
    // Fallback to clean seed dataset when storage is unavailable
  }
  return INITIAL_SCHOOLS;
}

function loadInitialRegulations(): RegulationRecord[] {
  try {
    const raw = window.localStorage.getItem(REGULATIONS_STORAGE_KEY);
    if (!raw) return INITIAL_REGULATIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as RegulationRecord[];
    }
  } catch {
    // Fallback to verified seed dataset when storage is unavailable
  }
  return INITIAL_REGULATIONS;
}

function loadInitialGuruExtensions(): Record<string, SchoolGuruExtensions> {
  try {
    const raw = window.localStorage.getItem(GURU_EXT_STORAGE_KEY);
    if (!raw) return INITIAL_GURU_EXTENSIONS;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const merged: Record<string, SchoolGuruExtensions> = { ...INITIAL_GURU_EXTENSIONS };
      Object.entries(parsed as Record<string, Partial<SchoolGuruExtensions>>).forEach(
        ([schoolId, saved]) => {
          const def = getDefaultGuruExtensions(schoolId);
          merged[schoolId] = {
            ...def,
            ...saved,
            subjects: saved.subjects ?? def.subjects,
            learningPlans: saved.learningPlans ?? def.learningPlans,
            studentProgress: saved.studentProgress ?? def.studentProgress,
            teacherDuties: saved.teacherDuties ?? def.teacherDuties,
            teachingPreps: saved.teachingPreps ?? def.teachingPreps ?? [],
            studentAttendance: saved.studentAttendance ?? def.studentAttendance ?? [],
            stickyNotes: saved.stickyNotes ?? def.stickyNotes ?? [],
          };
        }
      );
      return merged;
    }
  } catch {
    // Ignore storage error
  }
  return INITIAL_GURU_EXTENSIONS;
}

function isStudentExamUrl(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('mode') === 'ujian';
  } catch {
    return false;
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  useEffect(() => {
    if (isStudentExamUrl()) return;
    return onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
  }, []);

  if (isStudentExamUrl()) {
    return <StudentExamPortal />;
  }

  if (!authReady) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center p-6"
        style={{
          background:
            'radial-gradient(circle at 18% 20%, #E2FAD0 0%, #D4F6A0 52%, #C4EE9A 100%)',
        }}
      >
        <div className="rounded-full bg-white/90 px-5 py-2.5 text-[13px] font-semibold text-[#1E4A2B] shadow-sm">
          Memuat Sahabat Guru...
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  return (
    <TeacherApp
      firebaseUser={firebaseUser}
      onLogout={async () => {
        if (auth.currentUser) {
          await signOutTeacher().catch(() => {});
        }
      }}
    />
  );
}

function TeacherApp({
  firebaseUser,
  onLogout,
}: {
  firebaseUser: User | null;
  onLogout: () => Promise<void>;
}) {
  const [schools, setSchools] = useState<SchoolData[]>(loadInitialSchools);
  const role: Role = 'guru';
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');

  useEffect(() => {
    try {
      window.localStorage.setItem(SCHOOLS_STORAGE_KEY, JSON.stringify(schools));
    } catch {
      // Ignore quota/storage errors
    }
  }, [schools]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [scheduleImportOpen, setScheduleImportOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('sahabat_guru_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [fontScale, setFontScale] = useState<FontScale>(() => {
    try {
      const saved = window.localStorage.getItem('sahabat_guru_font_scale');
      if (saved === 'lg' || saved === 'xl') return saved;
    } catch {
      // Ignore storage error
    }
    return 'normal';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('sahabat_guru_theme', theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.fontScale = fontScale;
    try {
      window.localStorage.setItem('sahabat_guru_font_scale', fontScale);
    } catch {
      // Ignore storage error
    }
  }, [fontScale]);

  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeRoute]);

  const [calendarInitialDate, setCalendarInitialDate] = useState<string | undefined>(undefined);
  const [autoOpenModal, setAutoOpenModal] = useState<
    'journal' | 'event' | 'material' | 'assessment' | 'todo' | null
  >(null);
  const [pendingPrepForJournal, setPendingPrepForJournal] = useState<TeachingPrepRecord | null>(
    null
  );
  const [journalAiDraft, setJournalAiDraft] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [regulations, setRegulations] = useState<RegulationRecord[]>(loadInitialRegulations);
  const [guruExtensions, setGuruExtensions] =
    useState<Record<string, SchoolGuruExtensions>>(loadInitialGuruExtensions);
  const [identityPrefs, setIdentityPrefs] = useState<UserIdentityPrefs | null>(() =>
    loadIdentityPrefs(firebaseUser)
  );
  const [regModuleFilter, setRegModuleFilter] = useState<RegulationModuleKey | 'semua'>('semua');
  const [regFocusId, setRegFocusId] = useState<string | null>(null);

  useEffect(() => {
    setIdentityPrefs(loadIdentityPrefs(firebaseUser));
  }, [firebaseUser?.uid]);

  const activeSchool = schools[0];

  const activeGuruExt = useMemo(
    () => guruExtensions[activeSchool.profile.id] || getDefaultGuruExtensions(activeSchool.profile.id),
    [guruExtensions, activeSchool.profile.id]
  );

  const updateActiveGuruExt = (updater: (ext: SchoolGuruExtensions) => SchoolGuruExtensions) => {
    setGuruExtensions((prev) => {
      const current = prev[activeSchool.profile.id] || getDefaultGuruExtensions(activeSchool.profile.id);
      const next = { ...prev, [activeSchool.profile.id]: updater(current) };
      try {
        window.localStorage.setItem(GURU_EXT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  };

  const baseUser = activeSchool.users[role];
  const resolvedIdentity = useMemo(
    () =>
      resolveUserIdentity({
        baseUser,
        firebaseUser,
        prefs: identityPrefs,
        classes: activeSchool.classes,
        teachers: activeSchool.teachers,
      }),
    [baseUser, firebaseUser, identityPrefs, activeSchool.classes, activeSchool.teachers]
  );
  const activeUser = resolvedIdentity.user;
  const aiEnabled =
    activeSchool.modules.find((m) => m.key === 'ai_assistant')?.enabled ?? false;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const updateActiveSchool = (updater: (school: SchoolData) => SchoolData) => {
    setSchools((prev) =>
      prev.map((school) =>
        school.profile.id === activeSchool.profile.id ? updater(school) : school
      )
    );
  };

  const localPlannerRef = useRef({
    events: activeSchool.events,
    todos: activeSchool.todos,
    stickyNotes: activeGuruExt.stickyNotes || [],
  });
  localPlannerRef.current = {
    events: activeSchool.events,
    todos: activeSchool.todos,
    stickyNotes: activeGuruExt.stickyNotes || [],
  };

  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return;

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    const startSync = async () => {
      let migrationOk = true;
      try {
        const migratedCount = await migrateLocalPlannerToCloud(
          uid,
          localPlannerRef.current.events,
          localPlannerRef.current.todos,
          localPlannerRef.current.stickyNotes
        );
        if (!cancelled && migratedCount > 0) {
          showToast(`${migratedCount} agenda & catatan lokal disinkronkan ke cloud`);
        }
      } catch {
        migrationOk = false;
        if (!cancelled) {
          showToast('Gagal mengunggah data lokal ke cloud. Data perangkat tetap aman.');
        }
      }

      if (cancelled || !migrationOk) return;

      unsubscribe = subscribePlannerCollections(uid, {
        onEvents: (cloudEvents) => {
          updateActiveSchool((school) => ({ ...school, events: cloudEvents }));
        },
        onTodos: (cloudTodos) => {
          updateActiveSchool((school) => ({ ...school, todos: cloudTodos }));
        },
        onStickyNotes: (cloudNotes) => {
          updateActiveGuruExt((ext) => ({ ...ext, stickyNotes: cloudNotes }));
        },
        onError: () => {
          showToast('Koneksi sinkronisasi cloud sedang terganggu.');
        },
      });
    };

    void startSync();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [firebaseUser?.uid, activeSchool.profile.id]);

  const canAccessRoute = (route: NavRoute, targetRole: Role, school: SchoolData): boolean => {
    if (route === 'dashboard') return true;
    const allItems = NAV_GROUPS.flatMap((g) => g.items);
    const config = allItems.find((i) => i.id === route || i.aliases?.includes(route));
    if (!config) return false;
    if (!config.roles.includes(targetRole)) return false;
    if (config.moduleKey) {
      const mod = school.modules.find((m) => m.key === config.moduleKey);
      if (mod && !mod.enabled) return false;
    }
    return true;
  };

  const handleOpenCalendarWithDate = (date?: string) => {
    if (date) setCalendarInitialDate(date);
    setActiveRoute('kalender');
  };

  const handleStartJournalFromPrep = (prep: TeachingPrepRecord) => {
    setPendingPrepForJournal(prep);
    setActiveRoute('jurnal-mengajar');
  };

  // --- MUTATORS ---
  const handleSaveEvent = (ev: CalendarEvent) => {
    updateActiveSchool((school) => {
      const exists = school.events.some((e) => e.id === ev.id);
      return {
        ...school,
        events: exists
          ? school.events.map((e) => (e.id === ev.id ? ev : e))
          : [...school.events, ev],
      };
    });
    if (firebaseUser?.uid) {
      void upsertCloudEvent(firebaseUser.uid, ev).catch(() => {
        showToast('Gagal menyinkronkan kegiatan ke cloud.');
      });
    }
    showToast('Kegiatan tersimpan di Kalender');
  };

  const handleDeleteEvent = (eventId: string) => {
    updateActiveSchool((school) => ({
      ...school,
      events: school.events.filter((e) => e.id !== eventId),
    }));
    if (firebaseUser?.uid) {
      void deleteCloudEvent(firebaseUser.uid, eventId).catch(() => {
        showToast('Gagal menghapus kegiatan di cloud.');
      });
    }
    showToast('Kegiatan dihapus');
  };

  const handleAddCustomCategory = (name: string) => {
    updateActiveSchool((school) =>
      school.customCategories.includes(name)
        ? school
        : { ...school, customCategories: [...school.customCategories, name] }
    );
    showToast(`Kategori "${name}" ditambahkan`);
  };

  const handleSaveTodo = (todo: TodoItem) => {
    updateActiveSchool((school) => {
      const exists = school.todos.some((t) => t.id === todo.id);
      return {
        ...school,
        todos: exists
          ? school.todos.map((t) => (t.id === todo.id ? todo : t))
          : [todo, ...school.todos],
      };
    });
    if (firebaseUser?.uid) {
      void upsertCloudTodo(firebaseUser.uid, todo).catch(() => {
        showToast('Gagal menyinkronkan tugas ke cloud.');
      });
    }
    showToast('Tugas disimpan & disinkronkan ke Kalender');
  };

  const handleToggleTodo = (todoId: string) => {
    const existing = activeSchool.todos.find((t) => t.id === todoId);
    if (!existing) return;
    const toggled: TodoItem = { ...existing, completed: !existing.completed };
    updateActiveSchool((school) => ({
      ...school,
      todos: school.todos.map((t) => (t.id === todoId ? toggled : t)),
    }));
    if (firebaseUser?.uid) {
      void upsertCloudTodo(firebaseUser.uid, toggled).catch(() => {
        showToast('Gagal menyinkronkan status tugas ke cloud.');
      });
    }
  };

  const handleDeleteTodo = (todoId: string) => {
    updateActiveSchool((school) => ({
      ...school,
      todos: school.todos.filter((t) => t.id !== todoId),
    }));
    if (firebaseUser?.uid) {
      void deleteCloudTodo(firebaseUser.uid, todoId).catch(() => {
        showToast('Gagal menghapus tugas di cloud.');
      });
    }
    showToast('Tugas dihapus');
  };

  const handleSaveStickyNote = (note: StickyNoteRecord) => {
    updateActiveGuruExt((ext) => {
      const current = ext.stickyNotes || [];
      const exists = current.some((n) => n.id === note.id);
      return {
        ...ext,
        stickyNotes: exists
          ? current.map((n) => (n.id === note.id ? note : n))
          : [note, ...current],
      };
    });
    if (firebaseUser?.uid) {
      void upsertCloudStickyNote(firebaseUser.uid, note).catch(() => {
        showToast('Gagal menyinkronkan catatan ke cloud.');
      });
    }
    showToast('Catatan tempel disimpan');
  };

  const handleTogglePinStickyNote = (noteId: string) => {
    const existing = (activeGuruExt.stickyNotes || []).find((n) => n.id === noteId);
    if (!existing) return;
    const toggled: StickyNoteRecord = { ...existing, pinned: !existing.pinned };
    updateActiveGuruExt((ext) => ({
      ...ext,
      stickyNotes: (ext.stickyNotes || []).map((n) => (n.id === noteId ? toggled : n)),
    }));
    if (firebaseUser?.uid) {
      void upsertCloudStickyNote(firebaseUser.uid, toggled).catch(() => {
        showToast('Gagal menyinkronkan pin catatan ke cloud.');
      });
    }
  };

  const handleDeleteStickyNote = (noteId: string) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      stickyNotes: (ext.stickyNotes || []).filter((n) => n.id !== noteId),
    }));
    if (firebaseUser?.uid) {
      void deleteCloudStickyNote(firebaseUser.uid, noteId).catch(() => {
        showToast('Gagal menghapus catatan di cloud.');
      });
    }
    showToast('Catatan tempel dihapus');
  };

  const handleConvertNoteToTodo = (note: StickyNoteRecord) => {
    const titleText = note.title.trim() || note.content.trim().split('\n')[0]?.slice(0, 80) || 'Catatan Guru';
    const checklistText = (note.checklist || [])
      .map((c) => `${c.done ? '[x]' : '[ ]'} ${c.text}`)
      .join('\n');
    const combinedNotes = [note.content.trim(), checklistText].filter(Boolean).join('\n\n');
    const todo: TodoItem = {
      id: `td-note-${Date.now()}`,
      title: titleText,
      notes: combinedNotes || undefined,
      dueDate: note.dueDate || TODAY_ISO,
      dueTime: '08:00',
      priority: 'sedang',
      category: 'tugas-pribadi',
      linkedModule: 'Catatan Tempel',
      reminder: '1 hari sebelumnya',
      completed: false,
      createdByRole: role,
    };
    handleSaveTodo(todo);
    setActiveRoute('todo');
  };

  const handleApplyAiTodos = (titles: string[]) => {
    const newItems: TodoItem[] = titles.map((title, idx) => ({
      id: `td-ai-${Date.now()}-${idx}`,
      title,
      dueDate: TODAY_ISO,
      dueTime: '15:00',
      priority: 'sedang',
      category: 'tugas-pribadi',
      linkedModule: 'Umum',
      reminder: '1 hari sebelumnya',
      completed: false,
      createdByRole: role,
    }));
    updateActiveSchool((school) => ({
      ...school,
      todos: [...newItems, ...school.todos],
    }));
    if (firebaseUser?.uid) {
      void Promise.all(newItems.map((item) => upsertCloudTodo(firebaseUser.uid, item))).catch(
        () => {
          showToast('Sebagian tugas AI gagal disinkronkan ke cloud.');
        }
      );
    }
    showToast(`${newItems.length} tugas ditambahkan dari draf AI`);
  };

  const handleSaveJournal = (journal: TeachingJournal) => {
    updateActiveSchool((school) => {
      const exists = school.journals.some((j) => j.id === journal.id);
      return {
        ...school,
        journals: exists
          ? school.journals.map((j) => (j.id === journal.id ? journal : j))
          : [journal, ...school.journals],
      };
    });
    if (journal.linkedPrepId) {
      updateActiveGuruExt((ext) => ({
        ...ext,
        teachingPreps: (ext.teachingPreps || []).map((p) =>
          p.id === journal.linkedPrepId
            ? { ...p, linkedJournalId: journal.id, status: 'Selesai', updatedAt: TODAY_ISO }
            : p
        ),
      }));
    }
    showToast('Jurnal mengajar disimpan');
  };

  const handleDeleteJournal = (id: string) => {
    updateActiveSchool((school) => ({
      ...school,
      journals: school.journals.filter((j) => j.id !== id),
    }));
    showToast('Jurnal dihapus');
  };

  const handleSaveMaterial = (mat: TeachingMaterial, isEdit?: boolean) => {
    updateActiveSchool((school) => ({
      ...school,
      materials: isEdit
        ? school.materials.map((m) => (m.id === mat.id ? mat : m))
        : [mat, ...school.materials],
    }));
    showToast(isEdit ? 'Perangkat ajar diperbarui' : 'Perangkat ajar ditambahkan');
  };

  const handleDeleteMaterial = (id: string) => {
    updateActiveSchool((school) => ({
      ...school,
      materials: school.materials.filter((m) => m.id !== id),
    }));
    showToast('Perangkat ajar dihapus');
  };

  const handleUpdateMaterialStatus = (
    id: string,
    status: TeachingMaterial['status']
  ) => {
    updateActiveSchool((school) => ({
      ...school,
      materials: school.materials.map((m) => (m.id === id ? { ...m, status } : m)),
    }));
    showToast(`Status perangkat diubah ke ${status}`);
  };

  const handleSaveAssessment = (record: AssessmentRecord, isEdit?: boolean) => {
    updateActiveSchool((school) => ({
      ...school,
      assessments: isEdit
        ? school.assessments.map((a) => (a.id === record.id ? record : a))
        : [record, ...school.assessments],
    }));
    showToast(isEdit ? 'Data asesmen diperbarui' : 'Asesmen baru ditambahkan');
  };

  const handleDeleteAssessment = (id: string) => {
    updateActiveSchool((school) => ({
      ...school,
      assessments: school.assessments.filter((a) => a.id !== id),
    }));
    showToast('Asesmen dihapus');
  };

  const handleSavePlan = (plan: LearningPlanRecord, isNew: boolean) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      learningPlans: isNew
        ? [plan, ...ext.learningPlans]
        : ext.learningPlans.map((p) => (p.id === plan.id ? plan : p)),
    }));
    showToast(isNew ? 'Perencanaan pembelajaran disimpan' : 'Perencanaan pembelajaran diperbarui');
  };

  const handleDeletePlan = (id: string) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      learningPlans: ext.learningPlans.filter((p) => p.id !== id),
    }));
    showToast('Perencanaan pembelajaran dihapus');
  };

  const handleSaveSubject = (subject: SubjectMaster) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      subjects: [...ext.subjects, subject],
    }));
    showToast(`Mata pelajaran "${subject.name}" ditambahkan`);
  };

  const handleDeleteSubject = (id: string) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      subjects: ext.subjects.filter((s) => s.id !== id),
    }));
    showToast('Mata pelajaran dihapus');
  };

  const handleSaveProgressNote = (note: StudentProgressNote, isNew: boolean) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      studentProgress: isNew
        ? [note, ...ext.studentProgress]
        : ext.studentProgress.map((n) => (n.id === note.id ? note : n)),
    }));
    showToast(isNew ? 'Catatan perkembangan murid disimpan' : 'Catatan perkembangan diperbarui');
  };

  const handleDeleteProgressNote = (id: string) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      studentProgress: ext.studentProgress.filter((n) => n.id !== id),
    }));
    showToast('Catatan perkembangan dihapus');
  };

  const handleSaveDuty = (duty: TeacherDutyRecord, isNew: boolean) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      teacherDuties: isNew
        ? [duty, ...ext.teacherDuties]
        : ext.teacherDuties.map((d) => (d.id === duty.id ? duty : d)),
    }));
    showToast(isNew ? 'Tugas / kegiatan guru dicatat' : 'Tugas / kegiatan guru diperbarui');
  };

  const handleDeleteDuty = (id: string) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      teacherDuties: ext.teacherDuties.filter((d) => d.id !== id),
    }));
    showToast('Tugas / kegiatan guru dihapus');
  };

  const handleSavePrep = (prep: TeachingPrepRecord, isNew: boolean) => {
    updateActiveGuruExt((ext) => {
      const current = ext.teachingPreps || [];
      return {
        ...ext,
        teachingPreps: isNew
          ? [prep, ...current]
          : current.map((p) => (p.id === prep.id ? prep : p)),
      };
    });
    showToast(isNew ? 'Persiapan mengajar dibuat' : 'Persiapan mengajar diperbarui');
  };

  const handleDeletePrep = (id: string) => {
    updateActiveGuruExt((ext) => ({
      ...ext,
      teachingPreps: (ext.teachingPreps || []).filter((p) => p.id !== id),
    }));
    showToast('Persiapan mengajar dihapus');
  };

  const handleSaveStudentAttendance = (record: StudentAttendanceRecord, silent?: boolean) => {
    updateActiveGuruExt((ext) => {
      const current = ext.studentAttendance || [];
      const exists = current.some(
        (r) => r.id === record.id || (r.date === record.date && r.className === record.className)
      );
      return {
        ...ext,
        studentAttendance: exists
          ? current.map((r) =>
              r.id === record.id || (r.date === record.date && r.className === record.className)
                ? record
                : r
            )
          : [record, ...current],
      };
    });
    if (!silent) {
      showToast(`Daftar hadir ${record.className} disimpan`);
    }
  };

  const handleSaveProfile = (profile: SchoolProfile) => {
    updateActiveSchool((school) => ({ ...school, profile }));
    showToast('Profil sekolah disimpan');
  };

  const handleSaveSchedule = (item: TeachingScheduleItem) => {
    updateActiveSchool((school) => {
      const exists = school.schedules.some((s) => s.id === item.id);
      return {
        ...school,
        schedules: exists
          ? school.schedules.map((s) => (s.id === item.id ? item : s))
          : [...school.schedules, item],
      };
    });
    showToast('Jadwal pelajaran disimpan');
  };

  const handleDeleteSchedule = (id: string) => {
    updateActiveSchool((school) => ({
      ...school,
      schedules: school.schedules.filter((s) => s.id !== id),
    }));
    showToast('Jadwal pelajaran dihapus');
  };

  const handleSaveClass = (cls: ClassRoom) => {
    updateActiveSchool((school) => {
      const exists = school.classes.some((c) => c.id === cls.id);
      return {
        ...school,
        classes: exists
          ? school.classes.map((c) => (c.id === cls.id ? cls : c))
          : [...school.classes, cls],
      };
    });
    showToast('Data kelas disimpan');
  };

  const handleDeleteClass = (id: string) => {
    updateActiveSchool((school) => ({
      ...school,
      classes: school.classes.filter((c) => c.id !== id),
    }));
    showToast('Data kelas dihapus');
  };

  const handleSaveStudent = (student: StudentRecord) => {
    updateActiveSchool((school) => {
      const exists = school.students.some((s) => s.id === student.id);
      return {
        ...school,
        students: exists
          ? school.students.map((s) => (s.id === student.id ? student : s))
          : [...school.students, student],
      };
    });
    showToast('Data siswa disimpan');
  };

  const handleDeleteStudent = (id: string) => {
    updateActiveSchool((school) => ({
      ...school,
      students: school.students.filter((s) => s.id !== id),
    }));
    showToast('Data siswa dihapus');
  };

  const handleSaveIdentityPrefs = (nextPrefs: UserIdentityPrefs) => {
    setIdentityPrefs(nextPrefs);
    saveIdentityPrefs(firebaseUser, nextPrefs);
    showToast('Pengaturan akun & sapaan disimpan');
  };

  const handleResetIdentityPrefs = () => {
    setIdentityPrefs(null);
    clearIdentityPrefs(firebaseUser);
    showToast('Identitas dikembalikan ke aturan bawaan akun');
  };

  const handleMarkAllNotificationsRead = () => {
    updateActiveSchool((school) => ({
      ...school,
      notifications: school.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const handleNotificationClick = (notif: NotificationItem) => {
    updateActiveSchool((school) => ({
      ...school,
      notifications: school.notifications.map((n) =>
        n.id === notif.id ? { ...n, read: true } : n
      ),
    }));
    if (canAccessRoute(notif.route, role, activeSchool)) {
      setActiveRoute(notif.route);
    }
  };

  const persistRegulations = (next: RegulationRecord[]) => {
    setRegulations(next);
    try {
      window.localStorage.setItem(REGULATIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota/storage restrictions in private WebViews
    }
  };

  const handleOpenRegulations = (
    moduleKey?: RegulationModuleKey,
    regulationId?: string
  ) => {
    setRegModuleFilter(moduleKey ?? 'semua');
    setRegFocusId(regulationId ?? null);
    setActiveRoute('pusat-regulasi');
  };

  const handleSaveRegulation = (reg: RegulationRecord, isNew: boolean) => {
    const next = isNew
      ? [reg, ...regulations]
      : regulations.map((r) => (r.id === reg.id ? reg : r));
    persistRegulations(next);
    showToast(isNew ? 'Regulasi baru ditambahkan' : 'Entri regulasi diperbarui');
  };

  const handleVerifyRegulation = (
    id: string,
    note: string,
    verifiedBy: string,
    nextStatus: RegulationStatus
  ) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const next = regulations.map((r) => {
      if (r.id !== id) return r;
      return {
        ...r,
        status: nextStatus,
        lastVerifiedAt: nextStatus === 'belum-terverifikasi' ? r.lastVerifiedAt : todayIso,
        verificationNote: note,
        history: [
          {
            date: todayIso,
            summary: note,
            verifiedBy,
            statusAfter: nextStatus,
          },
          ...r.history,
        ],
      };
    });
    persistRegulations(next);
    showToast('Log verifikasi regulasi disimpan');
  };

  const handleResetRegulations = () => {
    persistRegulations(INITIAL_REGULATIONS);
    showToast('Basis regulasi dikembalikan ke data awal terverifikasi');
  };

  const handleResetSession = () => {
    setActiveRoute('dashboard');
    void onLogout();
  };

  const isPlanningGroup =
    activeRoute === 'perencanaan-pembelajaran' ||
    activeRoute === 'cp-tp-atp' ||
    activeRoute === 'perangkat-ajar' ||
    activeRoute === 'modul-ajar-rpp' ||
    activeRoute === 'lkpd' ||
    activeRoute === 'bahan-media' ||
    activeRoute === 'instrumen-rubrik';

  const isCalendarGroup =
    activeRoute === 'kalender' ||
    activeRoute === 'agenda-sekolah' ||
    activeRoute === 'todo' ||
    activeRoute === 'catatan-tempel';

  const isClassAndDutyGroup =
    activeRoute === 'tugas-guru' ||
    activeRoute === 'administrasi-kelas' ||
    activeRoute === 'data-siswa';

  const isReportGroup =
    activeRoute === 'laporan' ||
    activeRoute === 'arsip' ||
    activeRoute === 'pusat-regulasi';

  const isUjianGroup =
    activeRoute === 'ujian-online' ||
    activeRoute === 'bank-soal' ||
    activeRoute === 'akses-ujian';

  const isNilaiGroup =
    activeRoute === 'daftar-nilai' ||
    activeRoute === 'nilai-remidial' ||
    activeRoute === 'nilai-rekap-tp' ||
    activeRoute === 'nilai-catatan-rapor' ||
    activeRoute === 'nilai-kokurikuler' ||
    activeRoute === 'nilai-rapor-murid';

  const isBelajarGroup =
    activeRoute === 'asesmen' ||
    isUjianGroup ||
    isNilaiGroup ||
    activeRoute === 'perkembangan-hasil';

  const isArsipGroup = isClassAndDutyGroup || isReportGroup;

  return (
    <DocumentPreviewProvider
      defaultLogoLeftUrl={activeSchool.profile.cityLogoUrl}
      defaultLogoRightUrl={activeSchool.profile.schoolLogoUrl}
    >
      <div className="sg-ambient-bg flex min-h-dvh w-full overflow-x-clip text-[var(--sg-ink)] lg:h-dvh lg:overflow-hidden lg:px-4">
        <div className="sg-shell mx-auto flex min-h-dvh w-full max-w-[1480px] flex-1 lg:my-3.5 lg:h-[calc(100dvh-1.75rem)] lg:min-h-0 lg:overflow-hidden lg:rounded-[28px]">
          <Sidebar
            activeRoute={activeRoute}
            onNavigate={setActiveRoute}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
            role={role}
            modules={activeSchool.modules}
            activeSchool={activeSchool}
            onOpenAi={() => setAiOpen(true)}
            aiEnabled={aiEnabled}
          />

        <div className="flex min-w-0 flex-1 flex-col bg-white/85 dark:bg-[#162126]/82 lg:min-h-0">
          <TopBar
            activeRoute={activeRoute}
            user={activeUser}
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            onToggleSidebarCollapse={() => setSidebarCollapsed((c) => !c)}
            onOpenAi={() => setAiOpen(true)}
            aiEnabled={aiEnabled}
            notifications={activeSchool.notifications}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onNotificationClick={handleNotificationClick}
            onNavigate={setActiveRoute}
            onResetSession={handleResetSession}
          />

          <main
            ref={mainRef}
            className="min-w-0 w-full max-w-[1440px] flex-1 overflow-x-clip px-3.5 pt-3.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 lg:min-h-0 lg:overflow-y-auto lg:px-7 lg:py-4"
          >
            {activeRoute === 'dashboard' && (
              <DashboardView
                school={activeSchool}
                guruExt={activeGuruExt}
                user={activeUser}
                onNavigate={setActiveRoute}
                onOpenCalendarWithDate={handleOpenCalendarWithDate}
                onToggleTodo={handleToggleTodo}
                onStartJournalFromPrep={handleStartJournalFromPrep}
                onSaveEvent={handleSaveEvent}
                onSaveTodo={handleSaveTodo}
                onQuickAddAgenda={() => {
                  setAutoOpenModal('event');
                  setActiveRoute('kalender');
                }}
                onQuickAddTodo={() => {
                  setAutoOpenModal('todo');
                  setActiveRoute('todo');
                }}
                onOpenScheduleImport={() => setScheduleImportOpen(true)}
              />
            )}

            {(activeRoute === 'persiapan-mengajar' || activeRoute === 'jadwal-mengajar') &&
              (activeRoute === 'persiapan-mengajar' ? (
                <PersiapanMengajarView
                  profile={activeSchool.profile}
                  teacherName={activeUser.name}
                  teacherNip={activeUser.nip}
                  schedules={activeSchool.schedules}
                  classes={activeSchool.classes}
                  subjects={activeGuruExt.subjects}
                  plans={activeGuruExt.learningPlans}
                  materials={activeSchool.materials}
                  preps={activeGuruExt.teachingPreps || []}
                  onSavePrep={handleSavePrep}
                  onDeletePrep={handleDeletePrep}
                  onStartJournalFromPrep={handleStartJournalFromPrep}
                  onNavigate={setActiveRoute}
                />
              ) : (
                <JadwalMengajarView
                  schedules={activeSchool.schedules}
                  classes={activeSchool.classes}
                  teacherName={activeUser.name}
                  academicYear={activeSchool.profile.academicYear}
                  semester={activeSchool.profile.semester}
                  defaultClass={activeUser.assignedClass}
                  onSaveSchedule={handleSaveSchedule}
                  onDeleteSchedule={handleDeleteSchedule}
                  onNavigateToJournal={() => setActiveRoute('jurnal-mengajar')}
                />
              ))}

            {(activeRoute === 'daftar-hadir' || activeRoute === 'rekap-kehadiran') && (
              <DaftarHadirView
                profile={activeSchool.profile}
                teacherName={activeUser.name}
                teacherNip={activeUser.nip}
                assignedClass={activeUser.assignedClass}
                classes={activeSchool.classes}
                students={activeSchool.students}
                records={activeGuruExt.studentAttendance || []}
                initialMode={activeRoute === 'rekap-kehadiran' ? 'rekap' : 'harian'}
                onSaveRecord={handleSaveStudentAttendance}
              />
            )}

            {activeRoute === 'perkembangan-murid' && (
              <PerkembanganMuridView
                profile={activeSchool.profile}
                role={role}
                userName={activeUser.name}
                assignedClass={activeUser.assignedClass}
                classes={activeSchool.classes}
                students={activeSchool.students}
                subjects={activeGuruExt.subjects}
                notes={activeGuruExt.studentProgress}
                onSaveNote={handleSaveProgressNote}
                onDeleteNote={handleDeleteProgressNote}
                onOpenAi={() => setAiOpen(true)}
              />
            )}

            {(activeRoute === 'jurnal-mengajar' || activeRoute === 'rekap-jurnal') && (
              <JurnalMengajarView
                journals={activeSchool.journals}
                classes={activeSchool.classes}
                schedules={activeSchool.schedules}
                preps={activeGuruExt.teachingPreps || []}
                events={activeSchool.events}
                subjects={activeGuruExt.subjects}
                studentAttendance={activeGuruExt.studentAttendance || []}
                profile={activeSchool.profile}
                teacherName={activeUser.name}
                teacherNip={activeUser.nip}
                initialTab={activeRoute === 'rekap-jurnal' ? 'rekap' : 'harian'}
                onChangeTab={(tab) =>
                  setActiveRoute(tab === 'rekap' ? 'rekap-jurnal' : 'jurnal-mengajar')
                }
                autoOpenNew={autoOpenModal === 'journal'}
                prepDraft={pendingPrepForJournal}
                aiDraftText={journalAiDraft}
                onClearAutoOpen={() => setAutoOpenModal(null)}
                onClearPrepDraft={() => setPendingPrepForJournal(null)}
                onClearAiDraft={() => setJournalAiDraft('')}
                onSaveJournal={handleSaveJournal}
                onDeleteJournal={handleDeleteJournal}
                onOpenAi={() => setAiOpen(true)}
              />
            )}

            {isPlanningGroup && (
              <>
                {(activeRoute === 'perencanaan-pembelajaran' || activeRoute === 'cp-tp-atp') && (
                  <PerencanaanView
                    profile={activeSchool.profile}
                    classes={activeSchool.classes}
                    subjects={activeGuruExt.subjects}
                    plans={activeGuruExt.learningPlans}
                    role={role}
                    authorName={activeUser.name}
                    onSavePlan={handleSavePlan}
                    onDeletePlan={handleDeletePlan}
                    onSaveSubject={handleSaveSubject}
                    onDeleteSubject={handleDeleteSubject}
                    onOpenAi={() => setAiOpen(true)}
                  />
                )}

                {(activeRoute === 'perangkat-ajar' ||
                  activeRoute === 'modul-ajar-rpp' ||
                  activeRoute === 'lkpd' ||
                  activeRoute === 'bahan-media' ||
                  activeRoute === 'instrumen-rubrik') && (
                  <PerangkatAjarView
                    materials={activeSchool.materials}
                    classes={activeSchool.classes}
                    subjects={activeGuruExt.subjects}
                    profile={activeSchool.profile}
                    role={role}
                    authorName={activeUser.name}
                    initialTypeFilter={
                      (activeRoute === 'modul-ajar-rpp'
                        ? 'Modul-RPP'
                        : activeRoute === 'lkpd'
                          ? 'LKPD'
                          : activeRoute === 'bahan-media'
                            ? 'Bahan-Media'
                            : activeRoute === 'instrumen-rubrik'
                              ? 'Instrumen-Rubrik'
                              : 'Semua') as MaterialFilterGroup
                    }
                    autoOpenNew={autoOpenModal === 'material'}
                    onClearAutoOpen={() => setAutoOpenModal(null)}
                    onSaveMaterial={handleSaveMaterial}
                    onDeleteMaterial={handleDeleteMaterial}
                    onUpdateStatus={handleUpdateMaterialStatus}
                    onOpenAi={() => setAiOpen(true)}
                  />
                )}
              </>
            )}

            {isBelajarGroup && (
              <>
                {activeRoute === 'asesmen' && (
                  <AsesmenView
                    assessments={activeSchool.assessments}
                    classes={activeSchool.classes}
                    subjects={activeGuruExt.subjects}
                    profile={activeSchool.profile}
                    userName={activeUser.name}
                    autoOpenNew={autoOpenModal === 'assessment'}
                    onClearAutoOpen={() => setAutoOpenModal(null)}
                    onSaveAssessment={handleSaveAssessment}
                    onDeleteAssessment={handleDeleteAssessment}
                    onNavigate={setActiveRoute}
                  />
                )}

                {isUjianGroup && (
                  <UjianOnlineView
                    profile={activeSchool.profile}
                    classes={activeSchool.classes}
                    students={activeSchool.students}
                    subjects={activeGuruExt.subjects}
                    assessments={activeSchool.assessments}
                    section={
                      activeRoute === 'bank-soal'
                        ? 'bank-soal'
                        : activeRoute === 'akses-ujian'
                          ? 'akses-role'
                          : 'sesi'
                    }
                    onNavigate={setActiveRoute}
                  />
                )}

                {isNilaiGroup && (
                  <DaftarNilaiView
                    profile={activeSchool.profile}
                    userName={activeUser.name}
                    userNip={activeUser.nip}
                    classes={activeSchool.classes}
                    students={activeSchool.students}
                    subjects={activeGuruExt.subjects}
                    assessments={activeSchool.assessments}
                    attendanceRecords={activeGuruExt.studentAttendance || []}
                    section={
                      activeRoute === 'nilai-remidial'
                        ? 'remidial'
                        : activeRoute === 'nilai-rekap-tp'
                          ? 'rekap-tp'
                          : activeRoute === 'nilai-catatan-rapor'
                            ? 'catatan-rapor'
                            : activeRoute === 'nilai-kokurikuler'
                              ? 'kokurikuler'
                              : activeRoute === 'nilai-rapor-murid'
                                ? 'rapor-murid'
                                : 'leger'
                    }
                    onNavigate={setActiveRoute}
                    onSaveProfile={handleSaveProfile}
                  />
                )}

                {activeRoute === 'perkembangan-hasil' && (
                  <PerkembanganHasilView
                    profile={activeSchool.profile}
                    classes={activeSchool.classes}
                    students={activeSchool.students}
                    assessments={activeSchool.assessments}
                    notes={activeGuruExt.studentProgress}
                    attendanceRecords={activeGuruExt.studentAttendance || []}
                    subjects={activeGuruExt.subjects}
                    onNavigate={setActiveRoute}
                  />
                )}
              </>
            )}

            {isCalendarGroup &&
              (activeRoute === 'kalender' ? (
                  <CalendarView
                    events={activeSchool.events}
                    todos={activeSchool.todos}
                    customCategories={activeSchool.customCategories}
                    initialDate={calendarInitialDate}
                    defaultUserName={activeUser.name}
                    autoOpenNewEvent={autoOpenModal === 'event'}
                    onClearAutoOpen={() => setAutoOpenModal(null)}
                    onSaveEvent={handleSaveEvent}
                    onDeleteEvent={handleDeleteEvent}
                    onAddCustomCategory={handleAddCustomCategory}
                    onNavigateToTodo={() => setActiveRoute('todo')}
                    onOpenScheduleImport={() => setScheduleImportOpen(true)}
                  />
                ) : activeRoute === 'agenda-sekolah' ? (
                  <AgendaSekolahView
                    events={activeSchool.events}
                    onOpenCalendarDate={handleOpenCalendarWithDate}
                  />
                ) : activeRoute === 'catatan-tempel' ? (
                  <StickyNotesView
                    notes={activeGuruExt.stickyNotes || []}
                    onSaveNote={handleSaveStickyNote}
                    onTogglePin={handleTogglePinStickyNote}
                    onDeleteNote={handleDeleteStickyNote}
                    onConvertToTodo={handleConvertNoteToTodo}
                    onOpenCalendarDate={handleOpenCalendarWithDate}
                    onOpenScheduleImport={() => setScheduleImportOpen(true)}
                  />
                ) : (
                  <TodoView
                    todos={activeSchool.todos}
                    role={role}
                    autoOpenNew={autoOpenModal === 'todo'}
                    onClearAutoOpen={() => setAutoOpenModal(null)}
                    onSaveTodo={handleSaveTodo}
                    onToggleTodo={handleToggleTodo}
                    onDeleteTodo={handleDeleteTodo}
                    onOpenCalendarDate={handleOpenCalendarWithDate}
                    onOpenAi={() => setAiOpen(true)}
                    onOpenScheduleImport={() => setScheduleImportOpen(true)}
                  />
                ))}

            {isArsipGroup &&
              (activeRoute === 'laporan' ? (
                  <LaporanView
                    school={activeSchool}
                    plans={activeGuruExt.learningPlans}
                    attendanceRecords={activeGuruExt.studentAttendance || []}
                  />
                ) : activeRoute === 'arsip' ? (
                  <ArsipView
                    archives={activeSchool.archives}
                    plans={activeGuruExt.learningPlans}
                    school={activeSchool}
                    duties={activeGuruExt.teacherDuties}
                  />
                ) : activeRoute === 'administrasi-kelas' ? (
                  <AdministrasiKelasView
                    classes={activeSchool.classes}
                    onSaveClass={handleSaveClass}
                    onDeleteClass={handleDeleteClass}
                  />
                ) : activeRoute === 'data-siswa' ? (
                  <DataSiswaView
                    students={activeSchool.students}
                    classes={activeSchool.classes}
                    onSaveStudent={handleSaveStudent}
                    onDeleteStudent={handleDeleteStudent}
                  />
                ) : activeRoute === 'tugas-guru' ? (
                  <TugasGuruView
                    profile={activeSchool.profile}
                    userName={activeUser.name}
                    duties={activeGuruExt.teacherDuties}
                    skDoc={activeGuruExt.skPembagianTugas}
                    onSaveDuty={handleSaveDuty}
                    onDeleteDuty={handleDeleteDuty}
                    onOpenAi={() => setAiOpen(true)}
                  />
                ) : (
                  <PusatRegulasiView
                    regulations={regulations}
                    role={role}
                    userName={activeUser.name}
                    initialModuleFilter={regModuleFilter}
                    initialFocusId={regFocusId}
                    onClearFocus={() => setRegFocusId(null)}
                    onSaveRegulation={handleSaveRegulation}
                    onVerifyRegulation={handleVerifyRegulation}
                    onResetRegulations={handleResetRegulations}
                  />
                ))}

            {activeRoute === 'profil-sekolah' && (
              <ProfilSekolahView
                profile={activeSchool.profile}
                canEdit={true}
                onSaveProfile={handleSaveProfile}
                fontScale={fontScale}
                onChangeFontScale={setFontScale}
                theme={theme}
                onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                identity={resolvedIdentity}
                identityPrefs={identityPrefs}
                classes={activeSchool.classes}
                teachers={activeSchool.teachers}
                onSaveIdentityPrefs={handleSaveIdentityPrefs}
                onResetIdentityPrefs={handleResetIdentityPrefs}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Frosted Glass Bottom Navigation */}
      <MobileBottomNav
        activeRoute={activeRoute}
        modules={activeSchool.modules}
        onNavigate={setActiveRoute}
        onOpenMenu={() => setMobileNavOpen(true)}
      />

      {/* Contextual AI Assistant Drawer */}
      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        activeRoute={activeRoute}
        schoolName={activeSchool.profile.name}
        schoolJenjang={activeSchool.profile.jenjang}
        regulations={regulations}
        onOpenRegulations={handleOpenRegulations}
        onApplyTodos={handleApplyAiTodos}
        onApplyJournalDraft={(text) => {
          setJournalAiDraft(text);
          setAiOpen(false);
        }}
      />

      {/* Schedule & WA Message Importer */}
      <ScheduleImportModal
        open={scheduleImportOpen}
        onClose={() => setScheduleImportOpen(false)}
        defaultOwner={activeUser.name}
        defaultRole={role}
        onSaveEvent={handleSaveEvent}
        onSaveTodo={handleSaveTodo}
        onSaveStickyNote={handleSaveStickyNote}
        onSaved={({ events: evCount, todos: tdCount, notes: ntCount }) => {
          const parts: string[] = [];
          if (evCount > 0) parts.push(`${evCount} agenda`);
          if (tdCount > 0) parts.push(`${tdCount} to-do`);
          if (ntCount > 0) parts.push(`${ntCount} catatan`);
          if (parts.length > 0) {
            showToast(`Tersimpan & tersinkron: ${parts.join(', ')}`);
          }
        }}
      />

      {/* Subtle Action Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 rounded-[14px] border border-white/20 bg-[var(--acc)]/95 px-4 py-2.5 text-center text-[13px] font-medium text-white shadow-[0_14px_34px_-8px_rgba(15,118,130,0.45)] backdrop-blur-md dark:bg-[#162126]/95 dark:text-[#EAF2F4] sm:left-auto sm:right-5 sm:max-w-sm sm:text-left lg:bottom-5"
        >
          {toastMessage}
        </div>
      )}
    </div>
    </DocumentPreviewProvider>
  );
}
