import React from 'react';

interface CasaLogoProps {
  color?: string;
  className?: string;
}

export function buildCasaLogoSvgString(accentColor = '#16A34A'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect x="8" y="8" width="112" height="112" rx="28" fill="${accentColor}" stroke="#0e2113" stroke-width="5.5" />
  <path d="M36 60 V93 C36 96.5 38.5 99 42 99 H86 C89.5 99 92 96.5 92 93 V60 L64 36 Z" fill="#fdf4ea" stroke="#0e2113" stroke-width="5.5" stroke-linejoin="round" />
  <path d="M27 61 L64 29 L78 41 V32 C78 30.2 79.4 29 81.2 29 H89.8 C91.6 29 93 30.2 93 32 V53.8 L101 61 C103.4 63.1 103.5 66.8 101.2 69 C99 71.1 95.6 71 93.3 69 L64 43.2 L34.7 69 C32.4 71 29 71.1 26.8 69 C24.5 66.8 24.6 63.1 27 61 Z" fill="#fdf4ea" stroke="#0e2113" stroke-width="5.5" stroke-linejoin="round" />
  <path d="M36 63.5 H61 V77.5 H49.5 V87.5 H36" fill="#fdf4ea" stroke="#0e2113" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M44 99 V91.5 M54 99 V91.5 M64 99 V91.5 M74 99 V91.5 M84 99 V91.5" stroke="#0e2113" stroke-width="4.8" stroke-linecap="round" />
  <path d="M68.5 76.5 L75 82.5 L86.5 70.5" stroke="${accentColor}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;
}

export const CasaLogo: React.FC<CasaLogoProps> = ({
  color = '#16A34A',
  className = 'h-10 w-10',
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      aria-label="Logo CASA.OS"
    >
      {/* Rounded Squircle Background (adapts to accent color) */}
      <rect
        x="8"
        y="8"
        width="112"
        height="112"
        rx="28"
        fill={color}
        stroke="#0e2113"
        strokeWidth="5.5"
      />

      {/* House Main Body */}
      <path
        d="M36 60 V93 C36 96.5 38.5 99 42 99 H86 C89.5 99 92 96.5 92 93 V60 L64 36 Z"
        fill="#fdf4ea"
        stroke="#0e2113"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />

      {/* Pitched Roof with Integrated Chimney */}
      <path
        d="M27 61 L64 29 L78 41 V32 C78 30.2 79.4 29 81.2 29 H89.8 C91.6 29 93 30.2 93 32 V53.8 L101 61 C103.4 63.1 103.5 66.8 101.2 69 C99 71.1 95.6 71 93.3 69 L64 43.2 L34.7 69 C32.4 71 29 71.1 26.8 69 C24.5 66.8 24.6 63.1 27 61 Z"
        fill="#fdf4ea"
        stroke="#0e2113"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />

      {/* Left Interior L-Shape Plan Cutout */}
      <path
        d="M36 63.5 H61 V77.5 H49.5 V87.5 H36"
        fill="#fdf4ea"
        stroke="#0e2113"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bottom Ruler / Ledger Ticks */}
      <path
        d="M44 99 V91.5 M54 99 V91.5 M64 99 V91.5 M74 99 V91.5 M84 99 V91.5"
        stroke="#0e2113"
        strokeWidth="4.8"
        strokeLinecap="round"
      />

      {/* Adaptive Accent Checkmark */}
      <path
        d="M68.5 76.5 L75 82.5 L86.5 70.5"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
