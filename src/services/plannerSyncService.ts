import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CalendarEvent,
  StickyNoteCheckItem,
  StickyNoteColor,
  StickyNoteRecord,
  TodoItem,
  TodoSubtask,
} from '../types';

const VALID_EVENT_STATUSES = ['Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'] as const;
const VALID_TODO_PRIORITIES = ['rendah', 'sedang', 'tinggi'] as const;
const VALID_TODO_CATEGORIES = ['tugas-pribadi', 'tenggat-administrasi'] as const;
const VALID_ROLES = ['guru', 'kepsek', 'operator'] as const;
const VALID_NOTE_COLORS: StickyNoteColor[] = [
  'teal',
  'cyan',
  'indigo',
  'emerald',
  'rose',
  'slate',
];

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${prefix}-${Date.now()}`;
}

function clamp(raw: string | undefined, max: number): string {
  return String(raw ?? '').slice(0, max);
}

function buildEventFields(uid: string, event: CalendarEvent) {
  const id = sanitizeId(event.id, 'ev');
  const status = VALID_EVENT_STATUSES.includes(event.status) ? event.status : 'Terjadwal';
  const payload: Record<string, unknown> = {
    id,
    teacherUid: uid,
    title: clamp(event.title, 200) || 'Agenda',
    category: clamp(event.category, 60) || 'agenda-sekolah',
    date: clamp(event.date, 20),
    startTime: clamp(event.startTime, 12),
    endTime: clamp(event.endTime, 12),
    description: clamp(event.description, 1500),
    reminder: clamp(event.reminder, 80) || 'Tidak ada',
    owner: clamp(event.owner, 120) || 'Guru',
    status,
  };
  if (event.location && event.location.trim()) {
    payload.location = clamp(event.location.trim(), 160);
  }
  if (event.linkedTodoId && event.linkedTodoId.trim()) {
    payload.linkedTodoId = clamp(event.linkedTodoId.trim(), 128);
  }
  return { id, payload, optionalKeys: ['location', 'linkedTodoId'] as const };
}

function buildTodoFields(uid: string, todo: TodoItem) {
  const id = sanitizeId(todo.id, 'td');
  const priority = VALID_TODO_PRIORITIES.includes(todo.priority) ? todo.priority : 'sedang';
  const category = VALID_TODO_CATEGORIES.includes(todo.category)
    ? todo.category
    : 'tugas-pribadi';
  const createdByRole = VALID_ROLES.includes(todo.createdByRole) ? todo.createdByRole : 'guru';

  const payload: Record<string, unknown> = {
    id,
    teacherUid: uid,
    title: clamp(todo.title, 200) || 'Tugas',
    dueDate: clamp(todo.dueDate, 20),
    priority,
    category,
    linkedModule: clamp(todo.linkedModule, 80) || 'Umum',
    reminder: clamp(todo.reminder, 80) || 'Tidak ada',
    completed: Boolean(todo.completed),
    createdByRole,
  };
  if (todo.notes !== undefined && todo.notes.length > 0) {
    payload.notes = clamp(todo.notes, 2000);
  }
  if (todo.dueTime && todo.dueTime.trim()) {
    payload.dueTime = clamp(todo.dueTime.trim(), 12);
  }
  if (Array.isArray(todo.subtodos) && todo.subtodos.length > 0) {
    payload.subtodos = todo.subtodos.slice(0, 30).map((s: TodoSubtask) => ({
      id: sanitizeId(s.id, 'sub'),
      title: clamp(s.title, 200),
      done: Boolean(s.done),
    }));
  }
  return { id, payload, optionalKeys: ['notes', 'dueTime', 'subtodos'] as const };
}

function buildStickyNoteFields(uid: string, note: StickyNoteRecord) {
  const id = sanitizeId(note.id, 'note');
  const color = VALID_NOTE_COLORS.includes(note.color) ? note.color : 'teal';
  const payload: Record<string, unknown> = {
    id,
    teacherUid: uid,
    title: clamp(note.title, 200),
    content: clamp(note.content, 4000),
    color,
    tag: clamp(note.tag || 'Umum', 60),
    pinned: Boolean(note.pinned),
    clientUpdatedAt: clamp(note.updatedAt || new Date().toISOString(), 40),
  };
  if (note.dueDate && note.dueDate.trim()) {
    payload.dueDate = clamp(note.dueDate.trim(), 20);
  }
  if (Array.isArray(note.checklist) && note.checklist.length > 0) {
    payload.checklist = note.checklist.slice(0, 40).map((c: StickyNoteCheckItem) => ({
      id: sanitizeId(c.id, 'chk'),
      text: clamp(c.text, 300),
      done: Boolean(c.done),
    }));
  }
  return { id, payload, optionalKeys: ['dueDate', 'checklist'] as const };
}

function docToEvent(data: Record<string, unknown>): CalendarEvent {
  return {
    id: String(data.id ?? ''),
    title: String(data.title ?? ''),
    category: String(data.category ?? 'agenda-sekolah') as CalendarEvent['category'],
    date: String(data.date ?? ''),
    startTime: String(data.startTime ?? ''),
    endTime: String(data.endTime ?? ''),
    location: typeof data.location === 'string' ? data.location : undefined,
    description: String(data.description ?? ''),
    reminder: String(data.reminder ?? 'Tidak ada'),
    owner: String(data.owner ?? 'Guru'),
    status: (VALID_EVENT_STATUSES.includes(data.status as CalendarEvent['status'])
      ? data.status
      : 'Terjadwal') as CalendarEvent['status'],
    linkedTodoId: typeof data.linkedTodoId === 'string' ? data.linkedTodoId : undefined,
  };
}

function docToTodo(data: Record<string, unknown>): TodoItem {
  return {
    id: String(data.id ?? ''),
    title: String(data.title ?? ''),
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    subtodos: Array.isArray(data.subtodos) ? (data.subtodos as TodoSubtask[]) : undefined,
    dueDate: String(data.dueDate ?? ''),
    dueTime: typeof data.dueTime === 'string' ? data.dueTime : undefined,
    priority: (VALID_TODO_PRIORITIES.includes(data.priority as TodoItem['priority'])
      ? data.priority
      : 'sedang') as TodoItem['priority'],
    category: (VALID_TODO_CATEGORIES.includes(data.category as TodoItem['category'])
      ? data.category
      : 'tugas-pribadi') as TodoItem['category'],
    linkedModule: String(data.linkedModule ?? 'Umum'),
    reminder: String(data.reminder ?? 'Tidak ada'),
    completed: Boolean(data.completed),
    createdByRole: (VALID_ROLES.includes(data.createdByRole as TodoItem['createdByRole'])
      ? data.createdByRole
      : 'guru') as TodoItem['createdByRole'],
  };
}

function docToStickyNote(data: Record<string, unknown>): StickyNoteRecord {
  return {
    id: String(data.id ?? ''),
    title: String(data.title ?? ''),
    content: String(data.content ?? ''),
    color: (VALID_NOTE_COLORS.includes(data.color as StickyNoteColor)
      ? data.color
      : 'teal') as StickyNoteColor,
    tag: String(data.tag ?? 'Umum'),
    pinned: Boolean(data.pinned),
    dueDate: typeof data.dueDate === 'string' ? data.dueDate : undefined,
    checklist: Array.isArray(data.checklist)
      ? (data.checklist as StickyNoteCheckItem[])
      : undefined,
    updatedAt: String(data.clientUpdatedAt ?? new Date().toISOString()),
  };
}

export async function upsertCloudEvent(uid: string, event: CalendarEvent): Promise<void> {
  const { id, payload, optionalKeys } = buildEventFields(uid, event);
  const path = `users/${uid}/events/${id}`;
  const ref = doc(db, 'users', uid, 'events', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.id;
      delete updatePayload.teacherUid;
      optionalKeys.forEach((key) => {
        if (!(key in updatePayload)) {
          updatePayload[key] = deleteField();
        }
      });
      updatePayload.updatedAt = serverTimestamp();
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudEvent(uid: string, eventId: string): Promise<void> {
  const id = sanitizeId(eventId, 'ev');
  const path = `users/${uid}/events/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'events', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudTodo(uid: string, todo: TodoItem): Promise<void> {
  const { id, payload, optionalKeys } = buildTodoFields(uid, todo);
  const path = `users/${uid}/todos/${id}`;
  const ref = doc(db, 'users', uid, 'todos', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.id;
      delete updatePayload.teacherUid;
      optionalKeys.forEach((key) => {
        if (!(key in updatePayload)) {
          updatePayload[key] = deleteField();
        }
      });
      updatePayload.updatedAt = serverTimestamp();
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudTodo(uid: string, todoId: string): Promise<void> {
  const id = sanitizeId(todoId, 'td');
  const path = `users/${uid}/todos/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'todos', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudStickyNote(
  uid: string,
  note: StickyNoteRecord
): Promise<void> {
  const { id, payload, optionalKeys } = buildStickyNoteFields(uid, note);
  const path = `users/${uid}/stickyNotes/${id}`;
  const ref = doc(db, 'users', uid, 'stickyNotes', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.id;
      delete updatePayload.teacherUid;
      optionalKeys.forEach((key) => {
        if (!(key in updatePayload)) {
          updatePayload[key] = deleteField();
        }
      });
      updatePayload.updatedAt = serverTimestamp();
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudStickyNote(uid: string, noteId: string): Promise<void> {
  const id = sanitizeId(noteId, 'note');
  const path = `users/${uid}/stickyNotes/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'stickyNotes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface PlannerSyncCallbacks {
  onEvents: (events: CalendarEvent[]) => void;
  onTodos: (todos: TodoItem[]) => void;
  onStickyNotes: (notes: StickyNoteRecord[]) => void;
  onError?: (err: unknown) => void;
}

export function subscribePlannerCollections(
  uid: string,
  callbacks: PlannerSyncCallbacks
): () => void {
  const eventsPath = `users/${uid}/events`;
  const todosPath = `users/${uid}/todos`;
  const notesPath = `users/${uid}/stickyNotes`;

  const unsubEvents = onSnapshot(
    query(collection(db, 'users', uid, 'events'), where('teacherUid', '==', uid), limit(300)),
    (snap) => {
      const list = snap.docs
        .map((d) => docToEvent(d.data() as Record<string, unknown>))
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
      callbacks.onEvents(list);
    },
    (error) => {
      callbacks.onError?.(error);
      handleFirestoreError(error, OperationType.LIST, eventsPath);
    }
  );

  const unsubTodos = onSnapshot(
    query(collection(db, 'users', uid, 'todos'), where('teacherUid', '==', uid), limit(300)),
    (snap) => {
      const list = snap.docs
        .map((d) => docToTodo(d.data() as Record<string, unknown>))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      callbacks.onTodos(list);
    },
    (error) => {
      callbacks.onError?.(error);
      handleFirestoreError(error, OperationType.LIST, todosPath);
    }
  );

  const unsubNotes = onSnapshot(
    query(
      collection(db, 'users', uid, 'stickyNotes'),
      where('teacherUid', '==', uid),
      limit(300)
    ),
    (snap) => {
      const list = snap.docs
        .map((d) => docToStickyNote(d.data() as Record<string, unknown>))
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return b.updatedAt.localeCompare(a.updatedAt);
        });
      callbacks.onStickyNotes(list);
    },
    (error) => {
      callbacks.onError?.(error);
      handleFirestoreError(error, OperationType.LIST, notesPath);
    }
  );

  return () => {
    unsubEvents();
    unsubTodos();
    unsubNotes();
  };
}

