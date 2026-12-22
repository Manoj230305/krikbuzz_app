const AVATAR_PALETTES = [
  { bg: '#1d4ed8', accent: '#60a5fa', ring: 'ring-blue-400' },
  { bg: '#0f766e', accent: '#2dd4bf', ring: 'ring-emerald-400' },
  { bg: '#b45309', accent: '#fbbf24', ring: 'ring-amber-400' },
  { bg: '#be123c', accent: '#fb7185', ring: 'ring-rose-400' },
  { bg: '#0369a1', accent: '#38bdf8', ring: 'ring-sky-400' },
  { bg: '#15803d', accent: '#4ade80', ring: 'ring-green-400' },
];

function hashName(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function PlayerAvatar({
  name = 'Player',
  size = 'md',
  ringColor = null,
  variant = 'player',
}) {
  const palette = AVATAR_PALETTES[hashName(name) % AVATAR_PALETTES.length];
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'KB';

  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[9px]'
      : size === 'sm'
        ? 'h-8 w-8 text-[11px]'
        : size === 'lg'
          ? 'h-14 w-14 text-base'
          : size === 'xl'
            ? 'h-20 w-20 text-xl'
            : 'h-10 w-10 text-xs';

  const ringClass = ringColor || palette.ring;

  return (
    <div
      className={`relative inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-full overflow-hidden ring-2 ${ringClass} shadow-sm select-none`}
      style={{
        background: `linear-gradient(145deg, ${palette.bg}, #141328)`,
      }}
      title={name}
    >
      {/* Subtle stylized cricketer/fan silhouette behind crisp initials */}
      <svg
        viewBox="0 0 40 40"
        className="absolute inset-0 h-full w-full opacity-25"
        aria-hidden="true"
      >
        <circle cx="20" cy="14" r="6.5" fill={palette.accent} />
        <path d="M8 37c0-6.6 5.4-11 12-11s12 4.4 12 11" fill={palette.accent} />
      </svg>
      <span className="relative z-10 font-extrabold tracking-tight text-white drop-shadow-xs">
        {variant === 'user' ? initials : initials}
      </span>
    </div>
  );
}
