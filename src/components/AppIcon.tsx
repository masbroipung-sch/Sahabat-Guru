interface AppIconProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<AppIconProps['size']>, string> = {
  xs: 'h-7 w-7',
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
};

/**
 * Layered open-book and chat-bubble geometric mark matching the user's attached emblem,
 * with crisp edge separation for both light and dark surfaces.
 */
export function AppIcon({ size = 'md', className = '' }: AppIconProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-[0_2px_4px_rgba(15,42,68,0.16)] dark:drop-shadow-none"
      >
        {/* Back speech-bubble page */}
        <path
          d="M21 74H51L65 86V74H79V34H21V74Z"
          className="fill-white stroke-[#1E3A5F]/28 dark:fill-white dark:stroke-transparent"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Middle azure angled page */}
        <path
          d="M21 74L65 65V21L21 30V74Z"
          fill="#2698D6"
        />

        {/* Front cyan angled page */}
        <path
          d="M21 74L51 56V10L21 29V74Z"
          fill="#4FD5F4"
        />
      </svg>
    </span>
  );
}

/**
 * Custom styled brand wordmark pairing Outfit display typography with cohesive blue-cyan gradient emphasis.
 */
export function BrandWordmark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`font-brand inline-flex items-baseline gap-1 whitespace-nowrap text-[17px] leading-none tracking-[-0.03em] ${className}`}
    >
      <span className="font-bold text-[#1B2B31] dark:text-[#EAF2F4]">Sahabat</span>
      <span className="bg-gradient-to-r from-[#16589C] via-[#2698D6] to-[#34BFE0] bg-clip-text font-extrabold text-transparent dark:from-[#4FD5F4] dark:via-[#64DDF7] dark:to-[#B8F0FC]">
        Guru
      </span>
    </span>
  );
}
