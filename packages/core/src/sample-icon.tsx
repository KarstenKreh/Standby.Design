import type { CSSProperties } from 'react';
import { SAMPLE_ICONS, type SampleIconName } from './sample-icons';

export interface SampleIconProps {
  setId: string;
  name: SampleIconName;
  size: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
}

export function SampleIcon({ setId, name, size, color, className, style, onClick }: SampleIconProps) {
  const set = SAMPLE_ICONS[setId] ?? SAMPLE_ICONS.lucide;
  const def = set.icons[name];
  const stroked = def.type === 'stroke';
  return (
    <svg
      aria-hidden="true"
      viewBox={set.viewBox}
      width={size}
      height={size}
      fill={stroked ? 'none' : 'currentColor'}
      stroke={stroked ? 'currentColor' : 'none'}
      strokeWidth={stroked ? (def.strokeWidth ?? 2) : 0}
      strokeDasharray={def.strokeDasharray}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flexShrink: 0, color, ...style }}
      onClick={onClick}
    >
      {[def.d].flat().map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
