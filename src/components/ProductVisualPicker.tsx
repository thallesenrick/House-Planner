import React, { useRef, useState } from 'react';
import { Camera, Upload, Box, X } from 'lucide-react';
import { Model3DPicker } from './furniture3d';
import { ProductVisual } from './ProductVisual';

type Props = React.ComponentProps<typeof Model3DPicker> & {
  imageUrl?: string;
  onImageChange: (url: string) => void;
};

export function ProductVisualPicker({ imageUrl, onImageChange, ...model }: Props) {
  const [mode, setMode] = useState<'photo' | 'model'>('photo');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const readPhoto = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Escolha uma foto JPG, PNG ou WebP.'); return;
    }
    if (file.size > 15 * 1024 * 1024) { setError('A foto deve ter até 15 MB.'); return; }
    setError('');
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext('2d');
      if (!context) throw new Error();
      context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
      onImageChange(canvas.toDataURL('image/jpeg', 0.85));
    } catch { setError('Não foi possível abrir essa foto. Tente outra imagem.'); }
    if (input.current) input.current.value = '';
  };
  return <section className="product-visual-picker">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold">Comece pela foto</h3><p className="text-xs text-[var(--ink-secondary)]">Seu produto, fácil de reconhecer.</p></div>
      <div className="apple-segmented">
        <button type="button" className="apple-segmented-btn" data-active={mode === 'photo'} onClick={() => setMode('photo')}><Camera size={14} /> Foto</button>
        <button type="button" className="apple-segmented-btn" data-active={mode === 'model'} onClick={() => setMode('model')}><Box size={14} /> Sem foto? Use 3D</button>
      </div>
    </div>
    {mode === 'photo' ? <div className="photo-editor">
      {imageUrl ? <div className="relative"><ProductVisual imageUrl={imageUrl} size="banner" /><button type="button" aria-label="Remover foto" className="photo-remove" onClick={() => onImageChange('')}><X size={16} /></button></div> : <button type="button" className="photo-dropzone" onClick={() => input.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void readPhoto(e.dataTransfer.files[0]); }}><Camera size={28} /><strong>Adicionar foto do produto</strong><span>Escolha ou arraste uma imagem aqui</span></button>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto do produto" className="sr-only" onChange={e => void readPhoto(e.target.files?.[0])} />
      <div className="flex flex-wrap items-center gap-2"><button type="button" className="photo-upload" onClick={() => input.current?.click()}><Upload size={14} /> {imageUrl ? 'Trocar foto' : 'Escolher arquivo'}</button><label className="flex min-w-0 flex-1 items-center gap-2 text-xs">ou cole o link<input type="url" aria-label="Link da imagem do produto" className="retro-input min-w-0 flex-1 rounded-xl px-3 py-2" placeholder="https://…" value={imageUrl?.startsWith('data:') ? '' : imageUrl || ''} onChange={e => { setError(''); onImageChange(e.target.value); }} /></label></div>
      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
    </div> : <div className="mt-4"><p className="mb-3 text-xs text-[var(--ink-secondary)]">O modelo aparece quando o produto está sem foto.</p>{imageUrl && <button type="button" className="photo-upload mb-3" onClick={() => onImageChange('')}>Remover foto e usar modelo 3D</button>}<Model3DPicker {...model} /></div>}
  </section>;
}
