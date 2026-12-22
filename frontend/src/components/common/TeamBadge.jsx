const TEAM_CODES = {
  India: 'IND',
  Australia: 'AUS',
  'Mumbai Indians': 'MI',
  'Chennai Super Kings': 'CSK',
  'Royal Challengers Bengaluru': 'RCB',
  'Kolkata Knight Riders': 'KKR',
  England: 'ENG',
  'South Africa': 'SA',
  'New Zealand': 'NZ',
  Pakistan: 'PAK',
};

const TEAM_PALETTES = {
  'Mumbai Indians': { bg: '#004ba0', ring: '#d1ab3e', text: '#ffffff' },
  'Chennai Super Kings': { bg: '#facc15', ring: '#1d4ed8', text: '#0f172a' },
  'Royal Challengers Bengaluru': { bg: '#b91c1c', ring: '#facc15', text: '#ffffff' },
  'Kolkata Knight Riders': { bg: '#3b0764', ring: '#facc15', text: '#fde047' },
  England: { bg: '#1e3a8a', ring: '#ef4444', text: '#ffffff' },
  'South Africa': { bg: '#15803d', ring: '#facc15', text: '#ffffff' },
  'New Zealand': { bg: '#111827', ring: '#94a3b8', text: '#ffffff' },
  Pakistan: { bg: '#065f46', ring: '#a7f3d0', text: '#ffffff' },
};

function IndiaCrest({ className }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="1.5" />
      <path d="M4 11.5h28a15 15 0 0 0-28 0z" fill="#f97316" opacity="0.92" />
      <path d="M4 24.5h28a15 15 0 0 1-28 0z" fill="#16a34a" opacity="0.92" />
      <circle cx="18" cy="18" r="6.5" fill="#1e3a8a" stroke="#ffffff" strokeWidth="1.2" />
      <text
        x="18"
        y="20.2"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="6.5"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
      >
        IND
      </text>
    </svg>
  );
}

function AustraliaCrest({ className }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#14532d" stroke="#facc15" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="12.5" fill="#eab308" />
      <text
        x="18"
        y="20.5"
        textAnchor="middle"
        fill="#052e16"
        fontSize="7.5"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
      >
        AUS
      </text>
    </svg>
  );
}

export function TeamBadge({ teamName, size = 'md' }) {
  const sizeClass =
    size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';

  if (teamName === 'India') {
    return <IndiaCrest className={`${sizeClass} shrink-0 drop-shadow-xs`} />;
  }
  if (teamName === 'Australia') {
    return <AustraliaCrest className={`${sizeClass} shrink-0 drop-shadow-xs`} />;
  }

  const code = getTeamShortCode(teamName);
  const palette = TEAM_PALETTES[teamName] || {
    bg: '#334155',
    ring: '#94a3b8',
    text: '#ffffff',
  };

  return (
    <svg viewBox="0 0 36 36" className={`${sizeClass} shrink-0 drop-shadow-xs`} aria-hidden="true">
      <circle cx="18" cy="18" r="16.5" fill={palette.bg} stroke={palette.ring} strokeWidth="2" />
      <text
        x="18"
        y="20.5"
        textAnchor="middle"
        fill={palette.text}
        fontSize={code.length > 2 ? '8' : '9.5'}
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
      >
        {code}
      </text>
    </svg>
  );
}

export function TeamFlagCard({ teamName }) {
  if (teamName === 'India') {
    return (
      <svg
        viewBox="0 0 90 60"
        className="h-14 w-20 sm:h-16 sm:w-24 rounded-xl shadow-lg ring-1 ring-white/25 overflow-hidden"
        aria-label="India flag"
      >
        <rect width="90" height="20" y="0" fill="#ff9933" />
        <rect width="90" height="20" y="20" fill="#ffffff" />
        <rect width="90" height="20" y="40" fill="#138808" />
        <circle cx="45" cy="30" r="7" fill="none" stroke="#000080" strokeWidth="1.5" />
        <circle cx="45" cy="30" r="1.5" fill="#000080" />
      </svg>
    );
  }

  if (teamName === 'Australia') {
    return (
      <svg
        viewBox="0 0 90 60"
        className="h-14 w-20 sm:h-16 sm:w-24 rounded-xl shadow-lg ring-1 ring-white/25 overflow-hidden"
        aria-label="Australia flag"
      >
        <rect width="90" height="60" fill="#012169" />
        {/* Union Jack canton */}
        <rect width="40" height="28" fill="#012169" />
        <path d="M0 0 L40 28 M40 0 L0 28" stroke="#ffffff" strokeWidth="4.5" />
        <path d="M0 0 L40 28 M40 0 L0 28" stroke="#c8102e" strokeWidth="2" />
        <path d="M20 0 V28 M0 14 H40" stroke="#ffffff" strokeWidth="7" />
        <path d="M20 0 V28 M0 14 H40" stroke="#c8102e" strokeWidth="4" />
        {/* Southern Cross stars */}
        <circle cx="20" cy="43" r="4" fill="#ffffff" />
        <circle cx="67" cy="14" r="2.5" fill="#ffffff" />
        <circle cx="77" cy="25" r="2.3" fill="#ffffff" />
        <circle cx="58" cy="28" r="2.3" fill="#ffffff" />
        <circle cx="67" cy="44" r="2.8" fill="#ffffff" />
        <circle cx="73" cy="35" r="1.6" fill="#ffffff" />
      </svg>
    );
  }

  const code = getTeamShortCode(teamName);
  const palette = TEAM_PALETTES[teamName] || {
    bg: '#1e293b',
    ring: '#64748b',
    text: '#ffffff',
  };

  return (
    <div
      className="flex h-14 w-20 sm:h-16 sm:w-24 items-center justify-center rounded-xl shadow-lg ring-1 ring-white/25 font-black text-lg tracking-wider"
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      {code}
    </div>
  );
}

export function getTeamShortCode(teamName) {
  return TEAM_CODES[teamName] || (teamName || 'TM').slice(0, 3).toUpperCase();
}