/**
 * One-time safe migration so any agenda kegiatan, to-do, or catatan tempel
 * previously created in localStorage on this device is uploaded to Firestore once.
 */
export async function migrateLocalPlannerToCloud(
  uid: string,
  localEvents: CalendarEvent[],
  localTodos: TodoItem[],
  localNotes: StickyNoteRecord[]
): Promise<number> {
  const flagKey = `sahabat_guru_planner_migrated_v1_${uid}`;
  try {
    if (window.localStorage.getItem(flagKey) === '1') return 0;
  } catch {
    return 0;
  }

  const totalItems = localEvents.length + localTodos.length + localNotes.length;
  if (totalItems === 0) {
    try {
      window.localStorage.setItem(flagKey, '1');
    } catch {
      // ignore storage error
    }
    return 0;
  }

  try {
    const [existingEventsSnap, existingTodosSnap, existingNotesSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'events'), where('teacherUid', '==', uid), limit(300))),
      getDocs(query(collection(db, 'users', uid, 'todos'), where('teacherUid', '==', uid), limit(300))),
      getDocs(
        query(collection(db, 'users', uid, 'stickyNotes'), where('teacherUid', '==', uid), limit(300))
      ),
    ]);

    const existingEventIds = new Set(existingEventsSnap.docs.map((d) => d.id));
    const existingTodoIds = new Set(existingTodosSnap.docs.map((d) => d.id));
    const existingNoteIds = new Set(existingNotesSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);
    let count = 0;

    localEvents.slice(0, 100).forEach((ev) => {
      const { id, payload } = buildEventFields(uid, ev);
      if (existingEventIds.has(id)) return;
      batch.set(doc(db, 'users', uid, 'events', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    });

    localTodos.slice(0, 100).forEach((td) => {
      const { id, payload } = buildTodoFields(uid, td);
      if (existingTodoIds.has(id)) return;
      batch.set(doc(db, 'users', uid, 'todos', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    });

    localNotes.slice(0, 100).forEach((note) => {
      const { id, payload } = buildStickyNoteFields(uid, note);
      if (existingNoteIds.has(id)) return;
      batch.set(doc(db, 'users', uid, 'stickyNotes', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    });

    if (count > 0) {
      await batch.commit();
    }
    try {
      window.localStorage.setItem(flagKey, '1');
    } catch {
      // ignore storage error
    }
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}
