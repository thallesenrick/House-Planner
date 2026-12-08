import React from 'react';
import {
  Box,
  Info,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  SquareStack,
} from 'lucide-react';
import {
  FURNITURE_3D_MAP,
  Model3DColors,
  Model3DId,
  Model3DPartKey,
} from './catalog';

interface ColorLayersPanelProps {
  modelId: Model3DId;
  colors?: Model3DColors;
  onChange: (next: Model3DColors) => void;
  className?: string;
}

const PART_ICONS: Record<Model3DPartKey, React.FC<{ className?: string }>> = {
  primary: Box,
  secondary: Layers,
  accent: Sparkles,
  detail: SquareStack,
};

function normalizeHex(hex?: string): string {
  return (hex || '').trim().toLowerCase();
}

export const ColorLayersPanel: React.FC<ColorLayersPanelProps> = ({
  modelId,
  colors = {},
  onChange,
  className = '',
}) => {
  const meta = FURNITURE_3D_MAP[modelId] || FURNITURE_3D_MAP.decoracao;
  const hasCustom = meta.layers.some((layer) => {
    const chosen = colors[layer.key];
    return chosen && normalizeHex(chosen) !== normalizeHex(layer.defaultColor);
  });

  const handleSelectColor = (key: Model3DPartKey, hex: string) => {
    onChange({
      ...colors,
      [key]: hex,
    });
  };

  const handleReset = () => {
    onChange({});
  };

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border backdrop-blur-md ${className}`}
      style={{
        borderColor: 'var(--glass-border)',
        backgroundColor: 'var(--bg-surface)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.75)',
      }}
    >
      {/* Panel Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-2.5"
        style={{
          borderColor: 'var(--border-soft)',
          backgroundColor: 'var(--accent-tint-10)',
        }}
      >
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <span className="font-mono text-[11px] font-bold tracking-tight">
            Personalização de cores
          </span>
        </div>
        {hasCustom && (
          <button
            type="button"
            onClick={handleReset}
            title="Restaurar cores padrão deste bloco"
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase transition-colors hover:opacity-80"
            style={{
              borderColor: 'var(--accent-border-30)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--accent-primary)',
            }}
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Padrão
          </button>
        )}
      </div>

      {/* Info Banner + Layer Cards */}
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2.5">
        <div
          className="flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] leading-snug"
          style={{
            borderColor: 'var(--accent-border-30)',
            backgroundColor: 'var(--accent-tint-06)',
            color: 'var(--ink-secondary)',
          }}
        >
          <Info
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            style={{ color: 'var(--accent-primary)' }}
          />
          <span>
            Edite apenas as <strong>{meta.layers.length} partes</strong> disponíveis deste modelo.
          </span>
        </div>

        {meta.layers.map((layer) => {
          const Icon = PART_ICONS[layer.key];
          const activeHex = normalizeHex(colors[layer.key] || layer.defaultColor);
          const isCustomColor = !layer.swatches.some((s) => normalizeHex(s) === activeHex);

          return (
            <div
              key={layer.key}
              className="rounded-xl border p-2.5 transition-colors"
              style={{
                borderColor: 'var(--border-soft)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              <div className="flex items-start gap-2.5">
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    borderColor: 'var(--border-soft)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="truncate font-mono text-[11px] font-bold">
                      {layer.label}
                    </span>
                  </div>
                  <p
                    className="mb-2 truncate font-mono text-[10px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    ({layer.subtitle})
                  </p>

                  {/* Swatches + Custom Color Picker (+) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {layer.swatches.map((swatch) => {
                      const isSelected = normalizeHex(swatch) === activeHex;
                      return (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => handleSelectColor(layer.key, swatch)}
                          title={`${layer.label}: ${swatch.toUpperCase()}`}
                          className="relative h-6 w-6 shrink-0 cursor-pointer rounded-full border transition-transform hover:scale-110"
                          style={{
                            backgroundColor: swatch,
                            borderColor: isSelected
                              ? 'var(--accent-primary)'
                              : 'rgba(15, 23, 42, 0.25)',
                            boxShadow: isSelected
                              ? '0 0 0 2px var(--bg-surface), 0 0 0 4px var(--accent-primary)'
                              : 'inset 0 1px 2px rgba(0,0,0,0.16)',
                          }}
                        />
                      );
                    })}

                    {/* Custom Color (+) Button */}
                    <label
                      title="Escolher cor personalizada"
                      className="relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border transition-transform hover:scale-110"
                      style={{
                        borderColor: isCustomColor
                          ? 'var(--accent-primary)'
                          : 'var(--border-strong)',
                        backgroundColor: isCustomColor ? activeHex : 'var(--bg-surface)',
                        boxShadow: isCustomColor
                          ? '0 0 0 2px var(--bg-surface), 0 0 0 4px var(--accent-primary)'
                          : 'none',
                        color: isCustomColor ? '#ffffff' : 'var(--ink-primary)',
                      }}
                    >
                      <Plus
                        className="pointer-events-none h-3.5 w-3.5"
                        style={{
                          filter: isCustomColor ? 'drop-shadow(0 1px 1px rgba(0,0,0,0.65))' : 'none',
                        }}
                      />
                      <input
                        type="color"
                        value={activeHex.startsWith('#') && activeHex.length === 7 ? activeHex : '#888888'}
                        onChange={(e) => handleSelectColor(layer.key, e.target.value)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
