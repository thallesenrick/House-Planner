export type GradientPresetId = 'sunset' | 'lagoon' | 'aurora';

export interface GradientPreset {
  id: GradientPresetId;
  name: string;
  description: string;
  start: string;
  end: string;
  color: string;
  ink: string;
}

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: 'sunset',
    name: 'Solar',
    description: 'Vermelho para amarelo',
    start: '#FF3B30',
    end: '#FFCC00',
    color: '#FF5E2B',
    ink: '#ffffff',
  },
  {
    id: 'lagoon',
    name: 'Oceano',
    description: 'Teal para azul',
    start: '#00C7BE',
    end: '#007AFF',
    color: '#0091DC',
    ink: '#ffffff',
  },
  {
    id: 'aurora',
    name: 'Aurora',
    description: 'Violeta para lilás',
    start: '#6D28D9',
    end: '#D8B4FE',
    color: '#8B5CF6',
    ink: '#ffffff',
  },
] as const;

export const BRAND_APPEARANCE = GRADIENT_PRESETS[1]; // Default: Teal -> Azul

export function getGradientPreset(id?: string): GradientPreset {
  return GRADIENT_PRESETS.find((preset) => preset.id === id) ?? BRAND_APPEARANCE;
}

export const gradientFill = (preset: Pick<GradientPreset, 'start' | 'end'>) =>
  `linear-gradient(135deg, ${preset.start}, ${preset.end})`;
