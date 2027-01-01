import { User } from 'firebase/auth';
import { ClassRoom, TeacherRecord, UserProfile } from '../types';

/**
 * Aturan Identitas & Sumber Nama SahabatGuru:
 * 1. `account`  — Default saat login Google/Email. Foto & email milik akun login.
 *                 Nama sapaan diambil dari displayName akun (bila kosong, dari
 *                 bagian sebelum '@' email login — tidak pernah diam-diam memakai
 *                 nama demo "Pak Irfan").
 * 2. `custom`   — Nama sapaan & nama lengkap milik sendiri (tetap memakai foto
 *                 akun login atau foto unggahan sendiri / inisial bila dihapus).
 * 3. `homeroom` — Mode pratinjau wali kelas dari daftar rombel sekolah. Bila nama
 *                 wali kelas berbeda dari akun login, foto pribadi otomatis
 *                 disembunyikan (diganti inisial wali kelas) agar foto & nama selalu cocok.
 *
 * Seluruh preferensi disimpan terpisah per akun (`uid` Firebase atau `'local'`).
 */
export type NameSourceMode = 'account' | 'custom' | 'homeroom';

export interface UserIdentityPrefs {
  nameSource: NameSourceMode;
  customShortName: string;
  customFullName: string;
  customNip: string;
  assignedClass: string;
  /** undefined = ikuti foto akun login, '' = sembunyikan (pakai inisial), dataUrl = foto unggahan */
  customAvatarUrl?: string;
  homeroomClassId?: string;
}

export interface ResolvedIdentity {
  user: UserProfile;
  accountDisplayName: string;
  accountShortName: string;
  accountEmail: string;
  accountPhotoUrl: string;
  isSignedIn: boolean;
  isHomeroomPreviewMismatch: boolean;
  activeSourceLabel: string;
}

const IDENTITY_STORAGE_PREFIX = 'sahabat_guru_identity_v2:';

export function getIdentityStorageKey(firebaseUser: User | null): string {
  return `${IDENTITY_STORAGE_PREFIX}${firebaseUser?.uid || 'local'}`;
}

export function loadIdentityPrefs(firebaseUser: User | null): UserIdentityPrefs | null {
  try {
    const raw = window.localStorage.getItem(getIdentityStorageKey(firebaseUser));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && typeof parsed.nameSource === 'string') {
      return parsed as UserIdentityPrefs;
    }
  } catch {
    // Abaikan error penyimpanan browser
  }
  return null;
}

export function saveIdentityPrefs(firebaseUser: User | null, prefs: UserIdentityPrefs): void {
  try {
    window.localStorage.setItem(getIdentityStorageKey(firebaseUser), JSON.stringify(prefs));
  } catch {
    // Abaikan error kuota penyimpanan
  }
}

export function clearIdentityPrefs(firebaseUser: User | null): void {
  try {
    window.localStorage.removeItem(getIdentityStorageKey(firebaseUser));
  } catch {
    // Abaikan error penyimpanan browser
  }
}

