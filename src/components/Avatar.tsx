import { useEffect, useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-7 w-7 text-[13px]',
  md: 'h-9 w-9 text-[14px]',
  lg: 'h-11 w-11 text-[15px]',
  xl: 'h-16 w-16 text-[18px]',
};

function getInitials(name: string): string {
  const cleaned = name
    .replace(/(Drs\.|Dra\.|S\.Pd\.|M\.Pd\.|S\.Kom\.|,)/g, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`flex shrink-0 items-center justify-center rounded-full bg-[#0B5E68]/14 font-semibold text-[#0B5E68] ring-1 ring-inset ring-[#0B5E68]/25 dark:bg-[#25A4B2]/20 dark:text-[#67D4DF] dark:ring-[#25A4B2]/35 ${SIZE_CLASSES[size]} ${className}`}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full object-cover object-top ring-1 ring-white/80 dark:ring-white/20 ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}
