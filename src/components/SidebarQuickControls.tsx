import { Moon, Sun } from 'lucide-react';
import { GRADIENT_PRESETS, gradientFill, type GradientPresetId } from '../data/appearance';

export function SidebarQuickControls({
  dark,
  collapsed,
  activeGradientId,
  onThemeChange,
  onGradientChange,
}: {
  dark: boolean;
  collapsed: boolean;
  activeGradientId: GradientPresetId;
  onThemeChange: () => void;
  onGradientChange: (id: GradientPresetId) => void;
}) {
  const cycleGradient = () => {
    const idx = GRADIENT_PRESETS.findIndex((p) => p.id === activeGradientId);
    const next = GRADIENT_PRESETS[(idx + 1) % GRADIENT_PRESETS.length];
    onGradientChange(next.id);
  };

  if (collapsed) {
    const activePreset = GRADIENT_PRESETS.find((p) => p.id === activeGradientId) ?? GRADIENT_PRESETS[1];
    return (
      <div className="sidebar-quick-controls" data-collapsed="true" aria-label="Aparência">
        <button
          type="button"
          onClick={cycleGradient}
          aria-label={`Gradiente atual: ${activePreset.name} (${activePreset.description}). Clique para trocar.`}
          title={`Tema ${activePreset.name} — trocar gradiente`}
          className="sidebar-theme-single"
        >
          <span
            className="h-[18px] w-[18px] rounded-full"
            style={{
              background: gradientFill(activePreset),
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.6), 0 0 0 1.5px rgba(255,255,255,0.7)',
            }}
          />
        </button>
        <button
          type="button"
          onClick={onThemeChange}
          aria-label={dark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
          title={dark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
          className="sidebar-theme-single"
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    );
  }

  return (
    <div className="sidebar-quick-controls" data-collapsed="false" aria-label="Aparência">
      <div className="sidebar-appearance-dock">
        {/* Compact glowing gradient swatch orbs */}
        <div className="sidebar-swatch-group" role="group" aria-label="Gradiente de destaque">
          {GRADIENT_PRESETS.map((preset) => {
            const active = preset.id === activeGradientId;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                aria-label={`${preset.name}: ${preset.description}`}
                title={`${preset.name} (${preset.description})`}
                onClick={() => onGradientChange(preset.id)}
                className="sidebar-swatch-btn"
                data-active={active}
                style={{ '--swatch-accent': preset.color } as React.CSSProperties}
              >
                <span
                  className="sidebar-swatch-orb"
                  style={{ background: gradientFill(preset) }}
                />
              </button>
            );
          })}
        </div>

        <span className="sidebar-dock-divider" aria-hidden="true" />

        {/* Compact dual-icon Sun / Moon switch */}
        <div className="sidebar-mode-switch" role="group" aria-label="Modo de aparência">
          <button
            type="button"
            aria-label="Tema claro"
            aria-pressed={!dark}
            data-active={!dark}
            onClick={() => dark && onThemeChange()}
            title="Tema claro"
          >
            <Sun size={14} />
          </button>
          <button
            type="button"
            aria-label="Tema escuro"
            aria-pressed={dark}
            data-active={dark}
            onClick={() => !dark && onThemeChange()}
            title="Tema escuro"
          >
            <Moon size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
