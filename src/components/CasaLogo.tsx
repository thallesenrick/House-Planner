import React from 'react';

interface CasaLogoProps {
  color?: string;
  className?: string;
}

interface LogoTones {
  bg: string;
  stroke: string;
  dot: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [22, 163, 74];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) {
    r = c;
    g = x;
  } else if (hn < 120) {
    r = x;
    g = c;
  } else if (hn < 180) {
    g = c;
    b = x;
  } else if (hn < 240) {
    g = x;
    b = c;
  } else if (hn < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round((v + m) * 255)))
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Derives the 3 harmonic tones of the brand mark from any user accent color:
 * - bg: deep rich dark version of the accent (e.g. deep forest green #034525)
 * - stroke: vivid luminous tint shifted slightly warmer/brighter (e.g. bright lime #B6F338 for greens)
 * - dot: crisp primary accent core inside the right roof terminal
 */
function deriveLogoTones(accentColor = '#16A34A'): LogoTones {
  const [r, g, b] = hexToRgb(accentColor);
  const [h, s, l] = rgbToHsl(r, g, b);

  // Neutral / low-saturation accent (e.g. slate/graphite)
  if (s < 12) {
    return {
      bg: hslToHex(h, Math.max(s, 8), 14),
      stroke: hslToHex(h, Math.max(s, 10), 82),
      dot: accentColor,
    };
  }

  const isGreenFamily = h >= 100 && h <= 170;
  const bgHue = isGreenFamily ? Math.min(156, h + 12) : h;
  const bg = hslToHex(bgHue, Math.min(92, Math.max(58, s)), 14.5);

  // For green accents, shift cleanly toward the signature luminous lime-chartreuse (#B5F236)
  const strokeHue = isGreenFamily ? 84 : (h - 20 + 360) % 360;
  const strokeSat = Math.min(94, Math.max(76, s + 14));
  const strokeLight = isGreenFamily ? 58 : 72;
  const stroke = hslToHex(strokeHue, strokeSat, strokeLight);

  // Keep dot crisp and clearly distinct from both bg and stroke
  const dot = hslToHex(h, Math.min(95, Math.max(68, s)), Math.min(48, Math.max(34, l)));

  return { bg, stroke, dot };
}

export function buildCasaLogoSvgString(accentColor = '#16A34A'): string {
  const { bg, stroke, dot } = deriveLogoTones(accentColor);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect x="8" y="8" width="112" height="112" rx="28" fill="${bg}" />
  <path d="M82 91 H49 C44 91 41 88 41 83 V56 C41 53 42.3 50.2 44.5 48.2 L59.6 34.4 C62.1 32.1 65.9 32.1 68.4 34.4 L83.5 48.2 C85.7 50.2 87 53 87 56 V63" stroke="${stroke}" stroke-width="16.5" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="87" cy="63" r="5.6" fill="${dot}" />
</svg>`;
}

export const CasaLogo: React.FC<CasaLogoProps> = ({
  color = '#16A34A',
  className = 'h-10 w-10',
}) => {
  const { bg, stroke, dot } = deriveLogoTones(color);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      aria-label="Logo MORA"
    >
      {/* Rounded Squircle Deep Brand Container */}
      <rect x="8" y="8" width="112" height="112" rx="28" fill={bg} />

      {/* Continuous Rounded House + C Ribbon */}
      <path
        d="M82 91 H49 C44 91 41 88 41 83 V56 C41 53 42.3 50.2 44.5 48.2 L59.6 34.4 C62.1 32.1 65.9 32.1 68.4 34.4 L83.5 48.2 C85.7 50.2 87 53 87 56 V63"
        stroke={stroke}
        strokeWidth="16.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Primary Accent Terminal Dot */}
      <circle cx="87" cy="63" r="5.6" fill={dot} />
    </svg>
  );
};
