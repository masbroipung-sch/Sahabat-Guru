import { AlertCircle, Eye, EyeOff } from './icons/SolarIconFamily';
import { FormEvent, useEffect, useState } from 'react';
import { signInTeacherWithGoogle } from '../lib/firebase';
import { AppIcon } from './AppIcon';

const WIDE_IMG_SRC = '/assets/aistudio/Friendly_Official_Working_at_Laptop_0d003b19.png';
const SQUARE_IMG_SRC = '/assets/aistudio/Cheerful_Green_Office_Workspace_ab5e1c63.png';

type LayoutMode = 'portrait' | 'split' | 'wide';

interface LayoutState {
  mode: LayoutMode;
  short: boolean;
}

function detectLayout(): LayoutState {
  if (typeof window === 'undefined') {
    return { mode: 'wide', short: false };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ratio = h > 0 ? w / h : 1.78;
  if (w <= h) {
    return { mode: 'portrait', short: false };
  }
  if (ratio >= 1.65) {
    return { mode: 'wide', short: h <= 540 };
  }
  return { mode: 'split', short: h <= 540 };
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#2B9FD9"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function LoginView() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [layout, setLayout] = useState<LayoutState>(() => detectLayout());

  useEffect(() => {
    const sync = () => setLayout(detectLayout());
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setNotice('Silakan isi alamat email dan kata sandi terlebih dahulu.');
      return;
    }
    setNotice(
      'Login email dan kata sandi belum diaktifkan pada proyek Firebase ini. Silakan klik tombol Masuk dengan Google di bawah untuk masuk secara aman.'
    );
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await signInTeacherWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setNotice('Jendela login Google ditutup sebelum selesai.');
      } else if (msg.includes('unauthorized-domain')) {
        setNotice(
          'Domain ini belum terdaftar di Authorized Domains Firebase Authentication. Tambahkan domain di Firebase Console.'
        );
      } else {
        setNotice('Login Google belum berhasil. Silakan coba lagi.');
      }
    } finally {
      setBusy(false);
    }
  };

  const isPortrait = layout.mode === 'portrait';
  const isSplit = layout.mode === 'split';
  const isWide = layout.mode === 'wide';
  const isShort = layout.short;

  const formContent = (
    <div
      className={
        isSplit
          ? 'flex h-full w-full max-w-[400px] flex-col justify-between overflow-y-auto px-7 py-6 xl:px-9 xl:py-8'
          : isWide && isShort
            ? 'flex h-full w-full flex-col justify-between overflow-y-auto rounded-[20px] bg-white px-4 py-3 shadow-[0_18px_40px_-14px_rgba(10,38,24,0.34)]'
            : isWide
              ? 'flex h-full max-h-[650px] w-full max-w-[460px] flex-col justify-between overflow-y-auto rounded-[26px] bg-white px-7 py-5 shadow-[0_22px_56px_-18px_rgba(10,38,24,0.34)] xl:px-9 xl:py-8'
              : 'flex w-full max-w-[460px] flex-col justify-between overflow-y-auto rounded-[24px] bg-white px-6 py-6 shadow-[0_22px_56px_-18px_rgba(10,38,24,0.34)] sm:px-7'
      }
    >
      {/* Brand Header */}
      <div className="flex shrink-0 items-center justify-center gap-2">
        <AppIcon size="sm" />
        <span
          className={
            isWide && isShort
              ? 'text-[15.5px] font-extrabold tracking-[-0.025em] text-[#17241D]'
              : 'text-[18px] font-extrabold tracking-[-0.025em] text-[#17241D] xl:text-[20px]'
          }
        >
          Sahabat Guru
        </span>
      </div>

      {/* Heading & Form */}
      <div className={isWide && isShort ? 'my-1.5' : 'my-4 xl:my-4'}>
        <h1
          className={
            isWide && isShort
              ? 'text-center text-[15.5px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#17241D]'
              : 'whitespace-pre-line text-center text-[21px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#17241D] xl:text-[24px]'
          }
        >
          {isWide && isShort
            ? mode === 'login'
              ? 'Masuk Akun Guru'
              : 'Daftar Akun Baru'
            : mode === 'login'
              ? 'Masuk ke\nAkun Guru'
              : 'Daftar\nAkun Baru'}
        </h1>

        <form
          onSubmit={handleFormSubmit}
          className={isWide && isShort ? 'mt-2 space-y-1.5' : 'mt-4 space-y-2.5 xl:mt-6 xl:space-y-3'}
        >
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (notice) setNotice(null);
            }}
            placeholder="Alamat email"
            autoComplete="email"
            className={
              isWide && isShort
                ? 'h-8 w-full rounded-full border border-[#D9E2DC] bg-white px-3.5 text-[12px] text-[#17241D] placeholder:text-[#7B8D82] outline-none transition-colors focus:border-[#5BB934] focus:ring-2 focus:ring-[#8CD949]/25'
                : 'h-10 w-full rounded-full border border-[#D9E2DC] bg-white px-4 text-[13.5px] text-[#17241D] placeholder:text-[#7B8D82] outline-none transition-colors focus:border-[#5BB934] focus:ring-4 focus:ring-[#8CD949]/25 xl:h-12 xl:px-5 xl:text-[14px]'
            }
          />

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (notice) setNotice(null);
              }}
              placeholder="Kata sandi"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className={
                isWide && isShort
                  ? 'h-8 w-full rounded-full border border-[#D9E2DC] bg-white pl-3.5 pr-9 text-[12px] text-[#17241D] placeholder:text-[#7B8D82] outline-none transition-colors focus:border-[#5BB934] focus:ring-2 focus:ring-[#8CD949]/25'
                  : 'h-10 w-full rounded-full border border-[#D9E2DC] bg-white pl-4 pr-11 text-[13.5px] text-[#17241D] placeholder:text-[#7B8D82] outline-none transition-colors focus:border-[#5BB934] focus:ring-4 focus:ring-[#8CD949]/25 xl:h-12 xl:pl-5 xl:pr-12 xl:text-[14px]'
              }
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#66786D] transition-colors hover:bg-slate-100 hover:text-[#17241D]"
            >
              {showPassword ? (
                <EyeOff className={isWide && isShort ? 'h-3.5 w-3.5' : 'h-[17px] w-[17px]'} strokeWidth={1.85} />
              ) : (
                <Eye className={isWide && isShort ? 'h-3.5 w-3.5' : 'h-[17px] w-[17px]'} strokeWidth={1.85} />
              )}
            </button>
          </div>

          {notice && (
            <div className="flex items-start gap-2 rounded-[10px] border border-emerald-700/15 bg-[#EFFAE4] px-2.5 py-1.5 text-[11px] leading-snug text-[#1F4A2B]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#489A22]" strokeWidth={1.9} />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            className={
              isWide && isShort
                ? 'h-8 w-full rounded-full bg-[#8CD949] text-[12.5px] font-bold text-[#142618] transition-all hover:bg-[#7ECD3B] active:scale-[0.99]'
                : 'h-10 w-full rounded-full bg-[#8CD949] text-[14px] font-bold text-[#142618] shadow-[0_10px_22px_-12px_rgba(74,158,34,0.75)] transition-all hover:bg-[#7ECD3B] active:scale-[0.99] xl:h-12 xl:text-[14.5px]'
            }
          >
            {mode === 'login' ? 'Masuk' : 'Buat akun'}
          </button>
        </form>

        {/* Google Sign-In */}
        <div className={isWide && isShort ? 'mt-2 text-center' : 'mt-3.5 text-center xl:mt-5'}>
          {!(isWide && isShort) && (
            <p className="text-[11.5px] font-semibold text-[#5A6E63]">
              atau {mode === 'login' ? 'masuk' : 'daftar'} dengan
            </p>
          )}

          <div className={isWide && isShort ? 'flex flex-col gap-1' : 'mt-2.5 flex flex-col gap-1.5 xl:mt-3 xl:gap-2'}>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleLogin()}
              className={
                isWide && isShort
                  ? 'flex h-8 w-full items-center justify-center gap-2 rounded-full border border-[#D4E6C4] bg-[#F2FBE9] px-3 text-[12px] font-bold text-[#1A3320] transition-colors hover:bg-[#E5F6D5] disabled:opacity-60'
                  : 'flex h-10 w-full items-center justify-center gap-2.5 rounded-full border border-[#D4E6C4] bg-[#F2FBE9] px-4 text-[13px] font-bold text-[#1A3320] transition-colors hover:bg-[#E5F6D5] disabled:opacity-60 xl:h-11 xl:text-[13.5px]'
              }
            >
              <GoogleMark />
              <span>{busy ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer Links */}
      <div
        className={
          isWide && isShort
            ? 'shrink-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 text-center text-[10.5px] text-[#5A6E63]'
            : 'shrink-0 space-y-1 border-t border-slate-100 pt-3 text-center text-[11.5px] text-[#5A6E63] xl:space-y-1.5 xl:pt-4 xl:text-[12px]'
        }
      >
        <p>
          {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === 'login' ? 'register' : 'login'));
              setNotice(null);
            }}
            className="font-bold text-[#44981F] hover:underline"
          >
            {mode === 'login' ? 'Daftar' : 'Masuk'}
          </button>
        </p>
      </div>
    </div>
  );

  return (
    <div
      className={
        isPortrait
          ? 'flex min-h-dvh w-full items-center justify-center overflow-x-clip sm:p-5'
          : isShort
            ? 'flex h-dvh w-full items-center justify-center overflow-hidden p-2'
            : 'flex h-dvh w-full items-center justify-center overflow-hidden px-4 py-3.5'
      }
      style={{
        background:
          'radial-gradient(circle at 18% 20%, #E2FAD0 0%, #D4F6A0 52%, #C4EE9A 100%)',
      }}
    >
      {/* MODE 1: Portrait (Phone & Tablet upright) — centered 1:1 image stacked seamlessly over floor */}
      {isPortrait && (
        <div className="relative mx-auto flex min-h-dvh w-full flex-col overflow-hidden bg-[linear-gradient(90deg,#3F764E_0%,#317847_25%,#317B4A_50%,#2E7948_75%,#37764A_100%)] sm:min-h-0 sm:max-w-[480px] sm:rounded-[28px] sm:shadow-[0_28px_64px_-22px_rgba(18,58,38,0.28)] sm:ring-1 sm:ring-[#1E4F33]/10">
          <img
            src={SQUARE_IMG_SRC}
            alt="Ilustrasi guru ASN bekerja dengan laptop"
            draggable={false}
            className="block aspect-square w-full shrink-0 select-none object-cover object-center"
          />
          <div className="relative z-10 -mt-px flex flex-1 items-start justify-center bg-[linear-gradient(90deg,#3F764E_0%,#317847_25%,#317B4A_50%,#2E7948_75%,#37764A_100%)] px-4 pb-6 pt-3 sm:px-6 sm:pb-6 sm:pt-4">
            {formContent}
          </div>
        </div>
      )}

      {/* MODE 2: Square-ish Landscape (iPad 1024x768, 1180x820, 960x600, 1280x800) — clean 56/44 split */}
      {isSplit && (
        <div className="relative mx-auto flex h-full w-full max-w-[1480px] flex-row overflow-hidden rounded-[28px] bg-white shadow-[0_32px_72px_-24px_rgba(18,58,38,0.28)] ring-1 ring-[#1E4F33]/10">
          <div className="relative flex h-full w-[56%] shrink-0 items-center justify-center overflow-hidden bg-[#9BE383]">
            <img
              src={SQUARE_IMG_SRC}
              alt="Ilustrasi guru ASN bekerja dengan laptop"
              draggable={false}
              className="h-full w-full select-none object-cover object-center"
            />
          </div>
          <div className="flex h-full w-[44%] flex-1 items-center justify-center bg-white">
            {formContent}
          </div>
        </div>
      )}

      {/* MODE 3: Wide Landscape (Rotated phones, laptops, desktops) — full-bleed 1870x841 image */}
      {isWide && (
        <div
          className={
            isShort
              ? 'relative mx-auto flex h-full w-full flex-row items-center justify-end overflow-hidden rounded-[22px] bg-[#9BE383] shadow-[0_24px_56px_-18px_rgba(18,58,38,0.28)] ring-1 ring-[#1E4F33]/10'
              : 'relative mx-auto flex h-full w-full max-w-[1480px] flex-row items-center justify-end overflow-hidden rounded-[28px] bg-[#9BE383] shadow-[0_32px_72px_-24px_rgba(18,58,38,0.28)] ring-1 ring-[#1E4F33]/10'
          }
        >
          <img
            src={WIDE_IMG_SRC}
            alt="Ilustrasi guru ASN bekerja dengan laptop"
            draggable={false}
            className={
              isShort
                ? 'absolute inset-0 block h-full w-full select-none object-cover object-[28%_50%]'
                : 'absolute inset-0 block h-full w-full select-none object-cover object-[31%_50%]'
            }
          />
          <div
            className={
              isShort
                ? 'relative z-10 mr-[2.5%] flex h-[92%] w-[44%] max-w-[360px] flex-none items-center justify-center'
                : 'relative z-10 mr-[4%] flex h-[90%] w-[41%] max-w-[460px] flex-none items-center justify-center'
            }
          >
            {formContent}
          </div>
        </div>
      )}
    </div>
  );
}
