import React, { useEffect, useState } from 'react';
import { Box, Layers, Palette, Rotate3d } from 'lucide-react';
import { FURNITURE_3D_MAP, Model3DColors, Model3DId } from './catalog';
import { peekFurniture3DThumbnail, requestFurniture3DThumbnail } from './thumbnailCache';
import { Furniture3DCanvas } from './Furniture3DCanvas';
import { ColorLayersPanel } from './ColorLayersPanel';
import { Modal } from '../Modal';

interface Furniture3DThumbProps {
  modelId?: Model3DId;
  colors?: Model3DColors;
  onColorsChange?: (colors: Model3DColors) => void;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'banner';
  title?: string;
  inspectable?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<Furniture3DThumbProps['size']>, string> = {
  xs: 'h-9 w-9 rounded-lg',
  sm: 'h-12 w-12 rounded-xl',
  md: 'h-16 w-16 rounded-xl',
  lg: 'h-24 w-24 rounded-2xl',
  banner: 'h-36 w-full rounded-xl',
};

export const Furniture3DThumb: React.FC<Furniture3DThumbProps> = React.memo(({
  modelId,
  colors,
  onColorsChange,
  size = 'sm',
  title,
  inspectable = true,
  className = '',
}) => {
  const effectiveId: Model3DId | undefined = modelId;
  const [src, setSrc] = useState<string | null>(() =>
    effectiveId ? peekFurniture3DThumbnail(effectiveId, colors) : null
  );
  const [inspectOpen, setInspectOpen] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);

  const colorSignature = colors
    ? `${colors.primary || ''}|${colors.secondary || ''}|${colors.accent || ''}|${colors.detail || ''}`
    : '';

  useEffect(() => {
    if (!effectiveId) {
      setSrc(null);
      return;
    }
    const cached = peekFurniture3DThumbnail(effectiveId, colors);
    if (cached) {
      setSrc(cached);
      return;
    }
    return requestFurniture3DThumbnail(effectiveId, colors, (url) => {
      setSrc(url);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveId, colorSignature]);

  if (!effectiveId) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border-[1.5px] ${SIZE_CLASSES[size]} ${className}`}
        style={{
          borderColor: 'var(--border-soft)',
          backgroundColor: 'var(--bg-surface-alt)',
          color: 'var(--ink-muted)',
        }}
      >
        <Box className="h-4 w-4 opacity-60" />
      </div>
    );
  }

  const meta = FURNITURE_3D_MAP[effectiveId];
  const editable = Boolean(onColorsChange);

  return (
    <>
      <button
        type="button"
        disabled={!inspectable}
        onClick={(e) => {
          if (!inspectable) return;
          e.stopPropagation();
          setAutoSpin(false);
          setInspectOpen(true);
        }}
        title={
          inspectable
            ? editable
              ? `${meta?.label || 'Modelo 3D'} — clique para girar 360° e editar cores`
              : `${meta?.label || 'Modelo 3D'} — clique para girar em 360°`
            : meta?.label
        }
        className={`group relative flex shrink-0 items-center justify-center overflow-hidden border backdrop-blur-sm transition-transform ${
          inspectable ? 'cursor-pointer hover:scale-[1.03]' : 'cursor-default'
        } ${SIZE_CLASSES[size]} ${className}`}
        style={{
          borderColor: 'var(--glass-border)',
          background:
            'radial-gradient(circle at 50% 35%, var(--bg-surface) 0%, var(--accent-tint-10) 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.75)',
        }}
      >
        {src ? (
          <img
            src={src}
            alt={meta?.label || 'Modelo 3D'}
            className={`object-contain transition-transform duration-300 group-hover:scale-110 ${
              size === 'banner' ? 'h-32 w-32' : 'h-[92%] w-[92%]'
            }`}
            draggable={false}
          />
        ) : (
          <Box className="h-5 w-5 opacity-50" />
        )}

        {inspectable && (size === 'banner' || size === 'lg') && (
          <span
            className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase opacity-90 transition-opacity group-hover:opacity-100"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-primary)',
            }}
          >
            {editable ? (
              <Palette className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
            ) : (
              <Rotate3d className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />
            )}
            3D
          </span>
        )}
      </button>

      {inspectable && (
        <Modal
          open={inspectOpen}
          onClose={() => setInspectOpen(false)}
          title={title || meta?.label || 'Visualizador 3D'}
          subtitle={
            editable
              ? `MODELO 3D // ${meta?.label?.toUpperCase()} · EDITE AS CORES E ARRASTE PARA GIRAR 360°`
              : `MODELO 3D // ${meta?.label?.toUpperCase()} · ARRASTE PARA GIRAR 360°`
          }
          maxWidthClass={editable ? 'max-w-3xl' : 'max-w-lg'}
        >
          <div className={editable ? 'grid grid-cols-1 gap-4 md:grid-cols-12' : 'space-y-3'}>
            <div
              className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border-[1.5px] ${
                editable ? 'md:col-span-7' : ''
              }`}
              style={{
                borderColor: 'var(--border-strong)',
                background:
                  'radial-gradient(circle at 50% 38%, var(--bg-surface) 0%, var(--accent-tint-10) 100%)',
              }}
            >
              {meta && (
                <div className="pointer-events-none absolute top-3 left-3 z-10">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold"
                    style={{
                      borderColor: 'var(--accent-border-30)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Camadas editáveis: {meta.layers.length}
                  </span>
                </div>
              )}

              <Furniture3DCanvas
                modelId={effectiveId}
                colors={colors}
                autoRotate={autoSpin}
                className={editable ? 'h-72 w-full md:h-[360px]' : 'h-72 w-full'}
              />

              <div
                className="flex items-center justify-between gap-2 border-t px-3 py-2 font-mono text-[10px]"
                style={{
                  borderColor: 'var(--border-soft)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <span className="truncate font-bold" style={{ color: 'var(--ink-secondary)' }}>
                  Arraste para girar · {meta?.label}
                </span>
                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 font-bold uppercase transition-colors"
                  style={{
                    borderColor: autoSpin ? 'var(--accent-primary)' : 'var(--accent-border-30)',
                    backgroundColor: autoSpin ? 'var(--accent-primary)' : 'var(--accent-tint-10)',
                    color: autoSpin ? '#fff' : 'var(--accent-primary)',
                  }}
                >
                  <Rotate3d className="h-3.5 w-3.5" />
                  {autoSpin ? 'Girando' : '360°'}
                </button>
              </div>
            </div>

            {editable && onColorsChange && (
              <ColorLayersPanel
                modelId={effectiveId}
                colors={colors}
                onChange={onColorsChange}
                className="max-h-[404px] md:col-span-5"
              />
            )}
          </div>
        </Modal>
      )}
    </>
  );
});
