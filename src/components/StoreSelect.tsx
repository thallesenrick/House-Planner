import React, { useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { CustomStore } from '../types';
import { BUILT_IN_STORES, StoreBadge, StoreLogoIcon } from './StoreBadge';
import { Modal } from './Modal';

interface StoreSelectProps {
  value: string;
  onChange: (storeName: string) => void;
  customStores: CustomStore[];
  onAddStore: (store: Omit<CustomStore, 'id'>) => CustomStore;
  required?: boolean;
  placeholder?: string;
}

const STORE_COLOR_SWATCHES = [
  '#16A34A',
  '#2563EB',
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#06B6D4',
  '#8B5CF6',
  '#111827',
];

function resizeLogoFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const StoreSelect: React.FC<StoreSelectProps> = ({
  value,
  onChange,
  customStores,
  onAddStore,
  required = false,
  placeholder = 'Selecione uma loja...',
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#2563EB');
  const [shortCode, setShortCode] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [website, setWebsite] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const options = useMemo(() => {
    const map = new Map<string, string>();
    BUILT_IN_STORES.forEach((s) => map.set(s.toLowerCase(), s));
    customStores.forEach((s) => map.set(s.name.toLowerCase(), s.name));
    if (value.trim() && !map.has(value.trim().toLowerCase())) {
      map.set(value.trim().toLowerCase(), value.trim());
    }
    return Array.from(map.values());
  }, [customStores, value]);

  const handleOpenAdd = () => {
    setName('');
    setColor('#2563EB');
    setShortCode('');
    setLogoUrl('');
    setWebsite('');
    setModalOpen(true);
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file);
      setLogoUrl(dataUrl);
    } catch {
      // ignore invalid image
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveStore = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cleanName = name.trim();
    if (!cleanName) return;
    const created = onAddStore({
      name: cleanName,
      color,
      shortCode: shortCode.trim().slice(0, 2).toUpperCase() || undefined,
      logoUrl: logoUrl.trim() || undefined,
      website: website.trim() || undefined,
    });
    onChange(created.name);
    setModalOpen(false);
  };

  const previewStore: CustomStore = {
    id: 'preview',
    name: name.trim() || 'Nova Loja',
    color,
    shortCode:
      shortCode.trim().slice(0, 2).toUpperCase() ||
      (name.trim()
        ? name
            .trim()
            .split(/\s+/)
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase()
        : 'NL'),
    logoUrl: logoUrl.trim() || undefined,
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          {value && (
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2">
              <StoreLogoIcon store={value} size="xs" />
            </span>
          )}
          <select
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`retro-input w-full rounded-xl py-2 pr-3 text-xs ${
              value ? 'pl-8' : 'px-3'
            }`}
          >
            <option value="">{placeholder}</option>
            <optgroup label="Lojas Padrão">
              {BUILT_IN_STORES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </optgroup>
            {customStores.length > 0 && (
              <optgroup label="Minhas Lojas Cadastradas">
                {customStores.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            )}
            {options
              .filter(
                (o) =>
                  !BUILT_IN_STORES.some((b) => b.toLowerCase() === o.toLowerCase()) &&
                  !customStores.some((c) => c.name.toLowerCase() === o.toLowerCase())
              )
              .map((extra) => (
                <option key={extra} value={extra}>
                  {extra}
                </option>
              ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          title="Adicionar nova loja / fornecedor"
          aria-label="Adicionar nova loja"
          className="retro-btn flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: 'var(--accent-tint-15)',
            color: 'var(--accent-primary)',
          }}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Adicionar Nova Loja / Fornecedor"
        subtitle="Salva automaticamente no banco local com logo e cor para usar em todas as telas"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveStore} className="space-y-4">
          {/* Live Badge Preview */}
          <div
            className="flex items-center justify-between rounded-xl border-[1.5px] px-4 py-3"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--accent-tint-10)',
            }}
          >
            <span className="font-mono text-[10px] font-bold uppercase" style={{ color: 'var(--ink-secondary)' }}>
              Pré-visualização
            </span>
            <div
              className="rounded-lg border px-3 py-1.5 text-xs font-bold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <StoreBadge store={previewStore.name} customStoreOverride={previewStore} size="sm" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Nome da Loja *
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Leroy Merlin, Tok&Stok..."
                className="retro-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
                Sigla (2 letras)
              </label>
              <input
                type="text"
                maxLength={2}
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                placeholder="LM"
                className="retro-input w-full rounded-xl px-3 py-2 text-center font-mono text-sm uppercase"
              />
            </div>
          </div>

          {/* Brand Color */}
          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase">
              Cor da Marca
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {STORE_COLOR_SWATCHES.map((swatch) => {
                const active = color.toLowerCase() === swatch.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    className="h-7 w-7 cursor-pointer rounded-full border transition-transform hover:scale-110"
                    style={{
                      backgroundColor: swatch,
                      borderColor: active ? 'var(--ink-primary)' : 'rgba(0,0,0,0.2)',
                      boxShadow: active
                        ? '0 0 0 2px var(--bg-surface), 0 0 0 4px var(--accent-primary)'
                        : 'none',
                    }}
                  />
                );
              })}
              <label
                title="Escolher outra cor"
                className="flex h-7 w-9 cursor-pointer items-center justify-center rounded-lg border-[1.5px] font-mono text-[10px] font-bold"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-5 w-7 cursor-pointer bg-transparent"
                />
              </label>
            </div>
          </div>

          {/* Logo Upload OR URL */}
          <div>
            <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
              Logo da Loja (Opcional — Imagem ou URL)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={logoUrl.startsWith('data:') ? 'Imagem carregada do computador ✓' : logoUrl}
                readOnly={logoUrl.startsWith('data:')}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://site.com/logo.png"
                className="retro-input flex-1 rounded-xl px-3 py-2 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="retro-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-tint-15)',
                  color: 'var(--accent-primary)',
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Upload
              </button>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  title="Remover logo"
                  className="retro-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-alt)',
                    color: 'var(--accent-berry)',
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadLogo}
                className="hidden"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] font-semibold uppercase">
              Site da Loja (Opcional)
            </label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://www.loja.com.br"
              className="retro-input w-full rounded-xl px-3 py-2 font-mono text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="retro-btn rounded-xl px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="retro-btn rounded-xl px-5 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Salvar Loja
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
