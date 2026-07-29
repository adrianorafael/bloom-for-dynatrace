/**
 * Iconografia BLOOM — grid 24, traço 1.8, junções e pontas redondas.
 * Especificação do Anexo A e do próprio design system (o ícone de busca foi
 * extraído literalmente do "Interface kit").
 *
 * Feitos à mão em vez de usar `@dynatrace/strato-icons`: os ícones do Strato
 * seguem a métrica do Strato, não a da marca. Misturar as duas gramáticas em
 * telas do BLOOM quebraria a consistência de traço.
 */

import React from 'react';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean;
}

const Svg = ({
  size = 16,
  color = 'currentColor',
  strokeWidth = 1.8,
  children,
}: IconProps & { children: React.ReactNode }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    {children}
  </svg>
);

/** Do design system, literal. */
export const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M16.2 16.2 21 21" />
  </Svg>
);

export const ChevronIcon = ({ open, ...p }: IconProps & { open?: boolean }) => (
  <svg
    width={p.size ?? 16}
    height={p.size ?? 16}
    viewBox="0 0 24 24"
    fill="none"
    stroke={p.color ?? 'currentColor'}
    strokeWidth={p.strokeWidth ?? 1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{
      flexShrink: 0,
      transform: open ? 'rotate(90deg)' : 'none',
      transition: 'transform 200ms cubic-bezier(.22,1,.36,1)',
    }}
  >
    <path d="M9 5l7 7-7 7" />
  </svg>
);

/* ── Camadas ─────────────────────────────────────────────────────────── */

export const UserExperienceIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="7" y="3" width="10" height="18" rx="2.5" />
    <path d="M11 18h2" />
  </Svg>
);

export const ApplicationsIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
  </Svg>
);

export const DataIcon = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="12" cy="6" rx="7.5" ry="3" />
    <path d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6" />
    <path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" />
  </Svg>
);

export const NetworkIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="5" r="2.4" />
    <circle cx="5" cy="19" r="2.4" />
    <circle cx="19" cy="19" r="2.4" />
    <path d="M12 7.4v4.2M12 11.6 6.4 16.9M12 11.6l5.6 5.3" />
  </Svg>
);

export const InfrastructureIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="6.5" rx="1.8" />
    <rect x="3" y="13.5" width="18" height="6.5" rx="1.8" />
    <path d="M7 7.2h.01M7 16.7h.01" />
  </Svg>
);

/* ── Estado ──────────────────────────────────────────────────────────── */

/** Camadas empilhadas — cabeçalho do Layer View. */
export const LayersIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3 3 7.5l9 4.5 9-4.5L12 3Z" />
    <path d="M3 12.2 12 16.7l9-4.5" />
    <path d="M3 16.7 12 21.2l9-4.5" />
  </Svg>
);

export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.8 21 19.5H3L12 3.8Z" />
    <path d="M12 10v4M12 16.8h.01" />
  </Svg>
);

export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.4 12.3l2.6 2.6 4.6-5.2" />
  </Svg>
);

export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 1.8" />
  </Svg>
);

export const BlindIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12s3.6-6 9-6 9 6 9 6-3.6 6-9 6-9-6-9-6Z" />
    <path d="M4 4l16 16" />
  </Svg>
);

export const TrendUpIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 16.5 9 11l4 4 7.5-7.5" />
    <path d="M15.5 7.5H20.5V12.5" />
  </Svg>
);

export const TrendDownIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 7.5 9 13l4-4 7.5 7.5" />
    <path d="M15.5 16.5H20.5V11.5" />
  </Svg>
);

export type LayerIconName =
  | 'User Experience'
  | 'Applications'
  | 'Data'
  | 'Network'
  | 'Infrastructure';

export const LayerIcon = ({ layer, ...p }: IconProps & { layer: LayerIconName }) => {
  switch (layer) {
    case 'User Experience':
      return <UserExperienceIcon {...p} />;
    case 'Applications':
      return <ApplicationsIcon {...p} />;
    case 'Data':
      return <DataIcon {...p} />;
    case 'Network':
      return <NetworkIcon {...p} />;
    default:
      return <InfrastructureIcon {...p} />;
  }
};
