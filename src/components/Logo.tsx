export function Logo({
  size = 40,
  withText = false,
  subtitle,
}: {
  size?: number;
  withText?: boolean;
  subtitle?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width={size}
        height={size}
        viewBox="0 0 512 512"
        role="img"
        aria-label="UstaCep logosu"
        className="shrink-0 drop-shadow-sm"
      >
        <defs>
          <linearGradient id="uc-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6366f1" />
            <stop offset="0.55" stopColor="#4f46e5" />
            <stop offset="1" stopColor="#0ea5e9" />
          </linearGradient>
          <radialGradient id="uc-glow" cx="0.25" cy="0.18" r="0.75">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="512" height="512" rx="116" fill="url(#uc-bg)" />
        <rect width="512" height="512" rx="116" fill="url(#uc-glow)" />
        <g transform="rotate(-38 256 256)">
          <path
            d="M203 86h106a20 20 0 0 1 20 20v54a73 73 0 0 1-61 72v160a25 25 0 0 1-50 0V232a73 73 0 0 1-61-72v-54a20 20 0 0 1 20-20h56v60a20 20 0 0 0 40 0V86z"
            fill="#ffffff"
          />
          <rect x="223" y="258" width="66" height="16" rx="8" fill="#4f46e5" opacity="0.9" />
        </g>
      </svg>
      {withText && (
        <span className="flex flex-col leading-none">
          <span className="text-[17px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            Usta<span className="text-brand-600 dark:text-brand-400">Cep</span>
          </span>
          {subtitle && (
            <span className="mt-1 max-w-[150px] truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