function formatNameFromEmail(email?: string | null): string {
  if (!email) return '';
  const local = email.split('@')[0] || '';
  const tokens = local
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return tokens
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function toShortName(fullName: string): string {
  const cleaned = fullName
    .split(',')[0]
    .replace(/^(Drs\.|Dra\.|Dr\.|H\.|Hj\.)\s+/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  return parts.slice(0, 2).join(' ');
}

export function suggestGreetingFromTeacher(fullName: string, nip?: string): string {
  const cleaned = fullName
    .split(',')[0]
    .replace(/^(Drs\.|Dra\.|Dr\.|H\.|Hj\.)\s+/gi, '')
    .trim();
  const firstWord = cleaned.split(/\s+/)[0] || fullName.trim();
  if (!firstWord) return '';
  const digits = (nip || '').replace(/\D/g, '');
  if (digits.length >= 15) {
    if (digits[14] === '1') return `Pak ${firstWord}`;
    if (digits[14] === '2') return `Bu ${firstWord}`;
  }
  return firstWord;
}

export function resolveUserIdentity({
  baseUser,
  firebaseUser,
  prefs,
  classes,
  teachers,
}: {
  baseUser: UserProfile;
  firebaseUser: User | null;
  prefs: UserIdentityPrefs | null;
  classes: ClassRoom[];
  teachers: TeacherRecord[];
}): ResolvedIdentity {
  const isSignedIn = Boolean(firebaseUser);
  const emailFormattedName = formatNameFromEmail(firebaseUser?.email);
  const accountDisplayName = isSignedIn
    ? firebaseUser?.displayName?.trim() || emailFormattedName || 'Guru'
    : baseUser.name;
  const accountShortName = isSignedIn
    ? toShortName(firebaseUser?.displayName?.trim() || '') || emailFormattedName || 'Guru'
    : baseUser.shortName;
  const accountEmail = firebaseUser?.email || baseUser.email;
  const accountPhotoUrl = firebaseUser?.photoURL || '';

  const effectiveAvatar =
    prefs && prefs.customAvatarUrl !== undefined
      ? prefs.customAvatarUrl
      : isSignedIn
        ? accountPhotoUrl
        : baseUser.avatarUrl;

  const mode: NameSourceMode = prefs?.nameSource || 'account';

  if (mode === 'custom' && prefs) {
    const customName = prefs.customFullName.trim() || accountDisplayName;
    const customShort = prefs.customShortName.trim() || accountShortName;
    return {
      user: {
        ...baseUser,
        name: customName,
        shortName: customShort,
        email: accountEmail,
        nip: prefs.customNip.trim() || (isSignedIn ? '' : baseUser.nip),
        assignedClass: prefs.assignedClass || (isSignedIn ? undefined : baseUser.assignedClass),
        avatarUrl: effectiveAvatar,
        title: prefs.assignedClass ? `Guru ${prefs.assignedClass}` : baseUser.title,
      },
      accountDisplayName,
      accountShortName,
      accountEmail,
      accountPhotoUrl,
      isSignedIn,
      isHomeroomPreviewMismatch: false,
      activeSourceLabel: 'Nama sapaan sendiri',
    };
  }

  if (mode === 'homeroom' && prefs?.homeroomClassId) {
    const room = classes.find((c) => c.id === prefs.homeroomClassId);
    if (room) {
      const teacherMatch = teachers.find(
        (t) => t.name.trim().toLowerCase() === room.homeroomTeacher.trim().toLowerCase()
      );
      const homeroomName = room.homeroomTeacher.trim();
      const homeroomNip = teacherMatch?.nip || prefs.customNip.trim() || '';
      const homeroomShort =
        prefs.customShortName.trim() || suggestGreetingFromTeacher(homeroomName, homeroomNip);

      const matchesLoggedAccount =
        !isSignedIn ||
        homeroomName.toLowerCase().includes(accountShortName.toLowerCase()) ||
        (Boolean(firebaseUser?.displayName) &&
          homeroomName.toLowerCase().includes(firebaseUser!.displayName!.trim().toLowerCase()));

      // Rule: Jangan pernah menampilkan foto pribadi akun login pada nama guru lain.
      const avatarForHomeroom =
        prefs.customAvatarUrl !== undefined
          ? prefs.customAvatarUrl
          : matchesLoggedAccount
            ? effectiveAvatar
            : '';

      return {
        user: {
          ...baseUser,
          name: homeroomName,
          shortName: homeroomShort,
          email: matchesLoggedAccount ? accountEmail : teacherMatch?.email || accountEmail,
          nip: homeroomNip,
          assignedClass: room.name,
          avatarUrl: avatarForHomeroom,
          title: `Wali ${room.name}`,
        },
        accountDisplayName,
        accountShortName,
        accountEmail,
        accountPhotoUrl,
        isSignedIn,
        isHomeroomPreviewMismatch: isSignedIn && !matchesLoggedAccount,
        activeSourceLabel: `Wali ${room.name}`,
      };
    }
  }

  return {
    user: {
      ...baseUser,
      name: accountDisplayName,
      shortName: accountShortName,
      email: accountEmail,
      nip: prefs?.customNip?.trim() || (isSignedIn ? '' : baseUser.nip),
      assignedClass: prefs?.assignedClass || baseUser.assignedClass,
      avatarUrl: effectiveAvatar,
    },
    accountDisplayName,
    accountShortName,
    accountEmail,
    accountPhotoUrl,
    isSignedIn,
    isHomeroomPreviewMismatch: false,
    activeSourceLabel: isSignedIn ? 'Otomatis dari akun login' : 'Profil bawaan lokal',
  };
}
