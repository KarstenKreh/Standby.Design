import type { ReactNode } from 'react';

export type ToolKey = 'color' | 'motion' | 'role' | 'shape' | 'space' | 'symbol' | 'type' | 'system';
export type PartKey = Exclude<ToolKey, 'system'>;

const ICONS: Record<ToolKey | 'home', ReactNode> = {
  home: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
  color: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 3.5v17M15 3.5v17" />
    </>
  ),
  motion: (
    <>
      <circle cx="16" cy="8" r="5" />
      <circle cx="7.5" cy="10.5" r="1.75" />
      <circle cx="4" cy="16" r="1" />
      <path d="M3 21h18" />
    </>
  ),
  role: (
    <>
      <rect x="3" y="3" width="18" height="8" rx="4" />
      <circle cx="7" cy="7" r="1" />
      <rect x="3" y="13" width="18" height="8" rx="4" />
      <circle cx="17" cy="17" r="1" />
    </>
  ),
  shape: (
    <>
      <path d="M3 21v-9a9 9 0 0 1 9-9h9v18Z" />
      <path d="M9 21v-8a4 4 0 0 1 4-4h8" />
    </>
  ),
  space: (
    <>
      <rect x="3" y="3" width="5" height="5" />
      <rect x="12" y="3" width="9" height="5" />
      <rect x="3" y="12" width="5" height="9" />
      <rect x="12" y="12" width="9" height="9" />
    </>
  ),
  symbol: (
    <>
      <path d="M12 12V7.5A4.5 4.5 0 1 0 7.5 12Z" />
      <path d="M12 12h4.5A4.5 4.5 0 1 0 12 7.5Z" />
      <path d="M12 12v4.5A4.5 4.5 0 1 0 16.5 12Z" />
      <path d="M12 12H7.5A4.5 4.5 0 1 0 12 16.5Z" />
    </>
  ),
  type: (
    <>
      <path d="M2.5 20 5.5 12l3 8M3.6 17.5h3.8" />
      <path d="M10.5 20 16 4l5.5 16M12.4 14.5h7.2" />
    </>
  ),
  system: (
    <>
      <circle cx="7" cy="7" r="4" />
      <path d="M13 11 17 3l4 8Z" />
      <path d="M3 21v-4a4 4 0 0 1 4-4h4v8Z" />
      <rect x="13" y="13" width="8" height="8" />
    </>
  ),
};

const FIGURES: Record<PartKey, ReactNode> = {
  color: (
    <>
      <clipPath id="color-disc">
      <circle cx="80" cy="80" r="60" />
      </clipPath>
      <g clipPath="url(#color-disc)">
      <rect x="20" y="20" width="20" height="120" fillOpacity="0.22" />
      <rect x="40" y="20" width="20" height="120" fillOpacity="0.38" />
      <rect x="60" y="20" width="20" height="120" fillOpacity="0.54" />
      <rect x="80" y="20" width="20" height="120" fillOpacity="0.7" />
      <rect x="100" y="20" width="20" height="120" fillOpacity="0.85" />
      <rect x="120" y="20" width="20" height="120" fillOpacity="1" />
      </g>
    </>
  ),
  motion: (
    <>
      <circle cx="28" cy="122" r="8" fillOpacity="0.2" />
      <circle cx="34" cy="96" r="10" fillOpacity="0.32" />
      <circle cx="50" cy="70" r="12" fillOpacity="0.46" />
      <circle cx="76" cy="52" r="15" fillOpacity="0.64" />
      <circle cx="112" cy="48" r="28" fillOpacity="1" />
      <rect x="20" y="136" width="120" height="4" fillOpacity=".4" />
    </>
  ),
  role: (
    <>
      <rect x="20" y="22" width="120" height="52" rx="26" fillOpacity=".3" />
      <circle cx="46" cy="48" r="18" fillOpacity=".8" />
      <rect x="20" y="86" width="120" height="52" rx="26" />
      <circle className="fill-tool-surface" cx="114" cy="112" r="18" />
    </>
  ),
  shape: (
    <>
      <path d="M20 140V80A60 60 0 0 1 80 20H140V140Z" fillOpacity=".3" />
      <path d="M44 140V80A36 36 0 0 1 80 44H140V140Z" fillOpacity=".6" />
      <path d="M68 140V80A12 12 0 0 1 80 68H140V140Z" />
    </>
  ),
  space: (
    <>
      <rect x="20" y="20" width="12" height="12" fillOpacity="0.35" />
      <rect x="40" y="20" width="28" height="12" fillOpacity="0.5" />
      <rect x="84" y="20" width="56" height="12" fillOpacity="0.65" />
      <rect x="20" y="40" width="12" height="28" fillOpacity="0.5" />
      <rect x="40" y="40" width="28" height="28" fillOpacity="0.65" />
      <rect x="84" y="40" width="56" height="28" fillOpacity="0.8" />
      <rect x="20" y="84" width="12" height="56" fillOpacity="0.65" />
      <rect x="40" y="84" width="28" height="56" fillOpacity="0.8" />
      <rect x="84" y="84" width="56" height="56" fillOpacity="1" />
    </>
  ),
  symbol: (
    <>
      <path d="M80 80V50A30 30 0 1 0 50 80Z" />
      <path d="M80 80H110A30 30 0 1 0 80 50Z" fillOpacity=".6" />
      <path d="M80 80V110A30 30 0 1 0 110 80Z" />
      <path d="M80 80H50A30 30 0 1 0 80 110Z" fillOpacity=".6" />
    </>
  ),
  type: (
    <>
      <path d="M20 130 L28.64 91.6 H35.36 L44 130 H37.28 L32 110.03 L26.72 130Z" fillOpacity="0.4" />
      <path d="M46 130 L59.32 70.8 H69.68 L83 130 H72.64 L64.5 99.22 L56.36 130Z" fillOpacity="0.68" />
      <path d="M85 130 L104.8 42 H120.2 L140 130 H124.6 L112.5 84.24 L100.4 130Z" fillOpacity="1" />
    </>
  ),
};

const SYSTEM_FIGURE: [PartKey, ReactNode][] = [
  ['color', <circle cx="49" cy="49" r="29" />],
  ['type', <path d="M82 78 102.9 20h16.2L140 78h-16L111 48 98 78Z" />],
  ['shape', <path d="M20 140v-29a29 29 0 0 1 29-29h29v58Z" />],
  ['space', <rect x="82" y="82" width="27" height="27" />],
  ['symbol', <path d="M126.5 95.5v-6.75a6.75 6.75 0 1 0-6.75 6.75h13.5a6.75 6.75 0 1 0-6.75-6.75v13.5a6.75 6.75 0 1 0 6.75-6.75h-13.5a6.75 6.75 0 1 0 6.75 6.75Z" />],
  ['role', <rect x="82" y="118" width="27" height="17" rx="8.5" />],
  ['motion', <circle cx="126.5" cy="126.5" r="13.5" />],
];

export function ToolIcon({ tool, className }: { tool: ToolKey | 'home'; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {ICONS[tool]}
    </svg>
  );
}

export function ToolFigure({ tool, className }: { tool: ToolKey; className?: string }) {
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true" data-tool={tool} className={`fill-tool-figure ${className ?? ''}`}>
      {tool === 'system'
        ? SYSTEM_FIGURE.map(([part, shape]) => <g key={part} data-tool={part} className="fill-tool-figure">{shape}</g>)
        : FIGURES[tool]}
    </svg>
  );
}
