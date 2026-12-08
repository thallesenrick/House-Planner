import React, { useMemo, useState } from 'react';
import { Layers, Rotate3d, Search } from 'lucide-react';
import {
  FURNITURE_3D_CATALOG,
  FURNITURE_3D_MAP,
  MODEL_3D_GROUPS,
  Model3DColors,
  Model3DGroup,
  Model3DId,
} from './catalog';
import { Furniture3DCanvas } from './Furniture3DCanvas';
import { Furniture3DThumb } from './Furniture3DThumb';
import { ColorLayersPanel } from './ColorLayersPanel';

interface Model3DPickerProps {
  value?: Model3DId;
  colors?: Model3DColors;
  onChange: (id: Model3DId) => void;
  onColorsChange?: (colors: Model3DColors) => void;
  label?: string;
}

export const Model3DPicker: React.FC<Model3DPickerProps> = React.memo(({
  value = 'decoracao',
  colors = {},
  onChange,
  onColorsChange,
  label = 'Modelo 3D do Móvel / Decoração',
}) => {
  const [groupFilter, setGroupFilter] = useState<'Todos' | Model3DGroup>('Todos');
  const [query, setQuery] = useState('');
  const [autoSpin, setAutoSpin] = useState(false);

  const items = useMemo(() => {
    return FURNITURE_3D_CATALOG.filter((m) => {
      if (groupFilter !== 'Todos' && m.group !== groupFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          m.label.toLowerCase().includes(q) ||
          m.shortLabel.toLowerCase().includes(q) ||
          m.group.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [groupFilter, query]);

  const selectedMeta = FURNITURE_3D_MAP[value] || FURNITURE_3D_MAP.decoracao;

  const handleSelectModel = (id: Model3DId) => {
    if (id !== value) {
      onChange(id);
      onColorsChange?.({});
    }
  };

  return (
    <div
      className="rounded-3xl border p-4 backdrop-blur-xl"
      style={{
        borderColor: 'var(--glass-border)',
        backgroundColor: 'var(--accent-tint-06)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65), 0 8px 24px -12px rgba(15,23,42,0.1)',
      }}
    >
      {/* Top Bar: Title + Search */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-md border"
            style={{
              borderColor: 'var(--accent-border-30)',
              backgroundColor: 'var(--accent-tint-10)',
              color: 'var(--accent-primary)',
            }}
          >
            <Rotate3d className="h-3.5 w-3.5" />
          </span>
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
            {label} ({FURNITURE_3D_CATALOG.length} blocos)
          </span>
        </div>

        <div className="relative w-full sm:w-56">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--ink-muted)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar quadro, planta, sofá..."
            className="retro-input w-full rounded-lg py-1 pr-2.5 pl-7 text-[11px]"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {MODEL_3D_GROUPS.map((g) => {
          const active = groupFilter === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className="cursor-pointer rounded-full border px-3 py-0.5 font-mono text-[10px] font-bold uppercase transition-all"
              style={{
                borderColor: active ? 'var(--accent-primary)' : 'var(--border-strong)',
                backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: active ? '#fff' : 'var(--ink-secondary)',
                boxShadow: active ? '0 6px 14px -4px var(--accent-glow)' : 'none',
              }}
            >
              {g}
            </button>
          );
        })}
      </div>

      {/* 3-Column Studio: Preview | Color Layers | Catalog */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Live Front-Facing 3D Preview Stage */}
        <div
          className="relative flex flex-col justify-between overflow-hidden rounded-2xl border backdrop-blur-md lg:col-span-4"
          style={{
            borderColor: 'var(--glass-border)',
            background:
              'radial-gradient(circle at 50% 38%, var(--bg-surface) 0%, var(--accent-tint-10) 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.75)',
          }}
        >
          {/* Top editable layers count badge */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-bold"
              style={{
                borderColor: 'var(--accent-border-30)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--accent-primary)',
              }}
            >
              <Layers className="h-3 w-3" />
              Camadas editáveis: {selectedMeta.layers.length}
            </span>
          </div>

          <Furniture3DCanvas
            modelId={value}
            colors={colors}
            autoRotate={autoSpin}
            className="h-64 w-full lg:h-[296px]"
          />

          <div
            className="flex items-center justify-between gap-2 border-t px-3 py-2 font-mono text-[10px]"
            style={{
              borderColor: 'var(--border-soft)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <span className="truncate font-bold">{selectedMeta.label}</span>
            <button
              type="button"
              onClick={() => setAutoSpin((s) => !s)}
              title={autoSpin ? 'Pausar rotação automática' : 'Girar em 360° automaticamente'}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 font-bold uppercase transition-colors"
              style={{
                borderColor: autoSpin ? 'var(--accent-primary)' : 'var(--accent-border-30)',
                backgroundColor: autoSpin ? 'var(--accent-primary)' : 'var(--accent-tint-10)',
                color: autoSpin ? '#fff' : 'var(--accent-primary)',
              }}
            >
              <Rotate3d className="h-3 w-3" />
              360°
            </button>
          </div>
        </div>

        {/* Middle: Per-Model Editable Color Layers */}
        <ColorLayersPanel
          modelId={value}
          colors={colors}
          onChange={(next) => onColorsChange?.(next)}
          className="max-h-[340px] lg:col-span-4"
        />

        {/* Right: Scrollable Compact Square 3D Model Catalog Grid */}
        <div className="grid max-h-[340px] content-start items-start grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:col-span-4 lg:grid-cols-3">
          {items.map((item) => {
            const selected = item.id === value;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectModel(item.id)}
                className="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border p-1.5 text-center backdrop-blur-sm transition-all hover:-translate-y-0.5"
                style={{
                  borderColor: selected ? 'var(--accent-primary)' : 'var(--border-soft)',
                  backgroundColor: selected ? 'var(--accent-tint-10)' : 'var(--bg-surface)',
                  boxShadow: selected
                    ? '0 10px 22px -8px var(--accent-glow), 0 0 0 1.5px var(--accent-primary)'
                    : '0 4px 12px -6px rgba(15,23,42,0.08)',
                }}
              >
                <span
                  className="inline-flex items-center gap-0.5 rounded-full border px-1.5 py-[1px] font-mono text-[8px] font-bold"
                  style={{
                    borderColor: selected ? 'var(--accent-border-30)' : 'var(--border-soft)',
                    backgroundColor: selected ? 'var(--bg-surface)' : 'var(--accent-tint-06)',
                    color: selected ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  <Layers className="h-2.5 w-2.5" />
                  {item.layers.length} cam.
                </span>

                <Furniture3DThumb
                  modelId={item.id}
                  colors={selected ? colors : undefined}
                  size="sm"
                  inspectable={false}
                />

                <span
                  className="line-clamp-1 w-full font-mono text-[10px] font-bold leading-tight"
                  style={{
                    color: selected ? 'var(--accent-primary)' : 'var(--ink-primary)',
                  }}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
          {items.length === 0 && (
            <div
              className="col-span-full py-8 text-center font-mono text-xs"
              style={{ color: 'var(--ink-muted)' }}
            >
              Nenhum modelo 3D encontrado para &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
