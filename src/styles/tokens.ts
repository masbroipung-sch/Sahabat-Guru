/**
 * SAHABAT GURU Design System — Typed Token Reference
 * Mirror of CSS custom properties declared in /src/index.css.
 */

export const DS_ICON = {
  size: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
  },
  stroke: {
    regular: 1.65,
    medium: 1.65,
    strong: 1.85,
  },
} as const;

export const DS_BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

export const DS_PRIORITY_META: Record<
  'tinggi' | 'sedang' | 'rendah',
  { label: string; dotColor: string; textColor: string }
> = {
  tinggi: {
    label: 'Tinggi',
    dotColor: '#E11D48',
    textColor: 'text-rose-600 dark:text-rose-400',
  },
  sedang: {
    label: 'Sedang',
    dotColor: '#4F46E5',
    textColor: 'text-indigo-600 dark:text-indigo-400',
  },
  rendah: {
    label: 'Rendah',
    dotColor: '#059669',
    textColor: 'text-emerald-600 dark:text-emerald-400',
  },
};
